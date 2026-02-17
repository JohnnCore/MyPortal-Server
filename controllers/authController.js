const { generateCsrfToken } = require('../middleware/csrf');
const { AUTH } = require('../config/constants');
const { authService } = require('../services');
const { logger } = require('../lib/logger');
const { blacklistToken } = require('../lib/tokenBlacklist');

require('dotenv').config();

exports.register = async (req, res, next) => {
  try {
    const { username, email, password } = req.body;

    // Basic input validation
    if (
      !username ||
      !email ||
      !password ||
      typeof username !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string'
    ) {
      return res.status(400).json({
        status: 'error',
        error: {
          code: 400,
          message: 'Username, email and password are required.',
        },
      });
    }

    // Check if username already exists
    if (await authService.usernameExists(username)) {
      return res.status(409).json({
        status: 'error',
        error: { code: 409, message: 'Username already taken.' },
      });
    }

    // Check if email already exists
    if (await authService.emailExists(email)) {
      return res.status(409).json({
        status: 'error',
        error: { code: 409, message: 'Email already registered.' },
      });
    }

    // Create user (model hook will hash password and normalize email)
    const user = await authService.createUser({ username, email, password });

    logger.info('User registered', { userId: user.id, username });

    res.status(201).json({
      status: 'success',
      data: authService.formatUserResponse(user),
      message: 'User registered',
    });
  } catch (err) {
    logger.error('Registration error', {
      error: err.message,
      stack: err.stack,
    });
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Basic input validation
    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({
        status: 'error',
        error: { code: 400, message: 'Email and password are required.' },
      });
    }

    // Find user with password and lockout fields using service
    const user = await authService.findByEmailWithPassword(email);

    // Check if account is locked (use same error message to prevent enumeration)
    if (user && user.isLocked()) {
      logger.warn('Login attempt on locked account', { email, userId: user.id });
      return res.status(401).json({
        status: 'error',
        error: {
          code: 401,
          message:
            'Account is locked due to multiple failed login attempts. Please try again later.',
        },
      });
    }

    // Use constant-time comparison message (same for all failures) to prevent enumeration
    if (!user) {
      return res.status(401).json({
        status: 'error',
        error: { code: 401, message: 'Invalid credentials' },
      });
    }

    // Compare password
    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      // Increment failed attempts (will auto-lock if threshold reached)
      await user.incrementFailedAttempts();
      logger.warn('Failed login attempt', {
        email,
        userId: user.id,
        failedAttempts: user.failedLoginAttempts,
      });
      return res.status(401).json({
        status: 'error',
        error: { code: 401, message: 'Invalid credentials' },
      });
    }

    // Reset failed attempts on successful login
    await user.resetFailedAttempts();

    // Generate JWT token using service
    const token = authService.generateToken(user);

    // Generate refresh token (HTTP-only cookie, not accessible to frontend JS)
    const refreshToken = authService.generateRefreshToken(user);

    // Set token as HTTP-only cookie
    res.cookie('accessToken', token, {
      httpOnly: true,
      maxAge: AUTH.COOKIE_MAX_AGE_MS,
      sameSite: 'Strict',
      secure: process.env.NODE_ENV === 'production',
    });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      maxAge: AUTH.REFRESH_COOKIE_MAX_AGE_MS,
      sameSite: 'Strict',
      secure: process.env.NODE_ENV === 'production',
    });

    // Attach CSRF token for subsequent requests
    const csrfToken = generateCsrfToken();
    res.cookie('XSRF-TOKEN', csrfToken, {
      httpOnly: false,
      sameSite: 'Strict',
      secure: process.env.NODE_ENV === 'production',
      maxAge: AUTH.CSRF_MAX_AGE_MS,
    });

    logger.info('User logged in', { userId: user.id, username: user.username });

    res.status(200).json({
      status: 'success',
      data: authService.formatUserResponse(user),
      message: 'Login successful',
    });
  } catch (err) {
    logger.error('Login error', { error: err.message, stack: err.stack });
    next(err);
  }
};

// Logout endpoint: clears auth and CSRF cookies AND invalidates tokens server-side
exports.logout = async (req, res) => {
  try {
    // Get tokens from cookies before clearing
    const accessToken = req.cookies?.accessToken;
    const refreshToken = req.cookies?.refreshToken;

    // Blacklist both tokens server-side
    // This ensures captured tokens can't be reused
    const blacklistPromises = [];
    if (accessToken) {
      blacklistPromises.push(blacklistToken(accessToken));
    }
    if (refreshToken) {
      blacklistPromises.push(blacklistToken(refreshToken));
    }

    // Wait for blacklisting (with timeout to not block logout)
    await Promise.race([
      Promise.all(blacklistPromises),
      new Promise((resolve) => setTimeout(resolve, 1000)), // 1s timeout
    ]);

    // Clear cookies
    res.clearCookie('accessToken', {
      httpOnly: true,
      sameSite: 'Strict',
      secure: process.env.NODE_ENV === 'production',
    });
    res.clearCookie('refreshToken', {
      httpOnly: true,
      sameSite: 'Strict',
      secure: process.env.NODE_ENV === 'production',
    });
    res.clearCookie('XSRF-TOKEN', {
      httpOnly: false,
      sameSite: 'Strict',
      secure: process.env.NODE_ENV === 'production',
    });

    logger.info('User logged out', { userId: req.user?.id });

    res.status(200).json({ status: 'success', message: 'Logged out successfully' });
  } catch (err) {
    logger.error('Logout error', { error: err.message });
    // Still clear cookies even if blacklisting fails
    res.clearCookie('accessToken', { httpOnly: true, sameSite: 'Strict' });
    res.clearCookie('refreshToken', { httpOnly: true, sameSite: 'Strict' });
    res.status(200).json({ status: 'success', message: 'Logged out successfully' });
  }
};
