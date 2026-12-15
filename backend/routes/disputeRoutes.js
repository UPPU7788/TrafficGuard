const express = require('express');
const { body } = require('express-validator');
const disputeController = require('../controllers/disputeController');
const { protect, authorize } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { validateRequest, validateObjectIdParam } = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', authorize('citizen', 'supervisor', 'admin'), disputeController.getDisputes);

router.post(
  '/',
  authorize('citizen'),
  (req, res, next) => {
    req.uploadSubDir = 'disputes';
    next();
  },
  upload.array('supportingFiles', 5),
  [body('challanId').isMongoId().withMessage('Valid challanId is required.')],
  validateRequest,
  disputeController.createDispute
);

router.post(
  '/:id/additional-info',
  authorize('citizen'),
  validateObjectIdParam('id', 'dispute ID'),
  (req, res, next) => {
    req.uploadSubDir = 'disputes';
    next();
  },
  upload.array('supportingFiles', 5),
  disputeController.provideDisputeAdditionalInfo
);

router.put(
  '/:id/review',
  authorize('supervisor', 'admin'),
  validateObjectIdParam('id', 'dispute ID'),
  disputeController.reviewDispute
);

module.exports = router;
