'use strict';

const client = require('prom-client');

// ── Default Node.js process metrics ──────────────────────────────────────────
client.collectDefaultMetrics({ prefix: 'app_' });

// ── Custom HTTP metrics ───────────────────────────────────────────────────────
const httpRequestDuration = new client.Histogram({
  name:    'http_request_duration_seconds',
  help:    'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
});

const httpRequestsTotal = new client.Counter({
  name:    'http_requests_total',
  help:    'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status'],
});

/**
 * Express middleware that records per-route Prometheus metrics.
 * Normalises dynamic path segments (e.g. /api/metadata/abc123 → /api/metadata/:id)
 * by reading req.route.path after the handler runs.
 */
function metricsMiddleware(req, res, next) {
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
    
    // Use the matched route pattern when available to group dynamic params.
    // If undefined (e.g. a 404), fall back to "unknown_route" to avoid high cardinality.
    const route  = req.route ? req.route.path : "unknown_route";
    const labels = { method: req.method, route, status: res.statusCode };

    httpRequestDuration.observe(labels, durationSec);
    httpRequestsTotal.inc(labels);
  });

  next();
}

module.exports = { metricsMiddleware, register: client.register };
