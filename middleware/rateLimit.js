const rateLimit = require("express-rate-limit");

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000, // 100 requests per 15 minutes
  message: "Too many requests, please try again later.",
});

module.exports = limiter;
