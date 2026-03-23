'use strict';

const mongoose = require('mongoose');

const MetadataSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    filePath: {
      type: String,
      trim: true,
      default: null,
    },
  },
  {
    timestamps: true,      // createdAt, updatedAt
    versionKey: false,
  }
);

MetadataSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Metadata', MetadataSchema);
