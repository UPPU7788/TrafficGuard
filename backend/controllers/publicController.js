const ViolationReport = require('../models/ViolationReport');
const Challan = require('../models/Challan');
const Vehicle = require('../models/Vehicle');
const Region = require('../models/Region');
const ViolationCategory = require('../models/ViolationCategory');
const FineSchedule = require('../models/FineSchedule');
const { calculateChallanLateFee } = require('../utils/helpers');

exports.getLandingData = async (req, res) => {
  try {
    const [totalReports, totalChallans, paidChallans, totalVehicles, regions, categories, schedules] =
      await Promise.all([
        ViolationReport.countDocuments(),
        Challan.countDocuments(),
        Challan.countDocuments({ paymentStatus: 'Paid' }),
        Vehicle.countDocuments(),
        Region.find({ isActive: true }).select('name code state district'),
        ViolationCategory.find({ isActive: true }).sort({ name: 1 }),
        FineSchedule.find({ isActive: true }).populate('violationCategory', 'name code severity'),
      ]);

    res.json({
      success: true,
      stats: {
        totalReports,
        totalChallans,
        paidChallans,
        totalVehicles,
        activeRegions: regions.length,
      },
      regions,
      categories,
      schedules,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.lookupChallan = async (req, res) => {
  try {
    const { query } = req.query;
    if (!query || !query.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a Challan Number or Vehicle Registration Number.',
      });
    }

    const q = query.trim().toUpperCase();
    const challans = await Challan.find({
      $or: [{ challanNumber: q }, { vehicleNumber: q }],
    })
      .populate('violationCategory', 'name code severity')
      .populate('region', 'name district state')
      .sort({ createdAt: -1 })
      .limit(10);

    const results = challans.map((c) => {
      const feeInfo = calculateChallanLateFee(c);
      return {
        _id: c._id,
        challanNumber: c.challanNumber,
        vehicleNumber: c.vehicleNumber,
        vehicleType: c.vehicleType,
        violationCategory: c.violationCategory,
        violationDate: c.violationDate,
        location: c.location,
        region: c.region,
        fineAmount: c.fineAmount,
        lateFee: feeInfo.lateFee,
        totalPayable: feeInfo.totalPayable,
        issueDate: c.issueDate,
        dueDate: c.dueDate,
        paymentStatus: c.paymentStatus,
      };
    });

    res.json({
      success: true,
      count: results.length,
      challans: results,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
