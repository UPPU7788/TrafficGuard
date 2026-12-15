const Refund = require('../models/Refund');
const Payment = require('../models/Payment');
const Challan = require('../models/Challan');
const { generateReferenceCode } = require('../utils/helpers');
const { createNotification, notifyUsersByRole } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');
const { getRazorpayClient, getRazorpayConfigStatus } = require('../services/razorpayService');

exports.createRefundRequest = async (req, res) => {
  try {
    const { paymentId, disputeId, reason } = req.body;

    const payment = await Payment.findById(paymentId).populate('challan');
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found.' });
    }

    if (
      req.user.role === 'citizen' &&
      payment.citizen.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (!['Success', 'Paid'].includes(payment.status)) {
      return res.status(400).json({
        success: false,
        message: 'Only successful payments are eligible for a refund request.',
      });
    }

    const existing = await Refund.findOne({
      payment: payment._id,
      status: { $in: ['Requested', 'Approved', 'Processed'] },
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: `A refund (${existing.refundNumber}) already exists for this transaction.`,
      });
    }

    const refund = await Refund.create({
      refundNumber: generateReferenceCode('RFD'),
      payment: payment._id,
      challan: payment.challan._id,
      citizen: payment.citizen,
      dispute: disputeId || null,
      amount: payment.totalAmount,
      reason,
      requestedBy: req.user._id,
      status: 'Requested',
      statusHistory: [
        {
          status: 'Requested',
          changedBy: req.user._id,
          role: req.user.role,
          remark: reason,
        },
      ],
    });

    await notifyUsersByRole(['supervisor'], {
      title: 'New Refund Request Awaiting Approval',
      message: `Refund ${refund.refundNumber} (₹${refund.amount}) requested for TXN ${payment.transactionId}.`,
      type: 'warning',
      relatedEntity: 'refund',
      relatedId: refund._id,
      link: '/supervisor/refunds',
    });

    await logAudit({
      req,
      action: 'REFUND_REQUESTED',
      entityType: 'Refund',
      entityId: refund._id,
      entityRef: refund.refundNumber,
      details: `Refund request of ₹${refund.amount} submitted for payment ${payment.transactionId}.`,
    });

    const populated = await Refund.findById(refund._id)
      .populate('payment', 'transactionId receiptNumber totalAmount paymentMethod')
      .populate('challan', 'challanNumber vehicleNumber')
      .populate('citizen', 'name email phone');

    res.status(201).json({
      success: true,
      message: 'Refund request submitted for supervisor approval.',
      refund: populated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getRefunds = async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === 'citizen') {
      filter.citizen = req.user._id;
    }
    if (req.query.status) filter.status = req.query.status;

    const refunds = await Refund.find(filter)
      .populate('payment', 'transactionId receiptNumber totalAmount paymentMethod status')
      .populate('challan', 'challanNumber vehicleNumber paymentStatus')
      .populate('citizen', 'name email phone')
      .populate('supervisorReviewedBy', 'name badgeNumber')
      .populate('processedBy', 'name badgeNumber')
      .sort({ createdAt: -1 });

    res.json({ success: true, refunds });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Supervisor approves or rejects refund request
exports.supervisorReviewRefund = async (req, res) => {
  try {
    const { action, remarks } = req.body;
    const refund = await Refund.findById(req.params.id);

    if (!refund) {
      return res.status(404).json({ success: false, message: 'Refund request not found.' });
    }
    if (refund.status !== 'Requested') {
      return res.status(400).json({
        success: false,
        message: `Refund cannot be reviewed (current status: ${refund.status}).`,
      });
    }

    const isApprove = action === 'approve';
    refund.status = isApprove ? 'Approved' : 'Rejected';
    refund.supervisorReviewedBy = req.user._id;
    refund.supervisorRemarks = remarks || (isApprove ? 'Approved by supervisor' : 'Rejected by supervisor');
    refund.supervisorReviewedAt = new Date();
    refund.statusHistory.push({
      status: refund.status,
      changedBy: req.user._id,
      role: req.user.role,
      remark: refund.supervisorRemarks,
    });
    await refund.save();

    await createNotification({
      recipient: refund.citizen,
      title: `Refund Request ${refund.status}`,
      message: `Your refund request ${refund.refundNumber} (₹${refund.amount}) was ${refund.status.toLowerCase()} by supervisor.`,
      type: isApprove ? 'success' : 'error',
      relatedEntity: 'refund',
      relatedId: refund._id,
      link: '/citizen/payments',
    });

    await logAudit({
      req,
      action: isApprove ? 'REFUND_SUPERVISOR_APPROVED' : 'REFUND_SUPERVISOR_REJECTED',
      entityType: 'Refund',
      entityId: refund._id,
      entityRef: refund.refundNumber,
      details: refund.supervisorRemarks,
    });

    if (isApprove) {
      await notifyUsersByRole(['finance'], {
        title: 'Approved Refund Ready to Process',
        message: `Refund ${refund.refundNumber} (₹${refund.amount}) has been approved by supervisor.`,
        type: 'info',
        relatedEntity: 'refund',
        relatedId: refund._id,
        link: '/finance/refunds',
      });
    }

    res.json({
      success: true,
      message: `Refund ${refund.status.toLowerCase()} successfully.`,
      refund,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Finance staff processes approved refund
exports.processRefund = async (req, res) => {
  try {
    const { financeRemarks } = req.body;
    const refund = await Refund.findById(req.params.id);

    if (!refund) {
      return res.status(404).json({ success: false, message: 'Refund request not found.' });
    }
    if (refund.status !== 'Approved') {
      return res.status(400).json({
        success: false,
        message: 'Only supervisor-approved refunds can be processed by finance staff.',
      });
    }

    let refundReferenceId = '';
    const payment = await Payment.findById(refund.payment);

    if (payment?.razorpayPaymentId && payment.razorpayPaymentId.startsWith('pay_')) {
      const { configured } = getRazorpayConfigStatus();
      if (configured || process.env.NODE_ENV === 'test') {
        try {
          const razorpay = getRazorpayClient();
          const rzpRefund = await razorpay.payments.refund(payment.razorpayPaymentId, {
            amount: Math.round(refund.amount * 100),
            notes: {
              refundNumber: refund.refundNumber,
              challanId: refund.challan.toString(),
            },
          });
          refundReferenceId = rzpRefund?.id || `rfnd_${Date.now()}`;
        } catch (rzpErr) {
          const apiMsg =
            rzpErr?.error?.description || rzpErr?.message || 'Razorpay refund API error.';
          return res.status(502).json({
            success: false,
            message: `Razorpay refund processing failed: ${apiMsg}`,
          });
        }
      }
    }

    if (!refundReferenceId) {
      refundReferenceId = `RFD-REF-${Date.now().toString().slice(-6)}`;
    }

    refund.status = 'Processed';
    refund.processedBy = req.user._id;
    refund.financeRemarks = financeRemarks || 'Authorized refund payout completed.';
    refund.refundReferenceId = refundReferenceId;
    refund.processedAt = new Date();
    refund.statusHistory.push({
      status: 'Processed',
      changedBy: req.user._id,
      role: req.user.role,
      remark: `Processed payout ref: ${refundReferenceId}`,
    });
    await refund.save();

    await logAudit({
      req,
      action: 'REFUND_PROCESSED',
      entityType: 'Refund',
      entityId: refund._id,
      entityRef: refund.refundNumber,
      details: `Finance processed refund payout ₹${refund.amount} (Ref: ${refundReferenceId}).`,
    });

    // Update related Payment and Challan records
    await Payment.findByIdAndUpdate(refund.payment, { status: 'Refunded' });
    await Challan.findByIdAndUpdate(refund.challan, {
      paymentStatus: 'Refunded',
      $push: {
        statusHistory: {
          status: 'Refunded',
          changedBy: req.user._id,
          remark: `Refunded via ${refund.refundNumber} (${refundReferenceId})`,
        },
      },
    });

    await createNotification({
      recipient: refund.citizen,
      title: 'Refund Processed',
      message: `Your refund ${refund.refundNumber} of ₹${refund.amount} has been processed (Ref: ${refundReferenceId}).`,
      type: 'success',
      relatedEntity: 'refund',
      relatedId: refund._id,
      link: '/citizen/payments',
    });

    res.json({
      success: true,
      message: 'Refund processed and payment/challan records updated.',
      refund,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
