// ============================================================================
// middleware/csrf.js
// ============================================================================

const crypto = require('crypto');

/**
 * Generate a random CSRF token
 */
const generateCsrfToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

/**
 * CSRF Token Management Middleware
 *
 * Strategy: Double Submit Cookie Pattern
 * - CSRF token stored in both cookie (readable by JS) and session
 * - Client must send token in X-XSRF-Token header
 * - Server validates that cookie token matches header token
 */
const csrfProtection = () => {
  return (req, res, next) => {
    // Skip CSRF check for safe methods
    const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
    if (safeMethods.includes(req.method)) {
      return next();
    }

    // Get CSRF token from cookie and header
    const tokenFromCookie = req.cookies['XSRF-TOKEN'];

    const tokenFromHeader = req.headers['x-xsrf-token'] || req.headers['x-csrf-token'];

    // Validate token
    if (!tokenFromCookie || !tokenFromHeader) {
      return res.status(403).json({
        error: 'CSRF token missing',
        message: 'CSRF token is required for this request',
      });
    }

    if (tokenFromCookie !== tokenFromHeader) {
      return res.status(403).json({
        error: 'CSRF token mismatch',
        message: 'Invalid CSRF token',
      });
    }

    // Token is valid, proceed
    next();
  };
};

/**
 * Middleware to attach CSRF token to response
 * Should be used before routes that need CSRF protection
 */
const attachCsrfToken = (req, res, next) => {
  // Check if token already exists in cookies
  let csrfToken = req.cookies['XSRF-TOKEN'];
  // Generate new token if it doesn't exist
  if (!csrfToken) {
    csrfToken = generateCsrfToken();

    // Set CSRF token as cookie (readable by JavaScript)
    res.cookie('XSRF-TOKEN', csrfToken, {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production', // HTTPS only in production
      sameSite: 'Strict',
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    });
  }

  next();
};

module.exports = {
  csrfProtection,
  attachCsrfToken,
  generateCsrfToken,
};
