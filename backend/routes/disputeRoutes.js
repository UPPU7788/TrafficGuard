const express = require('express');
const disputeController = require('../controllers/disputeController');
const { protect, authorize } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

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
  disputeController.createDispute
);

router.post(
  '/:id/additional-info',
  authorize('citizen'),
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
  disputeController.reviewDispute
);

module.exports = router;
