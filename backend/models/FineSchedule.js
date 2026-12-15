const mongoose = require('mongoose');

const fineScheduleSchema = new mongoose.Schema(
  {
    violationCategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ViolationCategory',
      required: true,
      unique: true,
    },
    baseFineAmount: {
      type: Number,
      required: [true, 'Base fine amount is required'],
      min: [0, 'Fine amount cannot be negative'],
    },
    lateFeePerDay: {
      type: Number,
      default: 50,
      min: 0,
    },
    maxLateFee: {
      type: Number,
      default: 2000,
      min: 0,
    },
    dueDays: {
      type: Number,
      default: 15,
      min: 1,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    scheduleType: {
      type: String,
      enum: ['Sample / Demonstration', 'Verified Official'],
      default: 'Sample / Demonstration',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    changeHistory: [
      {
        previousAmount: Number,
        newAmount: Number,
        previousLateFeePerDay: Number,
        newLateFeePerDay: Number,
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        reason: { type: String, default: 'Schedule updated' },
        changedAt: { type: Date, default: Date.now },
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FineSchedule', fineScheduleSchema);
