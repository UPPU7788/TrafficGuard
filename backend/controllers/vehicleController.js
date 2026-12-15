const Vehicle = require('../models/Vehicle');
const { logAudit } = require('../services/auditService');

const VEHICLE_REG_REGEX = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{1,4}$/;

exports.getVehicles = async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === 'citizen') {
      filter.owner = req.user._id;
    } else if (req.query.owner) {
      filter.owner = req.query.owner;
    }

    if (req.query.search) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [
        { registrationNumber: regex },
        { brand: regex },
        { model: regex },
        { ownerName: regex },
      ];
    }

    const vehicles = await Vehicle.find(filter)
      .populate('owner', 'name email phone')
      .sort({ createdAt: -1 });

    res.json({ success: true, vehicles });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createVehicle = async (req, res) => {
  try {
    const {
      registrationNumber,
      vehicleType,
      brand,
      model,
      color,
      ownerName,
      registrationDetails,
      registrationState,
      registrationDate,
    } = req.body;

    const normalizedReg = registrationNumber.trim().toUpperCase().replace(/[\s-]+/g, '');
    if (!VEHICLE_REG_REGEX.test(normalizedReg)) {
      return res.status(400).json({
        success: false,
        message:
          'Invalid vehicle registration format. Expected format like AP16AB1234 or KA01TG9032.',
      });
    }

    const ownerId = req.user.role === 'admin' && req.body.owner ? req.body.owner : req.user._id;

    // Prevent duplicate vehicle registrations within the same citizen account
    const existing = await Vehicle.findOne({
      owner: ownerId,
      registrationNumber: normalizedReg,
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Vehicle ${normalizedReg} is already registered under your account.`,
      });
    }

    const vehicle = await Vehicle.create({
      owner: ownerId,
      registrationNumber: normalizedReg,
      vehicleType,
      brand,
      model,
      color: color || '',
      ownerName: ownerName || req.user.name || '',
      registrationDetails: registrationDetails || '',
      registrationState,
      registrationDate,
    });

    await logAudit({
      req,
      action: 'VEHICLE_REGISTERED',
      entityType: 'Vehicle',
      entityId: vehicle._id,
      entityRef: vehicle.registrationNumber,
      details: `Registered ${vehicle.vehicleType} (${vehicle.brand} ${vehicle.model}).`,
    });

    res.status(201).json({
      success: true,
      message: 'Vehicle registered successfully.',
      vehicle,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'This vehicle registration number already exists in your account.',
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateVehicle = async (req, res) => {
  try {
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) {
      return res.status(404).json({ success: false, message: 'Vehicle not found.' });
    }

    if (req.user.role === 'citizen' && vehicle.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const allowedFields = [
      'registrationNumber',
      'vehicleType',
      'brand',
      'model',
      'color',
      'ownerName',
      'registrationDetails',
      'registrationState',
      'registrationDate',
      'isActive',
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        if (field === 'registrationNumber') {
          const normalized = req.body[field].trim().toUpperCase().replace(/[\s-]+/g, '');
          if (!VEHICLE_REG_REGEX.test(normalized)) {
            return res.status(400).json({
              success: false,
              message: 'Invalid vehicle registration number format.',
            });
          }
          vehicle.registrationNumber = normalized;
        } else {
          vehicle[field] = req.body[field];
        }
      }
    }

    await vehicle.save();
    await logAudit({
      req,
      action: 'VEHICLE_UPDATED',
      entityType: 'Vehicle',
      entityId: vehicle._id,
      entityRef: vehicle.registrationNumber,
      details: 'Updated vehicle details.',
    });

    res.json({
      success: true,
      message: 'Vehicle updated successfully.',
      vehicle,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Duplicate vehicle registration number.',
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteVehicle = async (req, res) => {
  try {
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) {
      return res.status(404).json({ success: false, message: 'Vehicle not found.' });
    }

    if (req.user.role === 'citizen' && vehicle.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    await vehicle.deleteOne();
    await logAudit({
      req,
      action: 'VEHICLE_DELETED',
      entityType: 'Vehicle',
      entityId: vehicle._id,
      entityRef: vehicle.registrationNumber,
      details: 'Removed vehicle registration.',
    });

    res.json({ success: true, message: 'Vehicle removed successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
