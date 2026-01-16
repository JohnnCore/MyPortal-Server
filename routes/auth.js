const express = require('express');
const { register, login, logout } = require('../controllers/authController');

const authMiddleware = require('../middleware/auth');
// CSRF token is attached globally in app.js; no per-route attach needed
const authLimiter = require('../middleware/rateLimit');
const { registerValidators, loginValidators } = require('../middleware/validators');

const router = express.Router();

router.get('/csrf', (req, res) => {
  const csrfToken = req.cookies['XSRF-TOKEN'];
  res.json({ csrfToken });
});

router.post('/register', authLimiter.authLimiter, registerValidators, register);
router.post('/login', authLimiter.authLimiter, loginValidators, login);
router.post('/logout', authMiddleware, logout);

router.get('/check', authMiddleware, (req, res) => {
  return res.json({
    authenticated: true,
    user: req.user,
  });
});

module.exports = router;
