const mongoose = require('mongoose');

const evidenceFileSchema = new mongoose.Schema(
  {
    fileName: String,
    originalName: String,
    fileType: {
      type: String,
      enum: ['image', 'video', 'document'],
      default: 'image',
    },
    mimeType: String,
    size: Number,
    fileHash: { type: String, default: '', index: true },
    url: String,
    cloudinaryPublicId: { type: String, default: '' },
    storageProvider: { type: String, enum: ['local', 'cloudinary'], default: 'local' },
  },
  { _id: true }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: String,
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    role: String,
    remark: String,
    changedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const violationReportSchema = new mongoose.Schema(
  {
    reportNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    citizen: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    vehicle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      default: null,
    },
    vehicleNumber: {
      type: String,
      required: [true, 'Vehicle registration number is required'],
      uppercase: true,
      trim: true,
    },
    vehicleType: {
      type: String,
      required: [true, 'Vehicle type is required'],
    },
    violationCategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ViolationCategory',
      required: [true, 'Violation category is required'],
    },
    violationDate: {
      type: Date,
      required: [true, 'Violation date is required'],
    },
    violationTime: {
      type: String,
      required: [true, 'Violation time is required'],
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
    },
    city: {
      type: String,
      trim: true,
      default: '',
    },
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true,
    },
    district: {
      type: String,
      required: [true, 'District/Region is required'],
      trim: true,
    },
    latitude: {
      type: Number,
      default: null,
    },
    longitude: {
      type: Number,
      default: null,
    },
    region: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Region',
      default: null,
    },
    description: {
      type: String,
      required: [true, 'Description of violation is required'],
      trim: true,
    },
    evidenceFiles: {
      type: [evidenceFileSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one photo or video evidence file is required.',
      },
    },
    aiSuggestions: {
      anprPlate: { type: String, default: '' },
      anprConfidence: { type: Number, default: 0 },
      anprEngine: { type: String, default: '' },
      detectedObjects: { type: [mongoose.Schema.Types.Mixed], default: [] },
      suggestedConditions: { type: [mongoose.Schema.Types.Mixed], default: [] },
      analyzedAt: { type: Date, default: null },
    },
    escalated: {
      type: Boolean,
      default: false,
    },
    escalationReason: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: [
        'Submitted',
        'Under Review',
        'Additional Information Required',
        'Additional Information Requested',
        'Approved',
        'Validated',
        'Rejected',
        'Fine Generated',
        'Challan Generated',
        'Closed',
      ],
      default: 'Submitted',
    },
    assignedOfficer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    officerRemarks: {
      type: String,
      default: '',
    },
    rejectionReason: {
      type: String,
      default: '',
    },
    additionalInfoRequest: {
      type: String,
      default: '',
    },
    additionalInfoResponse: {
      type: String,
      default: '',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    statusHistory: [statusHistorySchema],
  },
  { timestamps: true }
);

violationReportSchema.index({ citizen: 1, createdAt: -1 });
violationReportSchema.index({ region: 1, status: 1 });

module.exports = mongoose.model('ViolationReport', violationReportSchema);
