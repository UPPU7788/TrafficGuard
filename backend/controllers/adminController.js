const User = require('../models/User');
const Region = require('../models/Region');
const Vehicle = require('../models/Vehicle');
const ViolationCategory = require('../models/ViolationCategory');
const FineSchedule = require('../models/FineSchedule');
const ViolationReport = require('../models/ViolationReport');
const Challan = require('../models/Challan');
const Payment = require('../models/Payment');
const Dispute = require('../models/Dispute');
const Refund = require('../models/Refund');
const SystemSetting = require('../models/SystemSetting');
const AuditLog = require('../models/AuditLog');
const Notification = require('../models/Notification');
const { logAudit } = require('../services/auditService');
const { sendEmailNotification, isSmtpConfigured } = require('../services/emailService');
const crypto = require('crypto');
const dayjs = require('dayjs');

const STAFF_ROLES = ['officer', 'supervisor', 'finance', 'admin'];
const ALLOWED_USER_ROLES = ['citizen', 'officer', 'supervisor', 'finance', 'admin'];
const STAFF_PREFIX_MAP = {
  officer: 'TG-OFF',
  supervisor: 'TG-SUP',
  finance: 'TG-FIN',
  admin: 'TG-ADM',
};

const handleWriteError = (res, error, duplicateMessage = 'Duplicate record already exists.') => {
  if (error?.code === 11000) {
    return res.status(400).json({ success: false, message: duplicateMessage });
  }
  if (error?.name === 'ValidationError') {
    const firstMsg = Object.values(error.errors || {})[0]?.message || error.message;
    return res.status(400).json({ success: false, message: firstMsg });
  }
  return res.status(500).json({ success: false, message: error.message });
};

const generateUniqueStaffId = async (role) => {
  const prefix = STAFF_PREFIX_MAP[role] || 'TG-STF';
  const existing = await User.find({
    $or: [
      { staffId: new RegExp(`^${prefix}-\\d+$`, 'i') },
      { badgeNumber: new RegExp(`^${prefix}-\\d+$`, 'i') },
    ],
  }).select('staffId badgeNumber');

  const usedNumbers = new Set();
  existing.forEach((u) => {
    [u.staffId, u.badgeNumber].forEach((val) => {
      if (!val) return;
      const match = val.toUpperCase().match(new RegExp(`^${prefix}-(\\d+)$`));
      if (match) usedNumbers.add(Number(match[1]));
    });
  });

  let seq = 1;
  while (usedNumbers.has(seq)) {
    seq += 1;
  }
  return `${prefix}-${String(seq).padStart(3, '0')}`;
};

const issueStaffInvite = async (user, req) => {
  const rawToken = crypto.randomBytes(24).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

  user.inviteToken = hashedToken;
  user.inviteTokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await user.save();

  const envUrl = (process.env.FRONTEND_URL || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .pop();
  const origin =
    req?.get('origin') ||
    envUrl ||
    (req?.get('host') ? `${req.protocol}://${req.get('host')}` : `http://localhost:${process.env.PORT || 5000}`);
  const cleanOrigin = origin.replace(/\/$/, '');
  const setupUrl = `${cleanOrigin}/setup-password?token=${rawToken}&email=${encodeURIComponent(user.email)}`;

  const portalLabel =
    user.role === 'officer' ? 'Traffic Officer Login (/officer/login)' : 'Administration Portal Login (/admin/login)';

  const emailResult = await sendEmailNotification({
    to: user.email,
    subject: `TrafficGuard Staff Account Invitation (${user.staffId})`,
    text: `Hello ${user.name}, an Administrator has created your TrafficGuard ${user.role} account (Staff ID: ${user.staffId}, Department: ${user.department || 'General'}, Designation: ${user.designation || user.role}). Set your password within 24 hours using this link: ${setupUrl}. After setting your password, sign in at ${portalLabel}.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden">
      <div style="background:#14213D;color:#fff;padding:18px 24px">
        <h2 style="margin:0;font-size:18px">TrafficGuard Official Staff Onboarding</h2>
      </div>
      <div style="padding:24px;color:#1e293b;line-height:1.6">
        <p>Hello <strong>${user.name}</strong>,</p>
        <p>Your TrafficGuard staff account has been provisioned by an Administrator.</p>
        <table style="width:100%;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;margin:16px 0;font-size:13px">
          <tr><td><strong>Staff ID:</strong></td><td>${user.staffId}</td></tr>
          <tr><td><strong>Role:</strong></td><td>${user.role.toUpperCase()}</td></tr>
          <tr><td><strong>Department:</strong></td><td>${user.department || '—'}</td></tr>
          <tr><td><strong>Designation:</strong></td><td>${user.designation || '—'}</td></tr>
        </table>
        <p>Click the button below to securely set your account password (link expires in 24 hours):</p>
        <p style="margin:20px 0"><a href="${setupUrl}" style="background:#2563EB;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">Set Account Password</a></p>
        <p style="font-size:12px;color:#64748b">Once configured, sign in via ${portalLabel}.</p>
      </div>
    </div>`,
  });

  return {
    sent: Boolean(emailResult?.sent),
    mode: emailResult?.mode || 'local-json',
    messageId: emailResult?.messageId || null,
    ...(!isSmtpConfigured() && process.env.NODE_ENV !== 'production' ? { setupUrlPreview: setupUrl } : {}),
  };
};

// === STAFF & OFFICER ACCOUNT MANAGEMENT ===
exports.getNextStaffId = async (req, res) => {
  try {
    const role = STAFF_ROLES.includes(req.query.role) ? req.query.role : 'officer';
    const staffId = await generateUniqueStaffId(role);
    res.json({ success: true, staffId, role });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getStaffAccounts = async (req, res) => {
  try {
    const baseFilter = { role: { $in: STAFF_ROLES } };
    const filter = { ...baseFilter };

    if (req.query.role && STAFF_ROLES.includes(req.query.role)) {
      filter.role = req.query.role;
    }
    if (req.query.department) {
      filter.department = new RegExp(req.query.department.trim(), 'i');
    }
    if (req.query.region) {
      filter.region = req.query.region;
    }
    if (req.query.status === 'active') filter.isActive = true;
    else if (req.query.status === 'inactive') filter.isActive = false;

    if (req.query.search && req.query.search.trim()) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [
        { name: regex },
        { email: regex },
        { phone: regex },
        { staffId: regex },
        { badgeNumber: regex },
        { department: regex },
        { designation: regex },
      ];
    }

    const [staff, allStaff] = await Promise.all([
      User.find(filter).populate('region', 'name code district state').sort({ createdAt: -1 }),
      User.find(baseFilter).select('role isActive passwordSet'),
    ]);

    const summary = {
      total: allStaff.length,
      active: allStaff.filter((s) => s.isActive).length,
      inactive: allStaff.filter((s) => !s.isActive).length,
      pendingInvite: allStaff.filter((s) => s.passwordSet === false).length,
      officer: allStaff.filter((s) => s.role === 'officer').length,
      supervisor: allStaff.filter((s) => s.role === 'supervisor').length,
      finance: allStaff.filter((s) => s.role === 'finance').length,
      admin: allStaff.filter((s) => s.role === 'admin').length,
    };

    res.json({ success: true, staff, summary });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createStaffAccount = async (req, res) => {
  try {
    const { name, email, phone, staffId, department, designation, role, region, city, state } = req.body;

    if (!STAFF_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid staff role. Must be Traffic Officer, Supervisor, Finance Staff, or Administrator.',
      });
    }

    const normalizedEmail = (email || '').toLowerCase().trim();
    const normalizedPhone = (phone || '').trim();
    const finalStaffId = staffId && staffId.trim()
      ? staffId.trim().toUpperCase()
      : await generateUniqueStaffId(role);

    const dupEmail = await User.findOne({ email: normalizedEmail });
    if (dupEmail) {
      return res.status(400).json({
        success: false,
        message: 'An account with this Email Address already exists.',
      });
    }

    const dupPhone = await User.findOne({ phone: normalizedPhone });
    if (dupPhone) {
      return res.status(400).json({
        success: false,
        message: 'An account with this Mobile Number already exists.',
      });
    }

    const dupStaffId = await User.findOne({
      $or: [{ staffId: finalStaffId }, { badgeNumber: finalStaffId }],
    });
    if (dupStaffId) {
      return res.status(400).json({
        success: false,
        message: `Staff ID ${finalStaffId} is already assigned to another staff member.`,
      });
    }

    // Generate cryptographically random password hash (never plain-text default) until user sets own password via SMTP link
    const unguessableSecret = crypto.randomBytes(24).toString('hex');

    const staff = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: unguessableSecret,
      phone: normalizedPhone,
      role,
      staffId: finalStaffId,
      badgeNumber: finalStaffId,
      department: (department || '').trim(),
      designation: (designation || '').trim(),
      region: region || null,
      city: city || '',
      state: state || '',
      isActive: true,
      passwordSet: false,
    });

    const invitation = await issueStaffInvite(staff, req);

    await logAudit({
      req,
      actor: req.user,
      action: 'STAFF_ACCOUNT_CREATED',
      entityType: 'User',
      entityId: staff._id,
      entityRef: staff.staffId,
      details: `Created ${staff.role} account (${staff.staffId}) for ${staff.email}. Invitation sent (${invitation.mode}).`,
    });

    const populated = await User.findById(staff._id).populate('region', 'name code district state');
    res.status(201).json({
      success: true,
      message: `Staff account ${staff.staffId} created and invitation link dispatched.`,
      staff: populated,
      invitation,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Duplicate Email, Mobile Number, or Staff ID detected.',
      });
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateStaffAccount = async (req, res) => {
  try {
    const { name, email, phone, staffId, department, designation, role, region, isActive } = req.body;
    const staff = await User.findById(req.params.id);

    if (!staff || !STAFF_ROLES.includes(staff.role)) {
      return res.status(404).json({ success: false, message: 'Staff account not found.' });
    }

    if (req.params.id === req.user._id.toString() && isActive === false) {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate your own active Administrator account.',
      });
    }

    if (email !== undefined) {
      const normalizedEmail = email.toLowerCase().trim();
      const dupEmail = await User.findOne({ email: normalizedEmail, _id: { $ne: staff._id } });
      if (dupEmail) {
        return res.status(400).json({ success: false, message: 'Email Address is already in use.' });
      }
      staff.email = normalizedEmail;
    }

    if (phone !== undefined) {
      const normalizedPhone = phone.trim();
      const dupPhone = await User.findOne({ phone: normalizedPhone, _id: { $ne: staff._id } });
      if (dupPhone) {
        return res.status(400).json({ success: false, message: 'Mobile Number is already in use.' });
      }
      staff.phone = normalizedPhone;
    }

    if (staffId !== undefined && staffId.trim()) {
      const normalizedId = staffId.trim().toUpperCase();
      const dupId = await User.findOne({
        _id: { $ne: staff._id },
        $or: [{ staffId: normalizedId }, { badgeNumber: normalizedId }],
      });
      if (dupId) {
        return res.status(400).json({ success: false, message: `Staff ID ${normalizedId} is already in use.` });
      }
      staff.staffId = normalizedId;
      staff.badgeNumber = normalizedId;
    }

    if (role !== undefined) {
      if (!STAFF_ROLES.includes(role)) {
        return res.status(400).json({ success: false, message: 'Invalid staff role.' });
      }
      staff.role = role;
    }

    if (name !== undefined) staff.name = name.trim();
    if (department !== undefined) staff.department = department.trim();
    if (designation !== undefined) staff.designation = designation.trim();
    if (region !== undefined) staff.region = region || null;
    if (isActive !== undefined) staff.isActive = Boolean(isActive);

    await staff.save();

    await logAudit({
      req,
      actor: req.user,
      action: 'STAFF_ACCOUNT_UPDATED',
      entityType: 'User',
      entityId: staff._id,
      entityRef: staff.staffId || staff.email,
      details: `Updated staff account (${staff.role}, active: ${staff.isActive}).`,
    });

    const populated = await User.findById(staff._id).populate('region', 'name code district state');
    res.json({
      success: true,
      message: 'Staff account updated successfully.',
      staff: populated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.toggleStaffStatus = async (req, res) => {
  try {
    const staff = await User.findById(req.params.id);
    if (!staff || !STAFF_ROLES.includes(staff.role)) {
      return res.status(404).json({ success: false, message: 'Staff account not found.' });
    }

    const nextActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : !staff.isActive;
    if (req.params.id === req.user._id.toString() && !nextActive) {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate your own Administrator account.',
      });
    }

    staff.isActive = nextActive;
    await staff.save();

    await logAudit({
      req,
      actor: req.user,
      action: nextActive ? 'STAFF_ACTIVATED' : 'STAFF_DEACTIVATED',
      entityType: 'User',
      entityId: staff._id,
      entityRef: staff.staffId || staff.email,
      details: `Staff account ${nextActive ? 'activated' : 'deactivated'} by administrator.`,
    });

    const populated = await User.findById(staff._id).populate('region', 'name code district state');
    res.json({
      success: true,
      message: `Staff account ${nextActive ? 'activated' : 'deactivated'}.`,
      staff: populated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.resendStaffInvite = async (req, res) => {
  try {
    const staff = await User.findById(req.params.id);
    if (!staff || !STAFF_ROLES.includes(staff.role)) {
      return res.status(404).json({ success: false, message: 'Staff account not found.' });
    }

    const invitation = await issueStaffInvite(staff, req);

    await logAudit({
      req,
      actor: req.user,
      action: 'STAFF_INVITE_RESENT',
      entityType: 'User',
      entityId: staff._id,
      entityRef: staff.staffId || staff.email,
      details: `Resent onboarding invitation link to ${staff.email}.`,
    });

    res.json({
      success: true,
      message: `Invitation link resent to ${staff.email}.`,
      invitation,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// === USERS MANAGEMENT ===
exports.getUsers = async (req, res) => {
  try {
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    if (req.query.region) filter.region = req.query.region;
    if (req.query.search) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { phone: regex }, { badgeNumber: regex }];
    }

    const users = await User.find(filter)
      .populate('region', 'name code district state')
      .sort({ createdAt: -1 });

    res.json({ success: true, users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createUser = async (req, res) => {
  try {
    const { name, email, password, phone, role, region, badgeNumber, city, state, address } = req.body;
    const normalizedEmail = String(email || '').toLowerCase().trim();
    const normalizedPhone = String(phone || '').trim();
    const targetRole = role || 'citizen';

    if (!name || !normalizedEmail || !normalizedPhone) {
      return res.status(400).json({ success: false, message: 'Name, email, and phone are required.' });
    }
    if (!ALLOWED_USER_ROLES.includes(targetRole)) {
      return res.status(400).json({ success: false, message: 'Invalid user role specified.' });
    }

    const existing = await User.findOne({
      $or: [{ email: normalizedEmail }, { phone: normalizedPhone }],
    });
    if (existing) {
      const msg =
        existing.email === normalizedEmail
          ? 'Email already exists.'
          : 'Mobile number is already registered to another user.';
      return res.status(400).json({ success: false, message: msg });
    }

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: password || 'Password@123',
      phone: normalizedPhone,
      role: targetRole,
      region: region || null,
      badgeNumber: badgeNumber || '',
      city: city || '',
      state: state || '',
      address: address || '',
    });

    const populated = await User.findById(user._id).populate('region', 'name code district state');
    res.status(201).json({
      success: true,
      message: `${user.role} account created successfully.`,
      user: populated,
    });
  } catch (error) {
    return handleWriteError(res, error, 'User with this email or mobile number already exists.');
  }
};

exports.updateUser = async (req, res) => {
  try {
    const { name, phone, role, region, badgeNumber, isActive, city, state, address } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (role !== undefined && !ALLOWED_USER_ROLES.includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid user role specified.' });
    }

    if (phone !== undefined) {
      const normalizedPhone = String(phone).trim();
      const dupPhone = await User.findOne({ phone: normalizedPhone, _id: { $ne: user._id } });
      if (dupPhone) {
        return res.status(400).json({
          success: false,
          message: 'Mobile number is already registered to another user.',
        });
      }
      user.phone = normalizedPhone;
    }

    if (name !== undefined) user.name = String(name).trim();
    if (role !== undefined) user.role = role;
    if (region !== undefined) user.region = region || null;
    if (badgeNumber !== undefined) user.badgeNumber = badgeNumber;
    if (isActive !== undefined) user.isActive = isActive;
    if (city !== undefined) user.city = city;
    if (state !== undefined) user.state = state;
    if (address !== undefined) user.address = address;

    await user.save();
    const populated = await User.findById(user._id).populate('region', 'name code district state');
    res.json({ success: true, message: 'User updated successfully.', user: populated });
  } catch (error) {
    return handleWriteError(res, error, 'Duplicate email, phone, or badge number.');
  }
};

exports.deleteUser = async (req, res) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'Cannot delete your own admin account.' });
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'User deleted successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// === REGIONS MANAGEMENT ===
exports.getRegions = async (req, res) => {
  try {
    const regions = await Region.find().sort({ name: 1 });
    res.json({ success: true, regions });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createRegion = async (req, res) => {
  try {
    const region = await Region.create(req.body);
    res.status(201).json({ success: true, message: 'Region created.', region });
  } catch (error) {
    return handleWriteError(res, error, 'Region name or code already exists.');
  }
};

exports.updateRegion = async (req, res) => {
  try {
    const region = await Region.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!region) return res.status(404).json({ success: false, message: 'Region not found.' });
    res.json({ success: true, message: 'Region updated.', region });
  } catch (error) {
    return handleWriteError(res, error, 'Region name or code already exists.');
  }
};

exports.deleteRegion = async (req, res) => {
  try {
    await Region.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Region deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// === VIOLATION CATEGORIES ===
exports.getCategories = async (req, res) => {
  try {
    const categories = await ViolationCategory.find().sort({ name: 1 });
    res.json({ success: true, categories });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createCategory = async (req, res) => {
  try {
    const category = await ViolationCategory.create(req.body);
    res.status(201).json({ success: true, message: 'Violation category created.', category });
  } catch (error) {
    return handleWriteError(res, error, 'Violation category name or code already exists.');
  }
};

exports.updateCategory = async (req, res) => {
  try {
    const category = await ViolationCategory.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!category) return res.status(404).json({ success: false, message: 'Category not found.' });
    res.json({ success: true, message: 'Violation category updated.', category });
  } catch (error) {
    return handleWriteError(res, error, 'Violation category name or code already exists.');
  }
};

exports.deleteCategory = async (req, res) => {
  try {
    await ViolationCategory.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Violation category deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// === FINE SCHEDULES ===
exports.getFineSchedules = async (req, res) => {
  try {
    const schedules = await FineSchedule.find()
      .populate('violationCategory', 'name code severity isActive')
      .sort({ baseFineAmount: 1 });
    res.json({ success: true, schedules });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.upsertFineSchedule = async (req, res) => {
  try {
    const {
      violationCategory,
      baseFineAmount,
      lateFeePerDay,
      maxLateFee,
      dueDays,
      description,
      scheduleType,
      reason,
      isActive,
    } = req.body;

    const existing = await FineSchedule.findOne({ violationCategory });
    let schedule;
    if (existing) {
      const historyEntry = {
        previousAmount: existing.baseFineAmount,
        newAmount: Number(baseFineAmount),
        previousLateFeePerDay: existing.lateFeePerDay,
        newLateFeePerDay: Number(lateFeePerDay ?? existing.lateFeePerDay),
        changedBy: req.user._id,
        reason: reason || 'Administrator updated fine schedule',
        changedAt: new Date(),
      };
      existing.baseFineAmount = baseFineAmount;
      if (lateFeePerDay !== undefined) existing.lateFeePerDay = lateFeePerDay;
      if (maxLateFee !== undefined) existing.maxLateFee = maxLateFee;
      if (dueDays !== undefined) existing.dueDays = dueDays;
      if (description !== undefined) existing.description = description;
      if (scheduleType !== undefined) existing.scheduleType = scheduleType;
      if (isActive !== undefined) existing.isActive = isActive;
      existing.updatedBy = req.user._id;
      existing.changeHistory.push(historyEntry);
      await existing.save();
      schedule = await FineSchedule.findById(existing._id)
        .populate('violationCategory', 'name code severity')
        .populate('changeHistory.changedBy', 'name role');
    } else {
      const created = await FineSchedule.create({
        violationCategory,
        baseFineAmount,
        lateFeePerDay,
        maxLateFee,
        dueDays,
        description,
        scheduleType: scheduleType || 'Sample / Demonstration',
        updatedBy: req.user._id,
        isActive,
        changeHistory: [
          {
            previousAmount: 0,
            newAmount: Number(baseFineAmount),
            previousLateFeePerDay: 0,
            newLateFeePerDay: Number(lateFeePerDay ?? 50),
            changedBy: req.user._id,
            reason: reason || 'Initial fine schedule created',
          },
        ],
      });
      schedule = await FineSchedule.findById(created._id)
        .populate('violationCategory', 'name code severity')
        .populate('changeHistory.changedBy', 'name role');
    }

    await logAudit({
      req,
      action: 'FINE_SCHEDULE_SAVED',
      entityType: 'FineSchedule',
      entityId: schedule._id,
      entityRef: schedule.violationCategory?.name || String(violationCategory),
      details: `Set base fine to ₹${schedule.baseFineAmount} (${schedule.scheduleType}).`,
    });

    res.json({ success: true, message: 'Fine schedule saved.', schedule });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateFineSchedule = async (req, res) => {
  try {
    const existing = await FineSchedule.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Fine schedule not found.' });

    const historyEntry = {
      previousAmount: existing.baseFineAmount,
      newAmount: Number(req.body.baseFineAmount ?? existing.baseFineAmount),
      previousLateFeePerDay: existing.lateFeePerDay,
      newLateFeePerDay: Number(req.body.lateFeePerDay ?? existing.lateFeePerDay),
      changedBy: req.user._id,
      reason: req.body.reason || 'Schedule modified by administrator',
      changedAt: new Date(),
    };

    Object.assign(existing, req.body);
    existing.updatedBy = req.user._id;
    existing.changeHistory.push(historyEntry);
    await existing.save();

    const schedule = await FineSchedule.findById(existing._id)
      .populate('violationCategory', 'name code severity')
      .populate('changeHistory.changedBy', 'name role');

    await logAudit({
      req,
      action: 'FINE_SCHEDULE_UPDATED',
      entityType: 'FineSchedule',
      entityId: schedule._id,
      entityRef: schedule.violationCategory?.name || req.params.id,
      details: `Updated base fine ₹${historyEntry.previousAmount} -> ₹${historyEntry.newAmount}.`,
    });

    res.json({ success: true, message: 'Fine schedule updated.', schedule });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// === AUDIT LOGS ===
exports.getAuditLogs = async (req, res) => {
  try {
    const { page = 1, limit = 30, entityType, actorRole, search, startDate, endDate } = req.query;
    const filter = {};
    if (entityType) filter.entityType = entityType;
    if (actorRole) filter.actorRole = actorRole;
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { action: regex },
        { actorName: regex },
        { entityRef: regex },
        { details: regex },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('actor', 'name email role badgeNumber')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      AuditLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      logs,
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

// === OFFICER ASSIGNMENT ===
exports.assignReportOfficer = async (req, res) => {
  try {
    const { reportId, officerId } = req.body;
    const [existingReport, officer] = await Promise.all([
      ViolationReport.findById(reportId),
      User.findById(officerId),
    ]);

    if (!existingReport) {
      return res.status(404).json({ success: false, message: 'Violation report not found.' });
    }
    if (!officer) {
      return res.status(404).json({ success: false, message: 'Officer account not found.' });
    }
    if (officer.role !== 'officer' || officer.isActive === false) {
      return res.status(400).json({
        success: false,
        message: 'Selected user must be an active Traffic Officer.',
      });
    }

    const report = await ViolationReport.findByIdAndUpdate(
      reportId,
      {
        assignedOfficer: officer._id,
        $push: {
          statusHistory: {
            status: 'Assigned',
            changedBy: req.user._id,
            role: req.user.role,
            remark: `Report assigned to officer ${officer.name} (${officer.staffId || officer.badgeNumber || 'N/A'}).`,
          },
        },
      },
      { new: true }
    )
      .populate('assignedOfficer', 'name badgeNumber staffId email')
      .populate('region', 'name district');

    await Notification.create({
      user: officer._id,
      title: 'Violation Report Assigned',
      message: `Report ${report.reportNumber} (${report.vehicleNumber}) has been assigned to you for review.`,
      type: 'report',
      link: '/officer/reports',
    });

    await logAudit({
      req,
      action: 'REPORT_OFFICER_ASSIGNED',
      entityType: 'ViolationReport',
      entityId: report._id,
      entityRef: report.reportNumber,
      details: `Assigned to ${officer.name} (${officer.email}).`,
    });

    res.json({ success: true, message: 'Officer assigned to report.', report });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// === SYSTEM SETTINGS ===
exports.getSystemSettings = async (req, res) => {
  try {
    let settings = await SystemSetting.findOne({ key: 'default' });
    if (!settings) {
      settings = await SystemSetting.create({ key: 'default' });
    }
    res.json({ success: true, settings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateSystemSettings = async (req, res) => {
  try {
    const updates = {};
    const {
      platformName,
      supportEmail,
      supportPhone,
      defaultDueDays,
      defaultLateFeePerDay,
      maxEvidenceFileSizeMB,
      autoAssignOfficerByRegion,
      maintenanceBanner,
    } = req.body || {};

    if (platformName !== undefined) updates.platformName = String(platformName).trim();
    if (supportEmail !== undefined) updates.supportEmail = String(supportEmail).trim();
    if (supportPhone !== undefined) updates.supportPhone = String(supportPhone).trim();
    if (maintenanceBanner !== undefined) updates.maintenanceBanner = String(maintenanceBanner).trim();
    if (autoAssignOfficerByRegion !== undefined) {
      updates.autoAssignOfficerByRegion = Boolean(autoAssignOfficerByRegion);
    }

    if (defaultDueDays !== undefined) {
      const val = Number(defaultDueDays);
      if (!Number.isFinite(val) || val < 1 || val > 180) {
        return res.status(400).json({ success: false, message: 'defaultDueDays must be between 1 and 180.' });
      }
      updates.defaultDueDays = Math.round(val);
    }
    if (defaultLateFeePerDay !== undefined) {
      const val = Number(defaultLateFeePerDay);
      if (!Number.isFinite(val) || val < 0 || val > 10000) {
        return res.status(400).json({ success: false, message: 'defaultLateFeePerDay must be between 0 and 10000.' });
      }
      updates.defaultLateFeePerDay = val;
    }
    if (maxEvidenceFileSizeMB !== undefined) {
      const val = Number(maxEvidenceFileSizeMB);
      if (!Number.isFinite(val) || val < 1 || val > 100) {
        return res.status(400).json({ success: false, message: 'maxEvidenceFileSizeMB must be between 1 and 100.' });
      }
      updates.maxEvidenceFileSizeMB = Math.round(val);
    }

    updates.updatedBy = req.user._id;

    const settings = await SystemSetting.findOneAndUpdate(
      { key: 'default' },
      { $set: updates },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    await logAudit({
      req,
      action: 'SYSTEM_SETTINGS_UPDATED',
      entityType: 'SystemSetting',
      entityId: settings._id,
      entityRef: 'default',
      details: `Updated fields: ${Object.keys(updates).filter((k) => k !== 'updatedBy').join(', ') || 'none'}.`,
    });

    res.json({ success: true, message: 'System settings saved.', settings });
  } catch (error) {
    return handleWriteError(res, error, 'Unable to update system settings.');
  }
};

// === OFFICER MONITORING & ANALYTICS ===
exports.getOfficerPerformance = async (req, res) => {
  try {
    const officers = await User.find({ role: 'officer' }).populate('region', 'name code district');
    const reports = await ViolationReport.find().select('assignedOfficer reviewedBy status');
    const challans = await Challan.find().select('issuedBy fineAmount paymentStatus');

    const performance = officers.map((off) => {
      const idStr = off._id.toString();
      const assigned = reports.filter((r) => r.assignedOfficer?.toString() === idStr);
      const reviewed = reports.filter((r) => r.reviewedBy?.toString() === idStr);
      const issued = challans.filter((c) => c.issuedBy?.toString() === idStr);

      return {
        _id: off._id,
        name: off.name,
        badgeNumber: off.badgeNumber,
        email: off.email,
        region: off.region,
        isActive: off.isActive,
        assignedCount: assigned.length,
        pendingCount: assigned.filter((r) => ['Submitted', 'Under Review', 'Additional Information Required'].includes(r.status)).length,
        approvedCount: reviewed.filter((r) => ['Approved', 'Fine Generated'].includes(r.status)).length,
        rejectedCount: reviewed.filter((r) => r.status === 'Rejected').length,
        challansIssued: issued.length,
        totalFineIssued: issued.reduce((sum, c) => sum + c.fineAmount, 0),
      };
    });

    res.json({ success: true, performance });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getDashboardAnalytics = async (req, res) => {
  try {
    const [
      totalCitizens,
      totalOfficers,
      totalSupervisors,
      totalFinance,
      totalVehicles,
      reports,
      challans,
      payments,
      disputes,
      refunds,
      categories,
      regions,
    ] = await Promise.all([
      User.countDocuments({ role: 'citizen' }),
      User.countDocuments({ role: 'officer' }),
      User.countDocuments({ role: 'supervisor' }),
      User.countDocuments({ role: 'finance' }),
      Vehicle.countDocuments(),
      ViolationReport.find().populate('violationCategory', 'name').populate('region', 'name'),
      Challan.find(),
      Payment.find(),
      Dispute.find(),
      Refund.find(),
      ViolationCategory.find(),
      Region.find(),
    ]);

    const pendingReports = reports.filter((r) =>
      ['Submitted', 'Under Review', 'Additional Information Required'].includes(r.status)
    ).length;
    const approvedReports = reports.filter((r) =>
      ['Approved', 'Fine Generated'].includes(r.status)
    ).length;
    const rejectedReports = reports.filter((r) => r.status === 'Rejected').length;

    const paidChallans = challans.filter((c) => c.paymentStatus === 'Paid').length;
    const unpaidChallans = challans.filter((c) => c.paymentStatus === 'Unpaid').length;

    const successfulPayments = payments.filter((p) => ['Success', 'Paid'].includes(p.status));
    const totalCollections = successfulPayments.reduce((sum, p) => sum + p.totalAmount, 0);
    const lateFeeCollections = successfulPayments.reduce((sum, p) => sum + (p.lateFee || 0), 0);

    // Category distribution
    const categoryMap = {};
    categories.forEach((c) => {
      categoryMap[c.name] = 0;
    });
    reports.forEach((r) => {
      const name = r.violationCategory?.name || 'Other violations';
      categoryMap[name] = (categoryMap[name] || 0) + 1;
    });
    const categoryDistribution = Object.entries(categoryMap).map(([name, count]) => ({
      name,
      count,
    }));

    // Region distribution
    const regionMap = {};
    regions.forEach((reg) => {
      regionMap[reg.name] = 0;
    });
    reports.forEach((r) => {
      const name = r.region?.name || 'Unassigned';
      regionMap[name] = (regionMap[name] || 0) + 1;
    });
    const regionalStats = Object.entries(regionMap).map(([name, count]) => ({
      name,
      count,
    }));

    // Report status distribution
    const statusCounts = {};
    reports.forEach((r) => {
      statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
    });
    const reportStatusDistribution = Object.entries(statusCounts).map(([name, value]) => ({
      name,
      value,
    }));

    // Monthly trends (last 6 months)
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const m = dayjs().subtract(i, 'month');
      const key = m.format('YYYY-MM');
      const label = m.format('MMM YYYY');
      const monthReports = reports.filter((r) => dayjs(r.createdAt).format('YYYY-MM') === key).length;
      const monthRevenue = successfulPayments
        .filter((p) => dayjs(p.paidAt).format('YYYY-MM') === key)
        .reduce((sum, p) => sum + p.totalAmount, 0);
      months.push({ month: label, reports: monthReports, revenue: monthRevenue });
    }

    res.json({
      success: true,
      summary: {
        totalCitizens,
        totalOfficers,
        totalSupervisors,
        totalFinance,
        totalVehicles,
        totalReports: reports.length,
        pendingReports,
        approvedReports,
        rejectedReports,
        totalChallans: challans.length,
        paidChallans,
        unpaidChallans,
        totalCollections,
        lateFeeCollections,
        totalDisputes: disputes.length,
        pendingDisputes: disputes.filter((d) => ['Submitted', 'Under Review'].includes(d.status)).length,
        totalRefunds: refunds.length,
        pendingRefunds: refunds.filter((r) => ['Requested', 'Approved'].includes(r.status)).length,
      },
      charts: {
        monthlyTrends: months,
        categoryDistribution,
        regionalStats,
        reportStatusDistribution,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
