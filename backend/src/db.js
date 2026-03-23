'use strict';

const mongoose = require('mongoose');

const MONGO_URI = process.env.MONGO_URI;
const MAX_RETRIES = 3;
const BASE_DELAY_MS = 2000;

/**
 * Connect to MongoDB with exponential backoff.
 * Retries: 3 attempts at 2s / 4s / 8s before fatal exit.
 */
async function connectDB() {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      await mongoose.connect(MONGO_URI, {
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 30000,
        maxPoolSize: 10,
      });

      console.log(JSON.stringify({
        timestamp: new Date().toISOString(),
        event: 'mongo_connected',
        attempt,
      }));
      return;
    } catch (err) {
      const delay = BASE_DELAY_MS * Math.pow(2, attempt - 1);

      console.error(JSON.stringify({
        timestamp: new Date().toISOString(),
        event: 'mongo_connect_error',
        attempt,
        maxRetries: MAX_RETRIES,
        retryInMs: attempt < MAX_RETRIES ? delay : null,
        error: err.message,
      }));

      if (attempt === MAX_RETRIES) {
        console.error(JSON.stringify({
          timestamp: new Date().toISOString(),
          event: 'mongo_fatal',
          message: 'Exhausted all retry attempts. Exiting.',
        }));
        process.exit(1);
      }

      await new Promise((r) => setTimeout(r, delay));
    }
  }
}

mongoose.connection.on('disconnected', () => {
  console.warn(JSON.stringify({
    timestamp: new Date().toISOString(),
    event: 'mongo_disconnected',
    message: 'Mongoose disconnected — will reconnect automatically.',
  }));
});

module.exports = { connectDB };
