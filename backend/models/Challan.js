const mongoose = require('mongoose');

const challanSchema = new mongoose.Schema(
  {
    challanNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    report: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ViolationReport',
      required: true,
      unique: true,
    },
    citizen: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    vehicleNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    vehicleType: {
      type: String,
      default: '',
    },
    violationCategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ViolationCategory',
      required: true,
    },
    violationDate: {
      type: Date,
      required: true,
    },
    location: {
      type: String,
      default: '',
    },
    region: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Region',
      default: null,
    },
    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    fineSchedule: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FineSchedule',
      default: null,
    },
    fineAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    lateFee: {
      type: Number,
      default: 0,
      min: 0,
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
    totalPayable: {
      type: Number,
      required: true,
      min: 0,
    },
    description: {
      type: String,
      default: '',
    },
    issueDate: {
      type: Date,
      default: Date.now,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['Unpaid', 'Paid', 'Refunded', 'Cancelled'],
      default: 'Unpaid',
    },
    paidAt: {
      type: Date,
      default: null,
    },
    statusHistory: [
      {
        status: String,
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        remark: String,
        changedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Challan', challanSchema);
