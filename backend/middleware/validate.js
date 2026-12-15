const { validationResult, param } = require('express-validator');

const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: errors.array()[0].msg,
      errors: errors.array(),
    });
  }
  next();
};

const validateObjectIdParam = (paramName = 'id', label = 'record ID') => [
  param(paramName).isMongoId().withMessage(`Invalid ${label} format.`),
  validateRequest,
];

module.exports = { validateRequest, validateObjectIdParam };
