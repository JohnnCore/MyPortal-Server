const passport = require('passport');
const jwt = require('jsonwebtoken');
const { authService } = require('../services');
const { AUTH } = require('../config/constants');
const { User } = require('../models');
const { logger } = require('../lib/logger');
const { refreshAndSetAccessToken } = require('../lib/authHelpers');
const { isBlacklisted } = require('../lib/tokenBlacklist');

// Transparent auth middleware with refresh-token support.
// If access token expired and a valid refresh token cookie exists,
// a new access token is issued and set as an HTTP-only cookie, then
// Passport's JWT strategy runs normally to attach `req.user`.
module.exports = async function (req, res, next) {
  const accessToken = req.cookies && req.cookies['accessToken'];
  const refreshToken = req.cookies && req.cookies['refreshToken'];
  const jwtSecret = process.env.JWT_SECRET;

  logger.debug('Auth middleware started', {
    hasAccessToken: !!accessToken,
    hasRefreshToken: !!refreshToken,
    path: req.path,
  });

  // SECURITY: Require separate secrets for access and refresh tokens
  const refreshSecret = process.env.JWT_REFRESH_SECRET;
  if (!refreshSecret) {
    logger.error('JWT_REFRESH_SECRET not set - required for production');
    return res.status(500).json({
      status: 'error',
      error: { code: 500, message: 'Server configuration error' },
    });
  }

  const runPassport = () =>
    passport.authenticate('jwt', { session: false }, (err, user) => {
      if (err) return next(err);
      if (!user)
        return res.status(401).json({
          status: 'error',
          error: { code: 401, message: 'Unauthorized' },
        });
      req.user = user;
      next();
    })(req, res, next);

  // Check if access token is blacklisted (logged out)
  if (accessToken) {
    try {
      const blacklisted = await isBlacklisted(accessToken);
      if (blacklisted) {
        logger.warn('Blacklisted token used', {
          path: req.path,
          ip: req.ip,
        });
        return res.status(401).json({
          status: 'error',
          error: { code: 401, message: 'Session invalidated' },
        });
      }
    } catch (err) {
      logger.error('Blacklist check failed', { error: err.message });
      // Continue on error to avoid locking out users
    }
  }

  // Use a shared helper to validate refresh token and issue a new access token.

  // If no access token is present, attempt refresh-token flow
  // using the consolidated helper.
  if (!accessToken) {
    // Also check if refresh token is blacklisted
    if (refreshToken) {
      try {
        const blacklisted = await isBlacklisted(refreshToken);
        if (blacklisted) {
          return res.status(401).json({
            status: 'error',
            error: { code: 401, message: 'Session expired' },
          });
        }
      } catch (err) {
        logger.error('Refresh blacklist check failed', { error: err.message });
      }
    }

    const newToken = await refreshAndSetAccessToken(
      req,
      res,
      refreshToken,
      refreshSecret,
      authService,
      User,
      AUTH
    );
    if (!newToken) {
      return res.status(401).json({
        status: 'error',
        error: { code: 401, message: 'Session expired' },
      });
    }
    return runPassport();
  }

  try {
    jwt.verify(accessToken, jwtSecret);
    logger.debug('Access token valid, running passport');
    return runPassport();
  } catch (err) {
    if (err.name !== 'TokenExpiredError') {
      logger.warn('Access token invalid', { error: err.message });
      return runPassport();
    }

    logger.debug('Access token expired, attempting refresh');

    // Access token expired — attempt refresh via shared helper
    // Check refresh token blacklist first
    if (refreshToken) {
      try {
        const blacklisted = await isBlacklisted(refreshToken);
        if (blacklisted) {
          return res.status(401).json({
            status: 'error',
            error: { code: 401, message: 'Session expired' },
          });
        }
      } catch (checkErr) {
        logger.error('Refresh blacklist check failed', { error: checkErr.message });
      }
    }

    const newToken = await refreshAndSetAccessToken(
      req,
      res,
      refreshToken,
      refreshSecret,
      authService,
      User,
      AUTH
    );
    if (!newToken) {
      logger.debug('Refresh failed - no new token generated');
      return res.status(401).json({
        status: 'error',
        error: { code: 401, message: 'Session expired' },
      });
    }
    logger.debug('Refresh successful, new access token generated');
    return runPassport();
  }
};
