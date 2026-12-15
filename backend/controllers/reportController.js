const fs = require('fs');
const ViolationReport = require('../models/ViolationReport');
const Region = require('../models/Region');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const SystemSetting = require('../models/SystemSetting');
const { processUploadedEvidence } = require('../services/cloudinaryService');
const { generateReferenceCode } = require('../utils/helpers');
const { createNotification } = require('../services/notificationService');
const { logAudit } = require('../services/auditService');

const buildReportFilter = async (req) => {
  const filter = {};
  const { status, category, region, search, startDate, endDate, scope, escalated } = req.query;

  if (req.user.role === 'citizen') {
    filter.citizen = req.user._id;
  } else if (req.user.role === 'officer') {
    const officerOr = [{ assignedOfficer: req.user._id }];
    if (req.user.region) {
      officerOr.push({ region: req.user.region._id || req.user.region });
    }
    filter.$or = officerOr;
  } else if (req.user.role === 'supervisor' && req.user.region && scope !== 'all') {
    filter.region = req.user.region._id || req.user.region;
  }

  if (status) filter.status = status;
  if (category) filter.violationCategory = category;
  if (region && ['admin', 'supervisor'].includes(req.user.role)) filter.region = region;
  if (escalated === 'true') filter.escalated = true;

  if (startDate || endDate) {
    filter.violationDate = {};
    if (startDate) filter.violationDate.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.violationDate.$lte = end;
    }
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    const searchCond = [
      { reportNumber: regex },
      { vehicleNumber: regex },
      { location: regex },
      { district: regex },
      { city: regex },
    ];
    if (['admin', 'supervisor', 'officer'].includes(req.user.role)) {
      const matchingCitizens = await User.find({ name: regex }).select('_id');
      if (matchingCitizens.length) {
        searchCond.push({ citizen: { $in: matchingCitizens.map((c) => c._id) } });
      }
    }

    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
      delete filter.$or;
    } else {
      filter.$or = searchCond;
    }
  }

  return filter;
};

exports.createReport = async (req, res) => {
  try {
    const {
      vehicleId,
      vehicleNumber,
      vehicleType,
      violationCategory,
      violationDate,
      violationTime,
      location,
      city,
      state,
      district,
      latitude,
      longitude,
      regionId,
      description,
      aiSuggestions,
    } = req.body;

    const uploadedFiles = req.files || [];
    if (uploadedFiles.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Photo or video evidence is compulsory. Please attach at least one image or video.',
      });
    }

    const hasPhotoOrVideo = uploadedFiles.some(
      (f) =>
        (f.mimetype?.startsWith('image/') || f.mimetype?.startsWith('video/')) &&
        Number(f.size) > 0
    );
    if (!hasPhotoOrVideo) {
      uploadedFiles.forEach((f) => {
        if (f.path) fs.unlink(f.path, () => {});
      });
      return res.status(400).json({
        success: false,
        message: 'At least one non-empty photo or video evidence file is required.',
      });
    }

    const normalizedVehicleNum = vehicleNumber.trim().toUpperCase().replace(/\s+/g, '');

    let region = null;
    if (regionId) {
      region = await Region.findById(regionId);
    }
    if (!region && district) {
      region = await Region.findOne({
        isActive: true,
        $or: [
          { district: new RegExp(district.trim(), 'i') },
          { name: new RegExp(district.trim(), 'i') },
          { state: new RegExp((state || '').trim(), 'i') },
        ],
      });
    }
    if (!region) {
      region = await Region.findOne({ isActive: true });
    }

    let assignedOfficer = null;
    const settings = await SystemSetting.findOne({ key: 'default' });
    if (!settings || settings.autoAssignOfficerByRegion !== false) {
      if (region) {
        assignedOfficer = await User.findOne({
          role: 'officer',
          region: region._id,
          isActive: true,
        });
      }
      if (!assignedOfficer) {
        assignedOfficer = await User.findOne({ role: 'officer', isActive: true });
      }
    }

    let linkedVehicle = null;
    if (vehicleId) {
      linkedVehicle = await Vehicle.findOne({ _id: vehicleId, owner: req.user._id });
    } else {
      linkedVehicle = await Vehicle.findOne({
        owner: req.user._id,
        registrationNumber: normalizedVehicleNum,
      });
    }

    const evidenceFiles = await processUploadedEvidence(uploadedFiles, 'evidence');
    if (!evidenceFiles || evidenceFiles.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Evidence upload failed. At least one valid photo or video is required.',
      });
    }
    const reportNumber = generateReferenceCode('REP');

    let parsedAiSuggestions = undefined;
    if (aiSuggestions) {
      try {
        parsedAiSuggestions =
          typeof aiSuggestions === 'string' ? JSON.parse(aiSuggestions) : aiSuggestions;
      } catch {
        parsedAiSuggestions = undefined;
      }
    }

    const report = await ViolationReport.create({
      reportNumber,
      citizen: req.user._id,
      vehicle: linkedVehicle ? linkedVehicle._id : null,
      vehicleNumber: normalizedVehicleNum,
      vehicleType,
      violationCategory,
      violationDate,
      violationTime,
      location,
      city: city || '',
      state,
      district,
      latitude: latitude !== undefined && latitude !== '' ? Number(latitude) : null,
      longitude: longitude !== undefined && longitude !== '' ? Number(longitude) : null,
      region: region ? region._id : null,
      description,
      evidenceFiles,
      ...(parsedAiSuggestions ? { aiSuggestions: parsedAiSuggestions } : {}),
      status: 'Submitted',
      assignedOfficer: assignedOfficer ? assignedOfficer._id : null,
      statusHistory: [
        {
          status: 'Submitted',
          changedBy: req.user._id,
          role: 'citizen',
          remark: 'Traffic violation report submitted with evidence.',
        },
      ],
    });

    await createNotification({
      recipient: req.user._id,
      title: 'Violation Report Submitted',
      message: `Report ${report.reportNumber} for vehicle ${report.vehicleNumber} has been logged.`,
      type: 'success',
      relatedEntity: 'report',
      relatedId: report._id,
      link: `/citizen/reports/${report._id}`,
      recipientEmail: req.user.email,
    });

    if (assignedOfficer) {
      await createNotification({
        recipient: assignedOfficer._id,
        title: 'New Violation Report Assigned',
        message: `Report ${report.reportNumber} (${report.vehicleNumber}) in ${district} requires officer review.`,
        type: 'info',
        relatedEntity: 'report',
        relatedId: report._id,
        link: `/officer/reports/${report._id}`,
        recipientEmail: assignedOfficer.email,
      });
    }

    await logAudit({
      req,
      action: 'REPORT_SUBMITTED',
      entityType: 'ViolationReport',
      entityId: report._id,
      entityRef: report.reportNumber,
      details: `Citizen reported ${report.vehicleNumber} at ${report.location}.`,
    });

    const populated = await ViolationReport.findById(report._id)
      .populate('violationCategory', 'name code severity')
      .populate('region', 'name code state district')
      .populate('assignedOfficer', 'name badgeNumber email');

    res.status(201).json({
      success: true,
      message: 'Traffic violation report submitted successfully.',
      report: populated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getReports = async (req, res) => {
  try {
    const { page = 1, limit = 20, sort = '-createdAt' } = req.query;
    const filter = await buildReportFilter(req);

    const skip = (Number(page) - 1) * Number(limit);
    const [reports, total] = await Promise.all([
      ViolationReport.find(filter)
        .populate('citizen', 'name email phone')
        .populate('violationCategory', 'name code severity')
        .populate('region', 'name code state district')
        .populate('assignedOfficer', 'name badgeNumber email')
        .populate('reviewedBy', 'name badgeNumber role')
        .sort(sort)
        .skip(skip)
        .limit(Number(limit)),
      ViolationReport.countDocuments(filter),
    ]);

    res.json({
      success: true,
      reports,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.exportReportsCsv = async (req, res) => {
  try {
    const filter = await buildReportFilter(req);
    const reports = await ViolationReport.find(filter)
      .populate('citizen', 'name email')
      .populate('violationCategory', 'name')
      .populate('region', 'name district state')
      .populate('assignedOfficer', 'name badgeNumber')
      .sort({ createdAt: -1 })
      .limit(2000);

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Report Number',
      'Vehicle Number',
      'Vehicle Type',
      'Violation Category',
      'Violation Date',
      'Location',
      'Region',
      'Status',
      'Assigned Officer',
      'Citizen',
      'Created At',
    ];
    const rows = reports.map((r) =>
      [
        r.reportNumber,
        r.vehicleNumber,
        r.vehicleType,
        r.violationCategory?.name || '',
        r.violationDate ? new Date(r.violationDate).toISOString().slice(0, 10) : '',
        r.location,
        r.region?.name || r.district,
        r.status,
        r.assignedOfficer?.name || 'Unassigned',
        r.citizen?.name || '',
        r.createdAt ? new Date(r.createdAt).toISOString() : '',
      ]
        .map(escapeCsv)
        .join(',')
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="trafficguard-reports.csv"');
    res.send([headers.join(','), ...rows].join('\n'));
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getReportById = async (req, res) => {
  try {
    const report = await ViolationReport.findById(req.params.id)
      .populate('citizen', 'name email phone city state')
      .populate('vehicle')
      .populate('violationCategory', 'name code severity description')
      .populate('region', 'name code state district')
      .populate('assignedOfficer', 'name badgeNumber email phone')
      .populate('reviewedBy', 'name badgeNumber role')
      .populate('statusHistory.changedBy', 'name role badgeNumber');

    if (!report) {
      return res.status(404).json({ success: false, message: 'Violation report not found.' });
    }

    if (
      req.user.role === 'citizen' &&
      report.citizen._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (req.user.role === 'officer') {
      const userRegionId = req.user.region?._id?.toString() || req.user.region?.toString();
      const reportRegionId = report.region?._id?.toString();
      const isAssigned = report.assignedOfficer?._id?.toString() === req.user._id.toString();
      if (!isAssigned && (!userRegionId || userRegionId !== reportRegionId)) {
        return res.status(403).json({
          success: false,
          message: 'Officers can only access reports assigned to their region.',
        });
      }
    }

    res.json({ success: true, report });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.provideAdditionalInfo = async (req, res) => {
  try {
    const report = await ViolationReport.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }
    if (report.citizen.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    if (!['Additional Information Required', 'Additional Information Requested'].includes(report.status)) {
      return res.status(400).json({
        success: false,
        message: 'Additional info can only be submitted when requested by an officer.',
      });
    }

    const newFiles = await processUploadedEvidence(req.files || [], 'evidence');
    if (newFiles.length) {
      report.evidenceFiles.push(...newFiles);
    }
    report.additionalInfoResponse = req.body.response || 'Additional evidence uploaded.';
    report.status = 'Under Review';
    report.statusHistory.push({
      status: 'Under Review',
      changedBy: req.user._id,
      role: 'citizen',
      remark: `Citizen provided requested info: ${report.additionalInfoResponse}`,
    });

    await report.save();

    if (report.assignedOfficer) {
      await createNotification({
        recipient: report.assignedOfficer,
        title: 'Citizen Provided Additional Info',
        message: `Report ${report.reportNumber} has updated details/evidence ready for review.`,
        type: 'info',
        relatedEntity: 'report',
        relatedId: report._id,
        link: `/officer/reports/${report._id}`,
      });
    }

    await logAudit({
      req,
      action: 'REPORT_ADDITIONAL_INFO_SUBMITTED',
      entityType: 'ViolationReport',
      entityId: report._id,
      entityRef: report.reportNumber,
      details: 'Citizen submitted requested clarification/evidence.',
    });

    res.json({
      success: true,
      message: 'Additional information submitted. Report is back under review.',
      report,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.reviewReport = async (req, res) => {
  try {
    const { action, remarks, rejectionReason, additionalInfoRequest, escalationReason } = req.body;
    const report = await ViolationReport.findById(req.params.id);

    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }

    if (req.user.role === 'officer') {
      const userRegionId = req.user.region?._id?.toString() || req.user.region?.toString();
      const reportRegionId = report.region?.toString();
      const isAssigned = report.assignedOfficer?.toString() === req.user._id.toString();
      if (!isAssigned && (!userRegionId || userRegionId !== reportRegionId)) {
        return res.status(403).json({
          success: false,
          message: 'You can only review reports in your assigned region.',
        });
      }
    }

    if (['Fine Generated', 'Challan Generated'].includes(report.status) && action !== 'close') {
      return res.status(400).json({
        success: false,
        message: 'A challan has already been generated for this report.',
      });
    }

    const previousStatus = report.status;
    let nextStatus = report.status;
    let notifTitle = '';
    let notifMsg = '';
    let notifType = 'info';

    if (action === 'under_review') {
      nextStatus = 'Under Review';
      if (!report.assignedOfficer && req.user.role === 'officer') {
        report.assignedOfficer = req.user._id;
      }
      notifTitle = 'Report Under Review';
      notifMsg = `Report ${report.reportNumber} is currently being examined by a traffic officer.`;
    } else if (action === 'approve' || action === 'validate') {
      nextStatus = 'Approved';
      notifTitle = 'Violation Report Approved';
      notifMsg = `Report ${report.reportNumber} has been verified and approved by the traffic officer.`;
      notifType = 'success';
    } else if (action === 'reject') {
      if (!rejectionReason || !rejectionReason.trim()) {
        return res.status(400).json({
          success: false,
          message: 'A rejection reason is mandatory when rejecting a report.',
        });
      }
      nextStatus = 'Rejected';
      report.rejectionReason = rejectionReason.trim();
      notifTitle = 'Violation Report Rejected';
      notifMsg = `Report ${report.reportNumber} was rejected: ${report.rejectionReason}`;
      notifType = 'error';
    } else if (action === 'request_info') {
      if (!additionalInfoRequest || !additionalInfoRequest.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Please specify what additional information is required.',
        });
      }
      nextStatus = 'Additional Information Required';
      report.additionalInfoRequest = additionalInfoRequest.trim();
      notifTitle = 'Additional Information Requested';
      notifMsg = `Officer requested more details for report ${report.reportNumber}: ${report.additionalInfoRequest}`;
      notifType = 'warning';
    } else if (action === 'escalate') {
      report.escalated = true;
      report.escalationReason = escalationReason || remarks || 'Escalated for supervisor review.';
      nextStatus = 'Under Review';
      notifTitle = 'Report Escalated to Supervisor';
      notifMsg = `Report ${report.reportNumber} has been escalated to a supervisor for complex case review.`;
      notifType = 'warning';
    } else if (action === 'close') {
      nextStatus = 'Closed';
      notifTitle = 'Report Case Closed';
      notifMsg = `Report ${report.reportNumber} has been marked Closed.`;
    } else {
      return res.status(400).json({ success: false, message: 'Invalid review action.' });
    }

    report.status = nextStatus;
    if (remarks !== undefined) report.officerRemarks = remarks;
    report.reviewedBy = req.user._id;
    report.reviewedAt = new Date();
    report.statusHistory.push({
      status: nextStatus,
      changedBy: req.user._id,
      role: req.user.role,
      remark:
        action === 'reject'
          ? rejectionReason
          : action === 'request_info'
          ? additionalInfoRequest
          : action === 'escalate'
          ? report.escalationReason
          : remarks || `Marked as ${nextStatus}`,
    });

    await report.save();

    await createNotification({
      recipient: report.citizen,
      title: notifTitle,
      message: notifMsg,
      type: notifType,
      relatedEntity: 'report',
      relatedId: report._id,
      link: `/citizen/reports/${report._id}`,
    });

    await logAudit({
      req,
      action: `REPORT_${action.toUpperCase()}`,
      entityType: 'ViolationReport',
      entityId: report._id,
      entityRef: report.reportNumber,
      details: `Transitioned report from ${previousStatus} to ${nextStatus}.`,
      previousState: { status: previousStatus },
      newState: { status: nextStatus },
    });

    const updated = await ViolationReport.findById(report._id)
      .populate('citizen', 'name email phone')
      .populate('violationCategory', 'name code severity')
      .populate('region', 'name code state district')
      .populate('assignedOfficer', 'name badgeNumber email')
      .populate('reviewedBy', 'name badgeNumber role')
      .populate('statusHistory.changedBy', 'name role badgeNumber');

    res.json({
      success: true,
      message: `Report status updated to ${nextStatus}.`,
      report: updated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
