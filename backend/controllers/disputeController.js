const Dispute = require('../models/Dispute');
const Challan = require('../models/Challan');
const { processUploadedEvidence } = require('../services/cloudinaryService');
const { generateReferenceCode } = require('../utils/helpers');
const { createNotification, notifyUsersByRole } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');

exports.createDispute = async (req, res) => {
  try {
    const { challanId, disputeCategory = 'Other', reason, explanation } = req.body;

    const challan = await Challan.findById(challanId);
    if (!challan) {
      return res.status(404).json({ success: false, message: 'Challan not found.' });
    }

    if (challan.citizen.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only dispute challans assigned to your account.',
      });
    }

    const existingActive = await Dispute.findOne({
      challan: challan._id,
      status: { $in: ['Submitted', 'Under Review', 'Additional Information Requested'] },
    });

    if (existingActive) {
      return res.status(400).json({
        success: false,
        message: `An active dispute (${existingActive.disputeNumber}) already exists for this challan.`,
      });
    }

    const supportingFiles = await processUploadedEvidence(req.files || [], 'disputes');

    const dispute = await Dispute.create({
      disputeNumber: generateReferenceCode('DSP'),
      challan: challan._id,
      citizen: req.user._id,
      disputeCategory,
      reason,
      explanation,
      supportingFiles,
      status: 'Submitted',
      decisionHistory: [
        {
          status: 'Submitted',
          changedBy: req.user._id,
          role: 'citizen',
          remark: `Dispute submitted (${disputeCategory}).`,
        },
      ],
    });

    await createNotification({
      recipient: req.user._id,
      title: 'Dispute Submitted',
      message: `Dispute ${dispute.disputeNumber} for Challan ${challan.challanNumber} has been submitted for supervisor review.`,
      type: 'info',
      relatedEntity: 'dispute',
      relatedId: dispute._id,
      link: '/citizen/disputes',
    });

    await notifyUsersByRole(['supervisor'], {
      title: 'New Challan Dispute Filed',
      message: `Dispute ${dispute.disputeNumber} raised on Challan ${challan.challanNumber} (${reason}).`,
      type: 'warning',
      relatedEntity: 'dispute',
      relatedId: dispute._id,
      link: '/supervisor/disputes',
    });

    await logAudit({
      req,
      action: 'DISPUTE_SUBMITTED',
      entityType: 'Dispute',
      entityId: dispute._id,
      entityRef: dispute.disputeNumber,
      details: `Citizen filed dispute for Challan ${challan.challanNumber} (${disputeCategory}).`,
    });

    const populated = await Dispute.findById(dispute._id)
      .populate({
        path: 'challan',
        populate: { path: 'violationCategory', select: 'name code' },
      })
      .populate('citizen', 'name email phone');

    res.status(201).json({
      success: true,
      message: 'Dispute submitted successfully.',
      dispute: populated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getDisputes = async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === 'citizen') {
      filter.citizen = req.user._id;
    }
    if (req.query.status) filter.status = req.query.status;

    const disputes = await Dispute.find(filter)
      .populate({
        path: 'challan',
        populate: [
          { path: 'violationCategory', select: 'name code' },
          { path: 'region', select: 'name district state' },
        ],
      })
      .populate('citizen', 'name email phone')
      .populate('reviewedBy', 'name badgeNumber role')
      .populate('decisionHistory.changedBy', 'name role badgeNumber')
      .sort({ createdAt: -1 });

    res.json({ success: true, disputes });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.provideDisputeAdditionalInfo = async (req, res) => {
  try {
    const dispute = await Dispute.findById(req.params.id).populate('challan');
    if (!dispute) {
      return res.status(404).json({ success: false, message: 'Dispute not found.' });
    }
    if (dispute.citizen.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    if (dispute.status !== 'Additional Information Requested') {
      return res.status(400).json({
        success: false,
        message: 'Additional info can only be submitted when requested by a supervisor.',
      });
    }

    const newFiles = await processUploadedEvidence(req.files || [], 'disputes');
    if (newFiles.length) dispute.supportingFiles.push(...newFiles);
    dispute.additionalInfoResponse = req.body.response || 'Supporting documents attached.';
    dispute.status = 'Under Review';
    dispute.decisionHistory.push({
      status: 'Under Review',
      changedBy: req.user._id,
      role: 'citizen',
      remark: `Citizen provided additional info: ${dispute.additionalInfoResponse}`,
    });
    await dispute.save();

    await logAudit({
      req,
      action: 'DISPUTE_ADDITIONAL_INFO_SUBMITTED',
      entityType: 'Dispute',
      entityId: dispute._id,
      entityRef: dispute.disputeNumber,
      details: 'Citizen responded to supervisor dispute inquiry.',
    });

    res.json({
      success: true,
      message: 'Additional dispute information submitted.',
      dispute,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.reviewDispute = async (req, res) => {
  try {
    const { action, supervisorRemarks, challanAdjustedAmount } = req.body;
    const dispute = await Dispute.findById(req.params.id).populate('challan');

    if (!dispute) {
      return res.status(404).json({ success: false, message: 'Dispute not found.' });
    }

    if (['Approved', 'Rejected'].includes(dispute.status)) {
      return res.status(400).json({
        success: false,
        message: `Dispute has already been finalized (${dispute.status}).`,
      });
    }

    const previousStatus = dispute.status;
    let nextStatus = dispute.status;
    let notifType = 'info';
    let notifMsg = '';

    if (action === 'under_review') {
      nextStatus = 'Under Review';
      notifMsg = `Dispute ${dispute.disputeNumber} is now under supervisor review.`;
    } else if (action === 'request_info') {
      if (!supervisorRemarks || !supervisorRemarks.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Please specify what additional information is needed.',
        });
      }
      nextStatus = 'Additional Information Requested';
      dispute.additionalInfoRequest = supervisorRemarks.trim();
      notifType = 'warning';
      notifMsg = `Supervisor requested additional info for Dispute ${dispute.disputeNumber}: ${supervisorRemarks}`;
    } else if (action === 'approve') {
      if (!supervisorRemarks || !supervisorRemarks.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Supervisor remarks are required when making a dispute decision.',
        });
      }
      nextStatus = 'Approved';
      notifType = 'success';

      const challan = await Challan.findById(dispute.challan._id);
      if (challan && challan.paymentStatus === 'Unpaid') {
        if (
          challanAdjustedAmount !== undefined &&
          challanAdjustedAmount !== null &&
          Number(challanAdjustedAmount) > 0 &&
          Number(challanAdjustedAmount) < challan.fineAmount
        ) {
          const reduced = Number(challanAdjustedAmount);
          dispute.challanAdjustedAmount = reduced;
          challan.fineAmount = reduced;
          challan.totalPayable = reduced + (challan.lateFee || 0);
          challan.statusHistory.push({
            status: 'Reduced',
            changedBy: req.user._id,
            remark: `Fine reduced to ₹${reduced} under approved dispute ${dispute.disputeNumber}`,
          });
          await challan.save();
          notifMsg = `Dispute ${dispute.disputeNumber} approved! Fine for ${challan.challanNumber} reduced to ₹${reduced}.`;
        } else {
          challan.paymentStatus = 'Cancelled';
          challan.statusHistory.push({
            status: 'Cancelled',
            changedBy: req.user._id,
            remark: `Challan cancelled following approved dispute ${dispute.disputeNumber}`,
          });
          await challan.save();
          notifMsg = `Dispute ${dispute.disputeNumber} was approved! Challan ${challan.challanNumber} has been cancelled.`;
        }
      } else {
        notifMsg = `Dispute ${dispute.disputeNumber} was approved! Since Challan ${challan?.challanNumber} was already paid, you may submit a refund request.`;
      }
    } else if (action === 'reject') {
      if (!supervisorRemarks || !supervisorRemarks.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Supervisor remarks are required when rejecting a dispute.',
        });
      }
      nextStatus = 'Rejected';
      notifType = 'error';
      notifMsg = `Dispute ${dispute.disputeNumber} was rejected: ${supervisorRemarks}`;
    } else {
      return res.status(400).json({ success: false, message: 'Invalid dispute action.' });
    }

    dispute.status = nextStatus;
    dispute.supervisorRemarks = supervisorRemarks || dispute.supervisorRemarks;
    dispute.reviewedBy = req.user._id;
    dispute.reviewedAt = new Date();
    dispute.decisionHistory.push({
      status: nextStatus,
      changedBy: req.user._id,
      role: req.user.role,
      remark: supervisorRemarks || `Marked as ${nextStatus}`,
    });

    await dispute.save();

    await createNotification({
      recipient: dispute.citizen,
      title: `Dispute ${nextStatus}`,
      message: notifMsg,
      type: notifType,
      relatedEntity: 'dispute',
      relatedId: dispute._id,
      link: '/citizen/disputes',
    });

    await logAudit({
      req,
      action: `DISPUTE_${action.toUpperCase()}`,
      entityType: 'Dispute',
      entityId: dispute._id,
      entityRef: dispute.disputeNumber,
      details: `Dispute ${dispute.disputeNumber} moved ${previousStatus} -> ${nextStatus}. Remarks: ${supervisorRemarks || ''}`,
      previousState: { status: previousStatus },
      newState: { status: nextStatus, challanAdjustedAmount: dispute.challanAdjustedAmount },
    });

    const updated = await Dispute.findById(dispute._id)
      .populate({
        path: 'challan',
        populate: { path: 'violationCategory', select: 'name code' },
      })
      .populate('citizen', 'name email phone')
      .populate('reviewedBy', 'name badgeNumber role')
      .populate('decisionHistory.changedBy', 'name role badgeNumber');

    res.json({
      success: true,
      message: `Dispute updated to ${nextStatus}.`,
      dispute: updated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
