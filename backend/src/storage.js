'use strict';

const Minio = require('minio');

const ENDPOINT   = process.env.MINIO_ENDPOINT  || 'minio';
const PORT       = parseInt(process.env.MINIO_PORT || '9000', 10);
const ACCESS_KEY = process.env.MINIO_ACCESS_KEY;
const SECRET_KEY = process.env.MINIO_SECRET_KEY;
const BUCKET     = process.env.MINIO_BUCKET    || 'uploads';
const PUBLIC_URL = (process.env.PUBLIC_URL || 'http://localhost').replace(/\/$/, '');

const MAX_RETRIES  = 5;
const BASE_DELAY   = 1000;

const client = new Minio.Client({
  endPoint:  ENDPOINT,
  port:      PORT,
  useSSL:    false,
  accessKey: ACCESS_KEY,
  secretKey: SECRET_KEY,
});

/**
 * Initialise MinIO: create the bucket if it does not exist.
 * Retries with exponential backoff so the backend survives a slow MinIO start.
 */
async function initMinIO() {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const exists = await client.bucketExists(BUCKET);
      if (!exists) {
        await client.makeBucket(BUCKET, 'us-east-1');
        
        // Define public read-only policy so Nginx proxy can fetch them
        const policy = {
          Version: '2012-10-17',
          Statement: [
            {
              Action: ['s3:GetObject'],
              Effect: 'Allow',
              Principal: { AWS: ['*'] },
              Resource: [`arn:aws:s3:::${BUCKET}/*`],
            },
          ],
        };
        await client.setBucketPolicy(BUCKET, JSON.stringify(policy));

        console.log(JSON.stringify({
          timestamp: new Date().toISOString(),
          event: 'minio_bucket_created',
          bucket: BUCKET,
        }));
      } else {
        console.log(JSON.stringify({
          timestamp: new Date().toISOString(),
          event: 'minio_ready',
          bucket: BUCKET,
        }));
      }
      return;
    } catch (err) {
      const delay = BASE_DELAY * Math.pow(2, attempt - 1);
      console.error(JSON.stringify({
        timestamp: new Date().toISOString(),
        event: 'minio_init_error',
        attempt,
        maxRetries: MAX_RETRIES,
        retryInMs: attempt < MAX_RETRIES ? delay : null,
        error: err.message,
      }));
      if (attempt === MAX_RETRIES) {
        console.error(JSON.stringify({
          timestamp: new Date().toISOString(),
          event: 'minio_fatal',
          message: 'Exhausted all retry attempts. Exiting.',
        }));
        process.exit(1);
      }
      await new Promise((r) => setTimeout(r, delay));
    }
  }
}

/**
 * Upload a buffer to MinIO and return the public access URL.
 *
 * The public URL is constructed from the nginx /storage/ proxy path:
 *   PUBLIC_URL/storage/<bucket>/<objectKey>
 *
 * This intentionally avoids rewriting MinIO's internal presigned URL,
 * which breaks when MINIO_ENDPOINT or port change.
 */
async function uploadFile(objectKey, buffer, mimetype) {
  await client.putObject(BUCKET, objectKey, buffer, buffer.length, {
    'Content-Type': mimetype || 'application/octet-stream',
  });

  const publicUrl = `${PUBLIC_URL}/storage/${BUCKET}/${objectKey}`;

  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    event: 'minio_upload',
    bucket: BUCKET,
    objectKey,
    publicUrl,
  }));

  return publicUrl;
}

/**
 * Check MinIO connectivity by pinging the health endpoint.
 */
async function checkMinIOHealth() {
  try {
    await client.bucketExists(BUCKET);
    return true;
  } catch {
    return false;
  }
}

module.exports = { initMinIO, uploadFile, checkMinIOHealth, client, BUCKET };
