'use strict';

const express  = require('express');
const { register } = require('../middleware/metrics');

const router = express.Router();

/**
 * GET /api/metrics
 * Exposes Prometheus text-format metrics.
 * In production you would typically protect this endpoint with an IP allowlist
 * or an internal-only Nginx rule; for this challenge it is exposed on /api/metrics.
 */
router.get('/metrics', async (req, res, next) => {
  try {
    const output = await register.metrics();
    res.set('Content-Type', register.contentType);
    res.end(output);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
