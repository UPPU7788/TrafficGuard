const crypto = require('crypto');
const fs = require('fs');
const ViolationReport = require('../models/ViolationReport');
const {
  analyzeNumberPlateNode,
  detectTrafficCuesNode,
  generateChatReplyNode,
  analyzeViolationRecordsNode,
} = require('../services/aiEngineService');

exports.getAiHealth = async (req, res) => {
  return res.json({
    success: true,
    aiServiceConnected: true,
    status: 'connected',
    service: 'TrafficGuard Node.js Intelligence Engine',
    engine: 'nodejs-express-native',
    llmProvider: process.env.OPENAI_API_KEY && (process.env.LLM_PROVIDER || '').toLowerCase() === 'openai'
      ? 'node-openai'
      : 'node-builtin',
  });
};

exports.checkDuplicateEvidence = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload an evidence file to check.' });
    }

    const buf = await fs.promises.readFile(req.file.path);
    const fileHash = crypto.createHash('sha256').update(buf).digest('hex');

    const matches = await ViolationReport.find({
      $or: [
        { 'evidenceFiles.fileHash': fileHash },
        {
          'evidenceFiles.originalName': req.file.originalname,
          'evidenceFiles.size': req.file.size,
        },
      ],
    })
      .select('reportNumber vehicleNumber status createdAt')
      .limit(5);

    return res.json({
      success: true,
      fileHash,
      isDuplicate: matches.length > 0,
      matchCount: matches.length,
      matches,
      message:
        matches.length > 0
          ? `Matching evidence found in ${matches.length} existing report(s): ${matches.map((m) => m.reportNumber).join(', ')}.`
          : 'No duplicate evidence hash detected in existing reports.',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  } finally {
    if (req.file?.path) fs.unlink(req.file.path, () => {});
  }
};

exports.analyzePlate = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload an image for ANPR analysis.' });
    }

    const result = await analyzeNumberPlateNode({
      filePath: req.file.path,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      hintPlate: req.body.hintPlate,
    });
    return res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  } finally {
    if (req.file?.path) fs.unlink(req.file.path, () => {});
  }
};

exports.detectViolationCues = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload an evidence file.' });
    }

    const result = await detectTrafficCuesNode({
      filePath: req.file.path,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      reportedCategory: req.body.reportedCategory,
    });
    return res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  } finally {
    if (req.file?.path) fs.unlink(req.file.path, () => {});
  }
};

exports.chatAssistant = async (req, res) => {
  try {
    const { message, history = [] } = req.body;
    const userRole = req.user?.role || 'guest';

    const result = await generateChatReplyNode({ message, history, userRole });
    return res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAiAnalytics = async (req, res) => {
  try {
    const reports = await ViolationReport.find()
      .populate('violationCategory', 'name')
      .populate('region', 'name')
      .select('violationCategory region location status violationDate latitude longitude');

    const records = reports.map((r) => ({
      category: r.violationCategory?.name || 'Other',
      region: r.region?.name || 'Unassigned',
      location: r.location || 'Unknown',
      status: r.status,
      violationDate: r.violationDate,
      latitude: r.latitude,
      longitude: r.longitude,
    }));

    return res.json(analyzeViolationRecordsNode(records));
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
