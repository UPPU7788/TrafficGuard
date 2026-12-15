const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    transactionId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    receiptNumber: {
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
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentMethod: {
      type: String,
      enum: ['UPI', 'Debit/Credit Card', 'Net Banking', 'Razorpay', 'Wallet'],
      required: true,
    },
    gateway: {
      type: String,
      enum: ['Razorpay Test Mode', 'Razorpay Live Mode', 'Razorpay'],
      default: 'Razorpay Test Mode',
    },
    razorpayOrderId: {
      type: String,
      default: '',
      index: true,
    },
    razorpayPaymentId: {
      type: String,
      default: '',
      index: true,
    },
    razorpaySignature: {
      type: String,
      default: '',
    },
    paymentDetails: {
      reference: { type: String, default: '' },
      accountLabel: { type: String, default: '' },
      methodRaw: { type: String, default: '' },
      vpa: { type: String, default: '' },
      bank: { type: String, default: '' },
      cardLast4: { type: String, default: '' },
      wallet: { type: String, default: '' },
    },
    status: {
      type: String,
      enum: ['Pending', 'Processing', 'Success', 'Paid', 'Failed', 'Refunded'],
      default: 'Pending',
    },
    failureReason: {
      type: String,
      default: '',
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    paidAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

paymentSchema.index({ challan: 1, status: 1 });
paymentSchema.index({ citizen: 1, createdAt: -1 });

module.exports = mongoose.model('Payment', paymentSchema);
