'use strict';

/**
 * Structured JSON request logger.
 * Logs after response is finished so we capture the status code and duration.
 */
function requestLogger(req, res, next) {
  res.on('finish', () => {
    console.log(JSON.stringify({
      timestamp:    new Date().toISOString(),
      requestId:    req.id,
      method:       req.method,
      path:         req.path,
      status:       res.statusCode,
      durationMs:   Date.now() - req.startTime,
      contentLength: res.get('Content-Length') || 0,
      userAgent:    req.get('User-Agent') || '',
      ip:           req.ip,
    }));
  });
  next();
}

module.exports = { requestLogger };
