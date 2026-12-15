const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validate');

const router = express.Router();

router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Full name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('phone').trim().notEmpty().withMessage('Mobile number is required'),
  ],
  validateRequest,
  authController.register
);

router.post(
  '/login',
  [
    body().custom((val) => {
      const id = val.identifier ?? val.email;
      if (typeof id !== 'string' || !id.trim()) {
        throw new Error('Email or mobile number must be a non-empty string');
      }
      return true;
    }),
    body('password').isString().notEmpty().withMessage('Password is required'),
  ],
  validateRequest,
  authController.login
);

router.post(
  '/request-otp',
  [body('phone').trim().notEmpty().withMessage('Mobile number is required')],
  validateRequest,
  authController.requestOtp
);

router.post(
  '/verify-otp',
  [
    body('phone').trim().notEmpty().withMessage('Mobile number is required'),
    body('otp').trim().notEmpty().withMessage('OTP code is required'),
  ],
  validateRequest,
  authController.verifyOtpLogin
);

router.post('/forgot-password', [body('email').isEmail()], validateRequest, authController.forgotPassword);
router.post(
  '/reset-password',
  [
    body('email').isEmail(),
    body('resetCode').notEmpty().withMessage('Reset code is required'),
    body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
  ],
  validateRequest,
  authController.resetPassword
);

router.get('/verify-invite', authController.verifyStaffInvite);
router.post(
  '/setup-password',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('token').notEmpty().withMessage('Setup token is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  validateRequest,
  authController.setupStaffPassword
);

router.get('/me', protect, authController.getMe);
router.put('/profile', protect, authController.updateProfile);
router.put('/change-password', protect, authController.changePassword);

module.exports = router;
