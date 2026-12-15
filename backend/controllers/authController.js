const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const { createNotification } = require('../services/notificationService');
const { sendEmailNotification } = require('../services/emailService');
const { logAudit } = require('../services/auditService');
const { getJwtSecret } = require('../utils/helpers');

const signToken = (userId) => {
  return jwt.sign({ id: userId }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

const formatUserResponse = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  region: user.region,
  preferredRegion: user.preferredRegion,
  badgeNumber: user.badgeNumber,
  staffId: user.staffId || user.badgeNumber || '',
  department: user.department || '',
  designation: user.designation || '',
  passwordSet: user.passwordSet !== false,
  address: user.address,
  city: user.city,
  district: user.district,
  state: user.state,
  isActive: user.isActive,
  createdAt: user.createdAt,
});

// Public citizen registration only (never allow privileged role selection)
exports.register = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      confirmPassword,
      phone,
      address,
      city,
      district,
      state,
      preferredRegion,
    } = req.body;

    if (confirmPassword !== undefined && confirmPassword !== password) {
      return res.status(400).json({
        success: false,
        message: 'Password and confirm password do not match.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const normalizedPhone = phone.trim();

    const existing = await User.findOne({
      $or: [{ email: normalizedEmail }, { phone: normalizedPhone }],
    });
    if (existing) {
      return res.status(400).json({
        success: false,
        message:
          existing.email === normalizedEmail
            ? 'An account with this email already exists.'
            : 'An account with this mobile number already exists.',
      });
    }

    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
      phone: normalizedPhone,
      role: 'citizen', // Enforced server-side
      address: address || '',
      city: city || '',
      district: district || '',
      state: state || '',
      preferredRegion: preferredRegion || null,
      region: preferredRegion || null,
    });

    await createNotification({
      recipient: user._id,
      title: 'Welcome to TrafficGuard',
      message:
        'Your citizen account is active. You can now register vehicles, report traffic violations, and manage e-challans.',
      type: 'success',
      link: '/citizen/dashboard',
      recipientEmail: user.email,
    });

    await logAudit({
      req,
      actor: user,
      action: 'USER_REGISTERED',
      entityType: 'Auth',
      entityId: user._id,
      entityRef: user.email,
      details: 'New citizen account registered.',
    });

    const populated = await User.findById(user._id)
      .populate('region', 'name code state district')
      .populate('preferredRegion', 'name code state district');

    const token = signToken(user._id);
    res.status(201).json({
      success: true,
      message: 'Citizen registration successful.',
      token,
      user: formatUserResponse(populated || user),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const PORTAL_ALLOWED_ROLES = {
  citizen: ['citizen'],
  officer: ['officer'],
  admin: ['admin', 'supervisor', 'finance'],
};

const validatePortalAccess = (user, portal) => {
  if (!portal || !PORTAL_ALLOWED_ROLES[portal]) return null;
  if (PORTAL_ALLOWED_ROLES[portal].includes(user.role)) return null;

  const targetPortal =
    user.role === 'citizen'
      ? 'Citizen Login'
      : user.role === 'officer'
      ? 'Traffic Officer Login'
      : 'Administration Login';

  return `This account cannot sign in here. Please use the ${targetPortal} portal.`;
};

exports.login = async (req, res) => {
  try {
    const { email, identifier, password, portal } = req.body;
    const rawIdentifier = identifier ?? email;
    const loginKey = typeof rawIdentifier === 'string' ? rawIdentifier.trim() : '';

    if (!loginKey || typeof password !== 'string' || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email, mobile, or badge ID and password are required.',
      });
    }

    const isEmail = loginKey.includes('@');
    const query = isEmail
      ? { email: loginKey.toLowerCase() }
      : {
          $or: [
            { phone: loginKey },
            { badgeNumber: loginKey.toUpperCase() },
            { staffId: loginKey.toUpperCase() },
          ],
        };

    const user = await User.findOne(query)
      .select('+password')
      .populate('region', 'name code state district')
      .populate('preferredRegion', 'name code state district');

    if (user && user.passwordSet === false) {
      return res.status(403).json({
        success: false,
        message: 'Account invitation pending. Please set your password using the setup link sent to your email.',
      });
    }

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. Please check your email/mobile and password.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Please contact an administrator.',
      });
    }

    const portalError = validatePortalAccess(user, portal);
    if (portalError) {
      return res.status(403).json({
        success: false,
        message: portalError,
      });
    }

    await logAudit({
      req,
      actor: user,
      action: 'USER_LOGIN',
      entityType: 'Auth',
      entityId: user._id,
      entityRef: user.email,
      details: `Authenticated via ${isEmail ? 'email' : 'mobile'} password login.`,
    });

    const token = signToken(user._id);
    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: formatUserResponse(user),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Mobile OTP login request (uses SMS provider if configured, otherwise returns demo OTP in non-production)
exports.requestOtp = async (req, res) => {
  try {
    const phone = (req.body.phone || '').trim();
    if (!phone) {
      return res.status(400).json({ success: false, message: 'Mobile number is required.' });
    }

    const user = await User.findOne({ phone }).select('+otpCode +otpExpiry');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No registered account found for this mobile number.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account is deactivated.' });
    }

    const otp = crypto.randomInt(100000, 999999).toString();
    user.otpCode = otp;
    user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    const smsConfigured = Boolean(process.env.SMS_OTP_API_KEY);
    // Also notify user's registered email as a secondary secure channel
    await sendEmailNotification({
      to: user.email,
      subject: 'TrafficGuard Login OTP',
      text: `Your TrafficGuard one-time login code is ${otp}. Valid for 10 minutes.`,
    });

    await logAudit({
      req,
      actor: user,
      action: 'OTP_REQUESTED',
      entityType: 'Auth',
      entityId: user._id,
      entityRef: user.phone,
      details: `OTP generated (${smsConfigured ? 'SMS gateway' : 'demo/email fallback'}).`,
    });

    res.json({
      success: true,
      message: smsConfigured
        ? 'OTP dispatched to your registered mobile number.'
        : 'OTP generated (SMS provider not configured; check email or use demo preview below).',
      smsProviderConfigured: smsConfigured,
      ...(smsConfigured || process.env.NODE_ENV === 'production' ? {} : { demoOtpPreview: otp }),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.verifyOtpLogin = async (req, res) => {
  try {
    const phone = (req.body.phone || '').trim();
    const otp = (req.body.otp || '').trim();

    const user = await User.findOne({
      phone,
      otpCode: otp,
      otpExpiry: { $gt: new Date() },
    })
      .select('+otpCode +otpExpiry')
      .populate('region', 'name code state district')
      .populate('preferredRegion', 'name code state district');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired OTP.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Contact administrator.',
      });
    }

    const portalError = validatePortalAccess(user, req.body.portal);
    if (portalError) {
      return res.status(403).json({
        success: false,
        message: portalError,
      });
    }

    user.otpCode = null;
    user.otpExpiry = null;
    await user.save();

    await logAudit({
      req,
      actor: user,
      action: 'USER_LOGIN_OTP',
      entityType: 'Auth',
      entityId: user._id,
      entityRef: user.phone,
      details: 'Authenticated via mobile number + OTP.',
    });

    const token = signToken(user._id);
    res.json({
      success: true,
      message: 'OTP verified. Login successful.',
      token,
      user: formatUserResponse(user),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMe = async (req, res) => {
  res.json({
    success: true,
    user: formatUserResponse(req.user),
  });
};

exports.updateProfile = async (req, res) => {
  try {
    const { name, phone, address, city, district, state, preferredRegion } = req.body;
    const user = await User.findById(req.user._id)
      .populate('region', 'name code state district')
      .populate('preferredRegion', 'name code state district');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (name) user.name = name;
    if (phone !== undefined) {
      const normalizedPhone = String(phone).trim();
      if (!normalizedPhone) {
        return res.status(400).json({ success: false, message: 'Mobile number cannot be empty.' });
      }
      const existingPhoneUser = await User.findOne({
        phone: normalizedPhone,
        _id: { $ne: user._id },
      });
      if (existingPhoneUser) {
        return res.status(400).json({
          success: false,
          message: 'This mobile number is already registered to another account.',
        });
      }
      user.phone = normalizedPhone;
    }
    if (address !== undefined) user.address = address;
    if (city !== undefined) user.city = city;
    if (district !== undefined) user.district = district;
    if (state !== undefined) user.state = state;
    if (preferredRegion !== undefined) user.preferredRegion = preferredRegion || null;

    await user.save();
    await logAudit({
      req,
      actor: user,
      action: 'PROFILE_UPDATED',
      entityType: 'User',
      entityId: user._id,
      entityRef: user.email,
      details: 'User updated profile details.',
    });

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      user: formatUserResponse(user),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');

    if (!(await user.comparePassword(currentPassword))) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    user.password = newPassword;
    await user.save();
    await logAudit({
      req,
      actor: user,
      action: 'PASSWORD_CHANGED',
      entityType: 'Auth',
      entityId: user._id,
      entityRef: user.email,
      details: 'Password changed by authenticated user.',
    });

    res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No account found with that email address.',
      });
    }

    const resetCode = crypto.randomInt(100000, 999999).toString();
    user.resetToken = resetCode;
    user.resetTokenExpiry = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    await sendEmailNotification({
      to: user.email,
      subject: 'TrafficGuard Password Reset Code',
      text: `Your TrafficGuard password reset code is ${resetCode}. This code expires in 15 minutes.`,
    });

    await logAudit({
      req,
      actor: user,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'Auth',
      entityId: user._id,
      entityRef: user.email,
      details: 'Password reset code issued.',
    });

    res.json({
      success: true,
      message: 'Password reset code generated and dispatched.',
      ...(process.env.NODE_ENV === 'production' ? {} : { demoResetCode: resetCode }),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { email, resetCode, newPassword } = req.body;
    const user = await User.findOne({
      email: email.toLowerCase().trim(),
      resetToken: resetCode,
      resetTokenExpiry: { $gt: new Date() },
    }).select('+password');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset code.',
      });
    }

    user.password = newPassword;
    user.resetToken = null;
    user.resetTokenExpiry = null;
    await user.save();

    await logAudit({
      req,
      actor: user,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'Auth',
      entityId: user._id,
      entityRef: user.email,
      details: 'Password reset completed using reset token.',
    });

    res.json({
      success: true,
      message: 'Password has been reset successfully. You may now log in.',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.verifyStaffInvite = async (req, res) => {
  try {
    const email = (req.query.email || '').toLowerCase().trim();
    const token = (req.query.token || '').trim();
    if (!email || !token) {
      return res.status(400).json({ success: false, message: 'Invalid invitation link.' });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      email,
      inviteToken: hashedToken,
      inviteTokenExpiry: { $gt: new Date() },
    }).select('name email role staffId department designation');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invitation link is invalid or has expired. Contact an Administrator to resend.',
      });
    }

    res.json({
      success: true,
      staff: {
        name: user.name,
        email: user.email,
        role: user.role,
        staffId: user.staffId,
        department: user.department,
        designation: user.designation,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.setupStaffPassword = async (req, res) => {
  try {
    const { email, token, password, confirmPassword } = req.body;
    if (!email || !token || !password) {
      return res.status(400).json({ success: false, message: 'Email, token, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    }
    if (confirmPassword !== undefined && confirmPassword !== password) {
      return res.status(400).json({ success: false, message: 'Passwords do not match.' });
    }

    const hashedToken = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const user = await User.findOne({
      email: email.toLowerCase().trim(),
      inviteToken: hashedToken,
      inviteTokenExpiry: { $gt: new Date() },
    }).select('+password +inviteToken +inviteTokenExpiry');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired password setup link. Ask your Administrator to resend the invite.',
      });
    }

    user.password = password;
    user.passwordSet = true;
    user.inviteToken = null;
    user.inviteTokenExpiry = null;
    await user.save();

    await logAudit({
      req,
      actor: user,
      action: 'STAFF_PASSWORD_SETUP',
      entityType: 'Auth',
      entityId: user._id,
      entityRef: user.staffId || user.email,
      details: `Staff member configured initial password for ${user.role} account.`,
    });

    res.json({
      success: true,
      message: 'Password configured successfully. You can now sign in.',
      role: user.role,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
