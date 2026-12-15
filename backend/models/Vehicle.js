const mongoose = require('mongoose');

const vehicleSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    registrationNumber: {
      type: String,
      required: [true, 'Vehicle registration number is required'],
      uppercase: true,
      trim: true,
    },
    vehicleType: {
      type: String,
      enum: [
        'Two-Wheeler',
        'Three-Wheeler',
        'Four-Wheeler (Car)',
        'Commercial / Truck',
        'Bus',
        'Other',
      ],
      required: [true, 'Vehicle type is required'],
    },
    brand: {
      type: String,
      required: [true, 'Vehicle brand is required'],
      trim: true,
    },
    model: {
      type: String,
      required: [true, 'Vehicle model is required'],
      trim: true,
    },
    color: {
      type: String,
      trim: true,
      default: '',
    },
    ownerName: {
      type: String,
      trim: true,
      default: '',
    },
    registrationDetails: {
      type: String,
      trim: true,
      default: '',
    },
    registrationState: {
      type: String,
      required: [true, 'Registration state is required'],
      trim: true,
    },
    registrationDate: {
      type: Date,
      required: [true, 'Registration date is required'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Prevent duplicate vehicle registrations within the same citizen account
vehicleSchema.index({ owner: 1, registrationNumber: 1 }, { unique: true });

module.exports = mongoose.model('Vehicle', vehicleSchema);
