const dayjs = require('dayjs');
const Challan = require('../models/Challan');
const ViolationReport = require('../models/ViolationReport');
const FineSchedule = require('../models/FineSchedule');
const Payment = require('../models/Payment');
const Dispute = require('../models/Dispute');
const { generateReferenceCode, calculateChallanLateFee } = require('../utils/helpers');
const { createNotification } = require('../services/notificationService');
const { streamChallanPdf } = require('../services/pdfService');
const { logAudit } = require('../services/auditService');

const hasOfficerRegionAccess = (user, record) => {
  if (!user || user.role !== 'officer') return true;
  if (!record) return false;
  const userRegionId = user.region?._id?.toString() || user.region?.toString();
  const recordRegionId = record.region?._id?.toString() || record.region?.toString();
  const ownerOfficerId =
    record.assignedOfficer?._id?.toString() ||
    record.assignedOfficer?.toString() ||
    record.issuedBy?._id?.toString() ||
    record.issuedBy?.toString();
  if (ownerOfficerId && ownerOfficerId === user._id.toString()) return true;
  return Boolean(userRegionId && recordRegionId && userRegionId === recordRegionId);
};

exports.createChallan = async (req, res) => {
  try {
    const { reportId, description, dueDaysOverride } = req.body;

    const report = await ViolationReport.findById(reportId).populate('violationCategory');
    if (!report) {
      return res.status(404).json({ success: false, message: 'Violation report not found.' });
    }

    if (!hasOfficerRegionAccess(req.user, report)) {
      return res.status(403).json({
        success: false,
        message: 'Officers can only generate challans for reports assigned to their region.',
      });
    }

    if (!['Approved', 'Validated'].includes(report.status)) {
      return res.status(400).json({
        success: false,
        message: `Fine cannot be generated. Report must be 'Approved' or 'Validated' first (current status: ${report.status}).`,
      });
    }

    const existingChallan = await Challan.findOne({ report: report._id });
    if (existingChallan) {
      return res.status(400).json({
        success: false,
        message: `Challan ${existingChallan.challanNumber} already exists for this report.`,
      });
    }

    const schedule = await FineSchedule.findOne({
      violationCategory: report.violationCategory._id,
      isActive: true,
    });

    if (!schedule) {
      return res.status(400).json({
        success: false,
        message: 'No active Fine Schedule configured for this violation category. Contact Admin.',
      });
    }

    const issueDate = new Date();
    const dueDays = Number(dueDaysOverride) || schedule.dueDays || 15;
    const dueDate = dayjs(issueDate).add(dueDays, 'day').toDate();

    const challan = await Challan.create({
      challanNumber: generateReferenceCode('CHL'),
      report: report._id,
      citizen: report.citizen,
      vehicleNumber: report.vehicleNumber,
      vehicleType: report.vehicleType,
      violationCategory: report.violationCategory._id,
      violationDate: report.violationDate,
      location: report.location,
      region: report.region,
      issuedBy: req.user._id,
      fineSchedule: schedule._id,
      fineAmount: schedule.baseFineAmount,
      lateFee: 0,
      lateFeePerDay: schedule.lateFeePerDay,
      maxLateFee: schedule.maxLateFee,
      totalPayable: schedule.baseFineAmount,
      description:
        description ||
        `E-Challan issued for ${report.violationCategory.name} at ${report.location}.`,
      issueDate,
      dueDate,
      paymentStatus: 'Unpaid',
      statusHistory: [
        {
          status: 'Unpaid',
          changedBy: req.user._id,
          remark: `Challan generated from schedule (Base fine: ₹${schedule.baseFineAmount})`,
        },
      ],
    });

    report.status = 'Fine Generated';
    report.statusHistory.push({
      status: 'Fine Generated',
      changedBy: req.user._id,
      role: req.user.role,
      remark: `Challan ${challan.challanNumber} generated for ₹${schedule.baseFineAmount}.`,
    });
    await report.save();

    await createNotification({
      recipient: report.citizen,
      title: 'E-Challan Issued',
      message: `Challan ${challan.challanNumber} (₹${challan.fineAmount}) has been generated for vehicle ${challan.vehicleNumber}. Due by ${dayjs(dueDate).format('DD MMM YYYY')}.`,
      type: 'warning',
      relatedEntity: 'challan',
      relatedId: challan._id,
      link: `/citizen/challans/${challan._id}`,
    });

    await logAudit({
      req,
      action: 'CHALLAN_GENERATED',
      entityType: 'Challan',
      entityId: challan._id,
      entityRef: challan.challanNumber,
      details: `Issued e-challan of ₹${challan.fineAmount} for vehicle ${challan.vehicleNumber}.`,
      newState: { challanNumber: challan.challanNumber, fineAmount: challan.fineAmount },
    });

    const populated = await Challan.findById(challan._id)
      .populate('citizen', 'name email phone')
      .populate('violationCategory', 'name code severity')
      .populate('region', 'name code district state')
      .populate('issuedBy', 'name badgeNumber');

    res.status(201).json({
      success: true,
      message: 'Challan generated successfully.',
      challan: populated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const buildChallanFilter = (req) => {
  const filter = {};
  const { paymentStatus, search, region, category, startDate, endDate } = req.query;

  if (req.user.role === 'citizen') {
    filter.citizen = req.user._id;
  } else if (req.user.role === 'officer') {
    const or = [{ issuedBy: req.user._id }];
    if (req.user.region) or.push({ region: req.user.region._id || req.user.region });
    filter.$or = or;
  }

  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (category) filter.violationCategory = category;
  if (region && ['admin', 'supervisor', 'finance'].includes(req.user.role)) filter.region = region;

  if (startDate || endDate) {
    filter.issueDate = {};
    if (startDate) filter.issueDate.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.issueDate.$lte = end;
    }
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    const searchCond = [{ challanNumber: regex }, { vehicleNumber: regex }, { location: regex }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
      delete filter.$or;
    } else {
      filter.$or = searchCond;
    }
  }

  return filter;
};

exports.getChallans = async (req, res) => {
  try {
    const filter = buildChallanFilter(req);
    const { page = 1, limit = 50, sort = '-createdAt' } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const [challans, total] = await Promise.all([
      Challan.find(filter)
        .populate('citizen', 'name email phone')
        .populate('violationCategory', 'name code severity')
        .populate('region', 'name code district state')
        .populate('issuedBy', 'name badgeNumber')
        .populate('report', 'reportNumber')
        .sort(sort)
        .skip(skip)
        .limit(Number(limit)),
      Challan.countDocuments(filter),
    ]);

    const enriched = challans.map((c) => {
      const obj = c.toObject();
      const feeInfo = calculateChallanLateFee(obj);
      return {
        ...obj,
        lateFee: feeInfo.lateFee,
        totalPayable: feeInfo.totalPayable,
        daysOverdue: feeInfo.daysOverdue,
      };
    });

    res.json({
      success: true,
      challans: enriched,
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

exports.exportChallansCsv = async (req, res) => {
  try {
    const filter = buildChallanFilter(req);
    const challans = await Challan.find(filter)
      .populate('citizen', 'name email')
      .populate('violationCategory', 'name')
      .populate('region', 'name district')
      .populate('issuedBy', 'name badgeNumber')
      .sort({ createdAt: -1 })
      .limit(2000);

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Challan Number',
      'Vehicle Number',
      'Category',
      'Fine Amount',
      'Late Fee',
      'Total Payable',
      'Payment Status',
      'Issue Date',
      'Due Date',
      'Region',
      'Citizen',
    ];
    const rows = challans.map((c) => {
      const feeInfo = calculateChallanLateFee(c);
      return [
        c.challanNumber,
        c.vehicleNumber,
        c.violationCategory?.name || '',
        c.fineAmount,
        feeInfo.lateFee,
        feeInfo.totalPayable,
        c.paymentStatus,
        dayjs(c.issueDate).format('YYYY-MM-DD'),
        dayjs(c.dueDate).format('YYYY-MM-DD'),
        c.region?.name || '',
        c.citizen?.name || '',
      ]
        .map(escapeCsv)
        .join(',');
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="trafficguard-challans.csv"');
    res.send([headers.join(','), ...rows].join('\n'));
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getChallanById = async (req, res) => {
  try {
    const challan = await Challan.findById(req.params.id)
      .populate('citizen', 'name email phone address city state')
      .populate('violationCategory', 'name code severity description')
      .populate('region', 'name code district state')
      .populate('issuedBy', 'name badgeNumber role')
      .populate('report', 'reportNumber violationTime evidenceFiles location latitude longitude');

    if (!challan) {
      return res.status(404).json({ success: false, message: 'Challan not found.' });
    }

    if (
      req.user.role === 'citizen' &&
      challan.citizen._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (!hasOfficerRegionAccess(req.user, challan)) {
      return res.status(403).json({
        success: false,
        message: 'Officers can only view challans within their assigned region.',
      });
    }

    const [payments, disputes] = await Promise.all([
      Payment.find({ challan: challan._id }).sort({ createdAt: -1 }),
      Dispute.find({ challan: challan._id }).sort({ createdAt: -1 }),
    ]);

    const obj = challan.toObject();
    const feeInfo = calculateChallanLateFee(obj);

    res.json({
      success: true,
      challan: {
        ...obj,
        lateFee: feeInfo.lateFee,
        totalPayable: feeInfo.totalPayable,
        daysOverdue: feeInfo.daysOverdue,
      },
      payments,
      disputes,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.downloadChallanPdf = async (req, res) => {
  try {
    const challan = await Challan.findById(req.params.id)
      .populate('citizen', 'name email phone')
      .populate('violationCategory', 'name code')
      .populate('region', 'name district state')
      .populate('issuedBy', 'name badgeNumber')
      .populate('report', 'reportNumber');

    if (!challan) {
      return res.status(404).json({ success: false, message: 'Challan not found.' });
    }

    if (
      req.user.role === 'citizen' &&
      challan.citizen._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (!hasOfficerRegionAccess(req.user, challan)) {
      return res.status(403).json({
        success: false,
        message: 'Officers can only download challans within their assigned region.',
      });
    }

    const obj = challan.toObject();
    const feeInfo = calculateChallanLateFee(obj);
    streamChallanPdf(res, {
      ...obj,
      lateFee: feeInfo.lateFee,
      totalPayable: feeInfo.totalPayable,
      daysOverdue: feeInfo.daysOverdue,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
