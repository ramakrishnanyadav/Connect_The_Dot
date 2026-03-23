'use strict';

const express  = require('express');
const multer   = require('multer');
const { v4: uuidv4 } = require('uuid');
const { uploadFile }  = require('../storage');
const Metadata        = require('../models/Metadata');

const router = express.Router();

const ALLOWED_MIMES = new Set([
  'image/png', 'image/jpeg', 'image/svg+xml', 'image/webp',
  'application/pdf', 'text/plain'
]);

// ── Multer: memory storage, 25 MB limit ──────────────────────────────────────
const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 25 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (ALLOWED_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type: ${file.mimetype}. Allowed: PNG, JPEG, SVG, WebP, PDF, TXT`), false);
    }
  },
});

// ── POST /api/upload-file ─────────────────────────────────────────────────────
// Accepts multipart/form-data with field name "file".
// Optional body field "title" — defaults to the original filename.
//
// Multer errors (bad MIME type, file too large) are caught in the inline
// middleware so they return 400 / 413 instead of reaching the global 500 handler.
router.post(
  '/upload-file',

  // ① Unwrap multer errors before the async handler runs
  (req, res, next) => {
    upload.single('file')(req, res, (err) => {
      if (!err) return next();

      if (err.code === 'LIMIT_FILE_SIZE') {
        req.resume(); // Drain stream to avoid ERR_CONNECTION_ABORTED in browser
        return res.status(413).json({ error: 'File exceeds the 25 MB limit.' });
      }
      // fileFilter rejection and any other multer error → 400
      console.error(JSON.stringify({ event: 'multer_rejected', error: err.message, code: err.code }));
      req.resume(); // Drain stream to avoid ERR_CONNECTION_ABORTED in browser
      return res.status(400).json({ error: err.message });
    });
  },

  // ② Main async handler — multer errors never reach here
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file provided — use field name "file"' });
      }

      const { originalname, buffer, mimetype } = req.file;
      const ext       = originalname.includes('.') ? originalname.split('.').pop() : '';
      const objectKey = `${uuidv4()}${ext ? '.' + ext : ''}`;

      // Upload to MinIO and get public URL
      const url = await uploadFile(objectKey, buffer, mimetype);

      // Store metadata
      const title = (req.body.title || originalname).substring(0, 200);
      const doc   = await Metadata.create({
        title,
        description: req.body.description || '',
        filePath:    url,
      });

      res.status(201).json({
        data: {
          id:       doc._id,
          title:    doc.title,
          filePath: doc.filePath,
          url,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ── GET /api/get-file ─────────────────────────────────────────────────────────
// Retrieve a stored file reference.
//
// Query params (one required):
//   ?id=<metadataId>   – look up the Metadata document and return its filePath
//   ?key=<objectKey>   – construct the storage URL from the raw MinIO object key
//
// The actual file bytes are served through nginx's /storage/* proxy; this
// endpoint only resolves the reference so clients know where to fetch it.
const { BUCKET } = require('../storage');
const PUBLIC_URL  = (process.env.PUBLIC_URL || 'http://localhost').replace(/\/$/, '');

router.get('/get-file', async (req, res, next) => {
  try {
    const { id, key } = req.query;

    if (!id && !key) {
      return res.status(400).json({ error: 'Provide either ?id=<metadataId> or ?key=<objectKey>' });
    }

    if (id) {
      const doc = await Metadata.findById(id).lean();
      if (!doc) return res.status(404).json({ error: 'Not found' });
      return res.json({ data: { url: doc.filePath, filePath: doc.filePath, title: doc.title } });
    }

    // key-based lookup: construct the public URL without hitting the DB
    const url = `${PUBLIC_URL}/storage/${BUCKET}/${key}`;
    return res.json({ data: { url, filePath: url } });
  } catch (err) {
    if (err.name === 'CastError') return res.status(404).json({ error: 'Not found' });
    next(err);
  }
});

module.exports = router;

