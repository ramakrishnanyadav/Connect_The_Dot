'use strict';

const express  = require('express');
const Metadata = require('../models/Metadata');

const router = express.Router();

// ── Helpers ───────────────────────────────────────────────────────────────────
function parseIntOr(value, fallback) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
}

// ── GET /api/metadata ─────────────────────────────────────────────────────────
// Returns paginated list, newest first.
// Query params: page (default 1), limit (default 20, max 100)
router.get('/metadata', async (req, res, next) => {
  try {
    const page  = Math.max(1, parseIntOr(req.query.page, 1));
    const limit = Math.min(100, Math.max(1, parseIntOr(req.query.limit, 20)));
    const skip  = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Metadata.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Metadata.countDocuments(),
    ]);

    res.json({
      data:  items,
      meta: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/metadata ────────────────────────────────────────────────────────
router.post('/metadata', async (req, res, next) => {
  try {
    const { title, description, filePath } = req.body;

    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return res.status(400).json({ error: 'title is required and must be a non-empty string' });
    }

    const doc = await Metadata.create({ title: title.trim(), description, filePath });
    res.status(201).json({ data: doc });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: err.message });
    }
    next(err);
  }
});

// ── GET /api/metadata/:id ─────────────────────────────────────────────────────
router.get('/metadata/:id', async (req, res, next) => {
  try {
    const doc = await Metadata.findById(req.params.id).lean();
    if (!doc) return res.status(404).json({ error: 'Not found' });
    res.json({ data: doc });
  } catch (err) {
    // Cast error → invalid Mongo ObjectId format
    if (err.name === 'CastError') return res.status(404).json({ error: 'Not found' });
    next(err);
  }
});

// ── PUT /api/metadata/:id ─────────────────────────────────────────────────────
router.put('/metadata/:id', async (req, res, next) => {
  try {
    const { title, description, filePath } = req.body;
    const update = {};
    if (title !== undefined)       update.title       = title;
    if (description !== undefined) update.description = description;
    if (filePath !== undefined)    update.filePath    = filePath;

    const doc = await Metadata.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true, runValidators: true },
    );

    if (!doc) return res.status(404).json({ error: 'Not found' });
    res.json({ data: doc });
  } catch (err) {
    if (err.name === 'CastError')       return res.status(404).json({ error: 'Not found' });
    if (err.name === 'ValidationError') return res.status(400).json({ error: err.message });
    next(err);
  }
});

// ── DELETE /api/metadata/:id ──────────────────────────────────────────────────
router.delete('/metadata/:id', async (req, res, next) => {
  try {
    const doc = await Metadata.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Not found' });
    res.status(204).send();
  } catch (err) {
    if (err.name === 'CastError') return res.status(404).json({ error: 'Not found' });
    next(err);
  }
});

module.exports = router;
