'use strict';

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { connectDB } = require('./db');
const { initMinIO } = require('./storage');
const { requestLogger } = require('./middleware/logger');
const { metricsMiddleware } = require('./middleware/metrics');

const healthRouter   = require('./routes/health');
const metadataRouter = require('./routes/metadata');
const filesRouter    = require('./routes/files');
const metricsRouter  = require('./routes/metrics');

const PORT = parseInt(process.env.PORT || '3000', 10);

const app = express();

// ── Request ID injection ──────────────────────────────────────────────────────
app.use((req, _res, next) => {
  req.id = uuidv4();
  req.startTime = Date.now();
  next();
});

// ── Body parsers ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

// ── Observability middleware ───────────────────────────────────────────────────
app.use(metricsMiddleware);
app.use(requestLogger);

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api', healthRouter);
app.use('/api', metadataRouter);
app.use('/api', filesRouter);
app.use('/api', metricsRouter);

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found', path: req.path });
});

// ── Global error handler ──────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  const status = err.status || 500;
  console.error(JSON.stringify({
    timestamp: new Date().toISOString(),
    requestId: req.id,
    method: req.method,
    path: req.path,
    error: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  }));
  res.status(status).json({ error: err.message || 'Internal Server Error' });
});

// ── Bootstrap ─────────────────────────────────────────────────────────────────
(async () => {
  await connectDB();
  await initMinIO();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      event: 'server_start',
      port: PORT,
      env: process.env.NODE_ENV || 'production',
    }));
  });
})();
