const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const routes = require('./routes');
const limiter = require('./middleware/rateLimit');
const errorHandler = require('./middleware/errorHandler');
const passport = require('passport');
const cookieParser = require('cookie-parser');
const { csrfProtection, attachCsrfToken } = require('./middleware/csrf');
const { requestLogger } = require('./lib/logger');
const requestIdMiddleware = require('./middleware/requestId');
const createTimeoutMiddleware = require('./middleware/timeout');

require('./config/passport'); // Initialize passport strategies

const app = express();

// =====================================
// TRUST PROXY (required for rate limiting behind reverse proxy)
// =====================================
if (process.env.NODE_ENV === 'production') {
  // Set to number of proxies or 'loopback' for local proxies
  // See: https://expressjs.com/en/guide/behind-proxies.html
  const trustProxy = process.env.TRUST_PROXY || 1;
  app.set('trust proxy', trustProxy === 'true' ? true : trustProxy);
}

// Enforce HTTPS in production when behind a proxy/load-balancer
if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
    // If the request was not forwarded as HTTPS, redirect to the HTTPS URL
    const proto = req.headers['x-forwarded-proto'] || req.protocol;
    if (proto && proto.split(',')[0].trim() !== 'https') {
      return res.redirect(`https://${req.headers.host}${req.url}`);
    }
    return next();
  });
}

// =====================================
// SECURITY MIDDLEWARE
// =====================================
app.use(helmet());

// =====================================
// REQUEST ID (for tracing)
// =====================================
app.use(requestIdMiddleware);

// =====================================
// REQUEST TIMEOUT
// =====================================
app.use(createTimeoutMiddleware());

// =====================================
// CORS CONFIGURATION
// =====================================

// Default development origins
const allowedOrigins = [
  'http://localhost:5173', // Frontend (Vite dev server)
  'http://127.0.0.1:5173', // Localhost IP with port
];

// Add production origins from environment variable (comma-separated)
if (process.env.ALLOWED_ORIGINS) {
  const prodOrigins = process.env.ALLOWED_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  allowedOrigins.push(...prodOrigins);
}

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, Postman, etc.)
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  })
);

// =====================================
// BODY PARSING & RATE LIMITING
// =====================================
app.use(express.json({ limit: '10kb' })); // Limit body to 10kb
app.use(limiter.limiter);

// =====================================
// REQUEST LOGGING
// =====================================
app.use(requestLogger);

// =====================================
// AUTHENTICATION
// =====================================
app.use(cookieParser());
app.use(passport.initialize());

// Attach CSRF token cookie on safe requests and validate on state-changing requests
app.use(attachCsrfToken);

// Apply CSRF protection to all routes except public authentication endpoints
// (register/login). These endpoints need to be reachable before a session
// is established so they are excluded to avoid the chicken-and-egg problem.
const csrfMiddleware = csrfProtection();
app.use((req, res, next) => {
  const publicAuthPaths = [
    '/api/v1/auth/register',
    '/api/auth/register',
    '/api/v1/auth/login',
    '/api/auth/login',
  ];
  if (publicAuthPaths.includes(req.path) && req.method === 'POST') {
    return next();
  }
  return csrfMiddleware(req, res, next);
});

// =====================================
// ROUTES
// =====================================
// API v1 routes (current)
app.use('/api/v1', routes);

// Backward compatibility: /api routes redirect to /api/v1
// This allows gradual migration without breaking existing clients
app.use('/api', routes);

// =====================================
// ERROR HANDLER
// =====================================
app.use(errorHandler);

module.exports = app;
