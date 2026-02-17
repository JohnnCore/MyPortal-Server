const rateLimit = require('express-rate-limit');
const { RATE_LIMIT } = require('../config/constants');
const { logger } = require('../lib/logger');

// Default JSON error payload generator to match API shape
function errorPayload(code, message, details) {
  const payload = { status: 'error', error: { code, message } };
  if (details) payload.error.details = details;
  return payload;
}

// Factory to create rate limiters with consistent JSON handler
function createRateLimiter({
  windowMs = RATE_LIMIT.WINDOW_MS,
  max = RATE_LIMIT.MAX_REQUESTS,
  message,
  keyGenerator,
} = {}) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
    // Skip rate limiting in test environment to allow integration tests to run
    skip: () => process.env.NODE_ENV === 'development',
    // If a custom keyGenerator is provided use it, otherwise leave undefined
    // so express-rate-limit will use its built-in IP-based key generator which
    // correctly handles IPv6. Note: behind proxies/load balancers this relies on
    // Express' trust proxy configuration to resolve the real client IP; without
    // proper `app.set('trust proxy', ...)` configuration the default IP-based
    // behavior may not work as intended. Avoid using `req.ip` directly here.
    keyGenerator,
    handler: (req, res /*next*/) => {
      const msg = message || 'Too many requests, please try again later.';
      res.status(429).json(errorPayload(429, msg));
    },
  });
}

// Default application-wide limiter (per IP)
const limiter = createRateLimiter();

// Stricter limiter for auth-related endpoints (login/register)
const authLimiter = createRateLimiter({
  windowMs: RATE_LIMIT.WINDOW_MS,
  max: RATE_LIMIT.AUTH_MAX_REQUESTS,
  message: 'Too many authentication attempts. Try again later.',
});

module.exports = {
  limiter,
  authLimiter,
  createRateLimiter,
  // Helper to validate `trust proxy` at application startup. Call this
  // during app initialization (e.g., after creating your `app` but before
  // mounting middleware) to warn in production when `trust proxy` is not
  // configured. When behind a proxy/load balancer this prevents IP-based
  // rate limiting from using the wrong client address.
  checkTrustProxy: function checkTrustProxy(app, { env = process.env.NODE_ENV } = {}) {
    try {
      const trustProxy = app.get('trust proxy');
      // In production we want a truthy value here; otherwise warn.
      if (env === 'production' && !trustProxy) {
        logger.warn(
          'Express `trust proxy` is not set; rate limiting may be ineffective behind proxies. Set app.set("trust proxy", <value>)',
          {
            recommendation: "app.set('trust proxy', true) // or specific subnet/list",
          }
        );
        return false;
      }
      return true;
    } catch (err) {
      logger.warn('Failed to check Express `trust proxy` setting', { error: err.message });
      return false;
    }
  },
};
