const crypto = require('crypto');
const dayjs = require('dayjs');

let ephemeralDevJwtSecret = null;

const getJwtSecret = () => {
  const configured = (process.env.JWT_SECRET || process.env.JWT_ACCESS_SECRET || '').trim();
  if (configured) return configured;

  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be configured in production.');
  }

  if (!ephemeralDevJwtSecret) {
    ephemeralDevJwtSecret = crypto.randomBytes(32).toString('hex');
    console.warn(
      '[Security] JWT_SECRET not set; using an ephemeral session secret for this non-production process.'
    );
  }
  return ephemeralDevJwtSecret;
};

const generateReferenceCode = (prefix) => {
  const year = new Date().getFullYear();
  const random = Math.floor(100000 + Math.random() * 900000);
  return `${prefix}-${year}-${random}`;
};

const calculateChallanLateFee = (challan) => {
  if (!challan) return { lateFee: 0, totalPayable: 0, daysOverdue: 0 };

  if (challan.paymentStatus === 'Paid' || challan.paymentStatus === 'Refunded' || challan.paymentStatus === 'Cancelled') {
    return {
      lateFee: challan.lateFee || 0,
      totalPayable: challan.totalPayable || challan.fineAmount,
      daysOverdue: 0,
    };
  }

  const now = dayjs().startOf('day');
  const due = dayjs(challan.dueDate).startOf('day');
  const daysOverdue = Math.max(0, now.diff(due, 'day'));

  const perDay = challan.lateFeePerDay ?? 50;
  const maxFee = challan.maxLateFee ?? 2000;
  const calculatedLateFee = daysOverdue > 0 ? Math.min(daysOverdue * perDay, maxFee) : 0;
  const effectiveLateFee = Math.max(challan.lateFee || 0, calculatedLateFee);

  return {
    lateFee: effectiveLateFee,
    totalPayable: challan.fineAmount + effectiveLateFee,
    daysOverdue,
  };
};

module.exports = { generateReferenceCode, calculateChallanLateFee, getJwtSecret };
