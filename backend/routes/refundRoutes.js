const express = require('express');
const { body } = require('express-validator');
const refundController = require('../controllers/refundController');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest, validateObjectIdParam } = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', authorize('citizen', 'supervisor', 'finance', 'admin'), refundController.getRefunds);
router.post(
  '/',
  authorize('citizen', 'supervisor', 'finance', 'admin'),
  [
    body('paymentId').isMongoId().withMessage('Valid paymentId is required.'),
    body('disputeId').optional({ checkFalsy: true }).isMongoId().withMessage('Invalid disputeId format.'),
  ],
  validateRequest,
  refundController.createRefundRequest
);
router.put(
  '/:id/supervisor-review',
  authorize('supervisor', 'admin'),
  validateObjectIdParam('id', 'refund ID'),
  refundController.supervisorReviewRefund
);
router.put(
  '/:id/process',
  authorize('finance', 'admin'),
  validateObjectIdParam('id', 'refund ID'),
  refundController.processRefund
);

module.exports = router;
