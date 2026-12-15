const express = require('express');
const refundController = require('../controllers/refundController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', authorize('citizen', 'supervisor', 'finance', 'admin'), refundController.getRefunds);
router.post('/', authorize('citizen', 'supervisor', 'finance', 'admin'), refundController.createRefundRequest);
router.put('/:id/supervisor-review', authorize('supervisor', 'admin'), refundController.supervisorReviewRefund);
router.put('/:id/process', authorize('finance', 'admin'), refundController.processRefund);

module.exports = router;
