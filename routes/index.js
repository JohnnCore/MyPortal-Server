const express = require('express');
const authRoutes = require('./auth');
const issuesRoutes = require('./issues');
const metaRoutes = require('./meta');
const project = require('./project');
const invites = require('./invites');
const { isRedisAvailable, getStats: getCacheStats } = require('../lib/cache');

const authMiddleware = require('../middleware/auth');

const router = express.Router();

// Health check (simple liveness probe)
router.get('/health', (req, res) => res.json({ status: 'ok' }));

// Readiness check (verifies all dependencies)
router.get('/ready', async (req, res) => {
  const sequelize = require('../config/database');
  const checks = {
    database: 'unknown',
    redis: 'unknown',
  };

  try {
    // Check database
    await sequelize.authenticate();
    checks.database = 'ready';
  } catch (err) {
    checks.database = 'not_ready';
    checks.databaseError = err.message;
  }

  // Check Redis (optional dependency)
  try {
    if (isRedisAvailable()) {
      checks.redis = 'ready';
    } else {
      checks.redis = 'unavailable';
      checks.redisNote = 'Using memory fallback';
    }
  } catch (err) {
    checks.redis = 'error';
    checks.redisError = err.message;
  }

  // Add cache stats for monitoring
  checks.cacheStats = getCacheStats();

  // Determine overall readiness
  // Database is required, Redis is optional (has fallback)
  const isReady = checks.database === 'ready';

  res.status(isReady ? 200 : 503).json({
    status: isReady ? 'ready' : 'not_ready',
    checks,
    timestamp: new Date().toISOString(),
  });
});

// Metrics endpoint for monitoring
router.get('/metrics', (req, res) => {
  const metrics = {
    uptime: process.uptime(),
    uptimeHuman: formatUptime(process.uptime()),
    memory: process.memoryUsage(),
    cpu: process.cpuUsage(),
    cache: getCacheStats(),
    nodeVersion: process.version,
    platform: process.platform,
    pid: process.pid,
    timestamp: new Date().toISOString(),
  };
  res.json(metrics);
});

/**
 * Format uptime in human-readable format
 */
function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  parts.push(`${secs}s`);

  return parts.join(' ');
}

router.use('/auth', authRoutes);
router.use('/issues', authMiddleware, issuesRoutes);
router.use('/meta', authMiddleware, metaRoutes);
router.use('/projects', authMiddleware, project);
router.use('/invites', authMiddleware, invites);

// Protected route example
router.get('/profile', authMiddleware, (req, res) => {
  res.json({ message: 'This is a protected route', user: req.user });
});

module.exports = router;
