const mongoose = require('mongoose');

const systemSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'default',
    },
    platformName: {
      type: String,
      default: 'TrafficGuard',
    },
    supportEmail: {
      type: String,
      default: 'support@trafficguard.edu.demo',
    },
    supportPhone: {
      type: String,
      default: '+91 1800-112-2026',
    },
    defaultDueDays: {
      type: Number,
      default: 15,
    },
    defaultLateFeePerDay: {
      type: Number,
      default: 50,
    },
    maxEvidenceFileSizeMB: {
      type: Number,
      default: 10,
    },
    autoAssignOfficerByRegion: {
      type: Boolean,
      default: true,
    },
    maintenanceBanner: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SystemSetting', systemSettingSchema);
