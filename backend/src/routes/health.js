'use strict';

const express   = require('express');
const mongoose  = require('mongoose');
const { checkMinIOHealth } = require('../storage');

const router = express.Router();

/**
 * GET /api/health
 * Returns 200 when all dependencies are reachable, 503 otherwise.
 * Response shape matches the checklist specification.
 */
router.get('/health', async (req, res) => {
  const mongoOk = mongoose.connection.readyState === 1;   // 1 = connected
  const minioOk = await checkMinIOHealth();

  const status = {
    status:    mongoOk && minioOk ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    services: {
      mongo: mongoOk ? 'ok' : 'error',
      minio: minioOk ? 'ok' : 'error',
    },
    uptime: Math.floor(process.uptime()),
    memoryMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
  };

  const code = mongoOk && minioOk ? 200 : 503;
  res.status(code).json(status);
});

module.exports = router;
