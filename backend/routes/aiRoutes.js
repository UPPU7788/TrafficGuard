const express = require('express');
const jwt = require('jsonwebtoken');
const aiController = require('../controllers/aiController');
const { protect, authorize } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { getJwtSecret } = require('../utils/helpers');

const router = express.Router();

const optionalAuth = (req, res, next) => {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    try {
      const decoded = jwt.verify(auth.split(' ')[1], getJwtSecret());
      req.user = { id: decoded.id, role: 'citizen' };
    } catch {
      req.user = { role: 'guest' };
    }
  }
  next();
};

const tmpAiUpload = (req, res, next) => {
  req.uploadSubDir = 'tmp-ai';
  next();
};

router.get('/health', aiController.getAiHealth);

router.post('/anpr', protect, tmpAiUpload, upload.single('file'), aiController.analyzePlate);
router.post(
  '/number-plate-recognition',
  protect,
  tmpAiUpload,
  upload.single('file'),
  aiController.analyzePlate
);

router.post(
  '/detect-violation',
  protect,
  authorize('citizen', 'officer', 'supervisor', 'admin'),
  tmpAiUpload,
  upload.single('file'),
  aiController.detectViolationCues
);
router.post(
  '/analyze-evidence',
  protect,
  authorize('citizen', 'officer', 'supervisor', 'admin'),
  tmpAiUpload,
  upload.single('file'),
  aiController.detectViolationCues
);

router.post(
  '/duplicate-evidence-check',
  protect,
  authorize('citizen', 'officer', 'supervisor', 'admin'),
  tmpAiUpload,
  upload.single('file'),
  aiController.checkDuplicateEvidence
);

router.post('/chat', optionalAuth, aiController.chatAssistant);

router.get(
  '/analytics',
  protect,
  authorize('officer', 'supervisor', 'finance', 'admin'),
  aiController.getAiAnalytics
);

module.exports = router;
