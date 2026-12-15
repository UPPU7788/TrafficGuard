const mongoose = require('mongoose');

const disputeSchema = new mongoose.Schema(
  {
    disputeNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    challan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Challan',
      required: true,
    },
    citizen: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reason: {
      type: String,
      required: [true, 'Dispute reason is required'],
      trim: true,
    },
    disputeCategory: {
      type: String,
      enum: [
        'Incorrect Vehicle Number',
        'Already Paid / Duplicate Challan',
        'Vehicle Sold / Stolen',
        'Insufficient Evidence',
        'Incorrect Fine Amount',
        'Medical / Emergency Exemption',
        'Other',
      ],
      default: 'Other',
    },
    explanation: {
      type: String,
      required: [true, 'Detailed explanation is required'],
      trim: true,
    },
    supportingFiles: [
      {
        fileName: String,
        originalName: String,
        fileType: String,
        mimeType: String,
        size: Number,
        url: String,
        cloudinaryPublicId: String,
      },
    ],
    status: {
      type: String,
      enum: [
        'Submitted',
        'Under Review',
        'Additional Information Requested',
        'Approved',
        'Rejected',
      ],
      default: 'Submitted',
    },
    additionalInfoRequest: {
      type: String,
      default: '',
    },
    additionalInfoResponse: {
      type: String,
      default: '',
    },
    challanAdjustedAmount: {
      type: Number,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    supervisorRemarks: {
      type: String,
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    decisionHistory: [
      {
        status: String,
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        role: String,
        remark: String,
        changedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Dispute', disputeSchema);
