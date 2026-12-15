const express = require('express');
const paymentController = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Razorpay server-to-server webhook (verified via x-razorpay-signature)
router.post('/webhook', paymentController.handleRazorpayWebhook);

router.use(protect);

router.get('/', authorize('citizen', 'finance', 'admin', 'supervisor'), paymentController.getPayments);
router.get('/gateway-status', authorize('citizen', 'finance', 'admin', 'supervisor'), paymentController.getGatewayStatus);
router.get('/export/csv', authorize('finance', 'admin', 'supervisor'), paymentController.exportPaymentsCsv);
router.get('/:id/receipt-pdf', authorize('citizen', 'finance', 'admin', 'supervisor'), paymentController.downloadReceiptPdf);
router.get('/:id', authorize('citizen', 'finance', 'admin', 'supervisor'), paymentController.getPaymentById);

router.post('/create-order', authorize('citizen'), paymentController.createPaymentOrder);
router.post('/verify', authorize('citizen'), paymentController.verifyRazorpayPayment);
router.put('/:id/verify', authorize('finance', 'admin'), paymentController.verifyPayment);

module.exports = router;
