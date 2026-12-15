const express = require('express');
const { body } = require('express-validator');
const paymentController = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest, validateObjectIdParam } = require('../middleware/validate');

const router = express.Router();

// Razorpay server-to-server webhook (verified via x-razorpay-signature)
router.post('/webhook', paymentController.handleRazorpayWebhook);

router.use(protect);

router.get('/', authorize('citizen', 'finance', 'admin', 'supervisor'), paymentController.getPayments);
router.get('/gateway-status', authorize('citizen', 'finance', 'admin', 'supervisor'), paymentController.getGatewayStatus);
router.get('/export/csv', authorize('finance', 'admin', 'supervisor'), paymentController.exportPaymentsCsv);
router.get(
  '/:id/receipt-pdf',
  authorize('citizen', 'finance', 'admin', 'supervisor'),
  validateObjectIdParam('id', 'payment ID'),
  paymentController.downloadReceiptPdf
);
router.get(
  '/:id',
  authorize('citizen', 'finance', 'admin', 'supervisor'),
  validateObjectIdParam('id', 'payment ID'),
  paymentController.getPaymentById
);

router.post(
  '/create-order',
  authorize('citizen'),
  [body('challanId').isMongoId().withMessage('Valid challanId is required.')],
  validateRequest,
  paymentController.createPaymentOrder
);
router.post(
  '/verify',
  authorize('citizen'),
  [body('paymentRecordId').optional({ checkFalsy: true }).isMongoId().withMessage('Invalid paymentRecordId format.')],
  validateRequest,
  paymentController.verifyRazorpayPayment
);
router.put(
  '/:id/verify',
  authorize('finance', 'admin'),
  validateObjectIdParam('id', 'payment ID'),
  paymentController.verifyPayment
);

module.exports = router;
