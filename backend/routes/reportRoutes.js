const express = require('express');
const reportController = require('../controllers/reportController');
const { protect, authorize } = require('../middleware/auth');
const { upload, uploadEvidenceMedia } = require('../middleware/upload');
const { validateObjectIdParam } = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', reportController.getReports);
router.get(
  '/export/csv',
  authorize('officer', 'supervisor', 'admin'),
  reportController.exportReportsCsv
);
router.get('/:id', validateObjectIdParam('id', 'report ID'), reportController.getReportById);

// Only registered citizens can submit violation reports (photo/video evidence compulsory)
router.post(
  '/',
  authorize('citizen'),
  (req, res, next) => {
    req.uploadSubDir = 'evidence';
    next();
  },
  uploadEvidenceMedia.array('evidence', 5),
  reportController.createReport
);

router.post(
  '/:id/additional-info',
  authorize('citizen'),
  validateObjectIdParam('id', 'report ID'),
  (req, res, next) => {
    req.uploadSubDir = 'evidence';
    next();
  },
  upload.array('evidence', 5),
  reportController.provideAdditionalInfo
);

// Only authorized staff can review/validate/reject reports
router.put(
  '/:id/review',
  authorize('officer', 'supervisor', 'admin'),
  validateObjectIdParam('id', 'report ID'),
  reportController.reviewReport
);

module.exports = router;
