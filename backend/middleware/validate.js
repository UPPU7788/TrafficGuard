const fs = require('fs');
const mongoose = require('mongoose');
const { validationResult, param } = require('express-validator');

const cleanupUploadedFiles = (req) => {
  const files = [];
  if (req.file) files.push(req.file);
  if (Array.isArray(req.files)) {
    files.push(...req.files);
  } else if (req.files && typeof req.files === 'object') {
    Object.values(req.files).forEach((list) => {
      if (Array.isArray(list)) files.push(...list);
    });
  }

  files.forEach((file) => {
    if (file && file.path && fs.existsSync(file.path)) {
      fs.unlink(file.path, () => {});
    }
  });
};

const isStrictMongoId = (value) =>
  typeof value === 'string' && /^[a-fA-F0-9]{24}$/.test(value) && mongoose.Types.ObjectId.isValid(value);

const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    cleanupUploadedFiles(req);
    return res.status(400).json({
      success: false,
      message: errors.array()[0].msg,
      errors: errors.array(),
    });
  }
  next();
};

const validateObjectIdParam = (paramName = 'id', label = 'record ID') => [
  param(paramName)
    .custom((value) => isStrictMongoId(value))
    .withMessage(`Invalid ${label} format.`),
  validateRequest,
];

module.exports = { validateRequest, validateObjectIdParam, isStrictMongoId };
