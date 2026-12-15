const crypto = require('crypto');
const Razorpay = require('razorpay');

let cachedClient = null;
let cachedKeyFingerprint = '';
let testClientOverride = null;

const getRazorpayKeys = () => ({
  keyId: (process.env.RAZORPAY_KEY_ID || '').trim(),
  keySecret: (process.env.RAZORPAY_KEY_SECRET || '').trim(),
  webhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim(),
});

const getRazorpayConfigStatus = () => {
  const { keyId, keySecret, webhookSecret } = getRazorpayKeys();
  const configured = Boolean(keyId && keySecret);
  let mode = 'unconfigured';
  if (configured) {
    mode = keyId.startsWith('rzp_live_') ? 'live' : 'test';
  }
  return {
    configured,
    mode,
    webhookConfigured: Boolean(webhookSecret),
  };
};

const getRazorpayClient = () => {
  if (process.env.NODE_ENV === 'test' && testClientOverride) {
    return testClientOverride;
  }

  const { keyId, keySecret } = getRazorpayKeys();
  if (!keyId || !keySecret) {
    const err = new Error(
      'Razorpay API credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured on the server.'
    );
    err.statusCode = 503;
    err.code = 'RAZORPAY_NOT_CONFIGURED';
    throw err;
  }

  const fingerprint = `${keyId}:${keySecret.length}`;
  if (!cachedClient || cachedKeyFingerprint !== fingerprint) {
    cachedClient = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
    if (cachedClient?.api?.rq) {
      cachedClient.api.rq.defaults.timeout = 30000;
      cachedClient.api.rq.interceptors.response.use(
        (res) => res,
        (err) => {
          // Guard razorpay@2.9.8 normalizeError when err.response is missing on network errors
          if (!err.response) {
            err.response = {
              status: 502,
              data: {
                error: {
                  description: err.message || 'Network error while connecting to Razorpay API.',
                },
              },
            };
          }
          return Promise.reject(err);
        }
      );
    }
    cachedKeyFingerprint = fingerprint;
  }

  return cachedClient;
};

const verifyHmacSignature = (payload, signature, secret) => {
  if (!payload || !signature || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const sigBuf = Buffer.from(String(signature));
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
};

const verifyPaymentSignature = ({ orderId, paymentId, signature }) => {
  const { keySecret } = getRazorpayKeys();
  if (!keySecret || !orderId || !paymentId || !signature) return false;
  return verifyHmacSignature(`${orderId}|${paymentId}`, signature, keySecret);
};

const verifyWebhookSignature = (rawBody, signature) => {
  const { webhookSecret } = getRazorpayKeys();
  if (!webhookSecret || !rawBody || !signature) return false;
  return verifyHmacSignature(rawBody, signature, webhookSecret);
};

const mapRazorpayMethod = (rzpMethod, fallback = 'Razorpay') => {
  switch (String(rzpMethod || '').toLowerCase()) {
    case 'upi':
      return 'UPI';
    case 'card':
      return 'Debit/Credit Card';
    case 'netbanking':
      return 'Net Banking';
    case 'wallet':
      return 'Wallet';
    default:
      return fallback;
  }
};

const withRazorpayRetry = async (fn, maxAttempts = 3) => {
  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = String(err?.error?.description || err?.message || '');
      const transient = /ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNRESET|timeout/i.test(msg);
      if (!transient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 250 * attempt));
    }
  }
  throw lastErr;
};

// Test-only dependency injection so integration tests can verify full Razorpay flows offline
const __setTestClientOverride = (client) => {
  if (process.env.NODE_ENV === 'test') {
    testClientOverride = client;
  }
};

module.exports = {
  getRazorpayConfigStatus,
  getRazorpayClient,
  verifyHmacSignature,
  verifyPaymentSignature,
  verifyWebhookSignature,
  mapRazorpayMethod,
  withRazorpayRetry,
  __setTestClientOverride,
};
