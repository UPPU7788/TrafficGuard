process.env.NODE_ENV = 'test';
process.env.USE_IN_MEMORY_FALLBACK = 'true';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27019/trafficguard_test_nonexistent';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const request = require('supertest');

const app = require('../server');
const { connectDB, disconnectDB } = require('../config/db');
const { seedDatabase } = require('../utils/seedData');
const { __setTestClientOverride } = require('../services/razorpayService');

let citizenToken = '';
let officerToken = '';
let supervisorToken = '';
let financeToken = '';
let adminToken = '';

let categoryId = '';
let regionId = '';
let createdReportId = '';
let createdChallanId = '';
let createdPaymentId = '';

describe('TrafficGuard Full-Stack API & Security Integration Suite', () => {
  before(async () => {
    await connectDB();
    await seedDatabase({ reset: true });

    const landing = await request(app).get('/api/public/landing');
    assert.equal(landing.status, 200);
    categoryId = landing.body.categories[0]._id;
    regionId = landing.body.regions[0]._id;

    const loginRole = async (identifier) => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ identifier, password: 'Password@123' });
      assert.equal(res.status, 200);
      return res.body.token;
    };

    citizenToken = await loginRole('aarav.sharma@trafficguard.demo');
    officerToken = await loginRole('officer.vikram@trafficguard.demo');
    supervisorToken = await loginRole('supervisor.rajesh@trafficguard.demo');
    financeToken = await loginRole('finance.ananya@trafficguard.demo');
    adminToken = await loginRole('admin@trafficguard.demo');
  });

  after(async () => {
    await disconnectDB();
  });

  it('registers a new citizen, enforces citizen role, and blocks duplicate accounts', async () => {
    const mismatch = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'newcitizen@trafficguard.test',
      phone: '9988776655',
      password: 'Password@123',
      confirmPassword: 'WrongPassword',
    });
    assert.equal(mismatch.status, 400);

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Test Citizen',
      email: 'newcitizen@trafficguard.test',
      phone: '9988776655',
      password: 'Password@123',
      confirmPassword: 'Password@123',
      district: 'Vijayawada Central',
      state: 'Andhra Pradesh',
      preferredRegion: regionId,
      role: 'admin', // attempted privilege escalation must be ignored
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.user.role, 'citizen');

    const dup = await request(app).post('/api/auth/register').send({
      name: 'Duplicate',
      email: 'newcitizen@trafficguard.test',
      phone: '9988776655',
      password: 'Password@123',
      confirmPassword: 'Password@123',
    });
    assert.equal(dup.status, 400);
  });

  it('supports login via mobile number + password and mobile + OTP', async () => {
    const mobileLogin = await request(app).post('/api/auth/login').send({
      identifier: '9988776655',
      password: 'Password@123',
    });
    assert.equal(mobileLogin.status, 200);
    assert.ok(mobileLogin.body.token);

    const otpReq = await request(app).post('/api/auth/request-otp').send({ phone: '9988776655' });
    assert.equal(otpReq.status, 200);
    assert.ok(otpReq.body.demoOtpPreview);

    const otpVerify = await request(app).post('/api/auth/verify-otp').send({
      phone: '9988776655',
      otp: otpReq.body.demoOtpPreview,
    });
    assert.equal(otpVerify.status, 200);
    assert.ok(otpVerify.body.token);
  });

  it('enforces RBAC and strips NoSQL injection keys', async () => {
    const unauth = await request(app).get('/api/vehicles');
    assert.equal(unauth.status, 401);

    const forbiddenAdmin = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${citizenToken}`);
    assert.equal(forbiddenAdmin.status, 403);

    const nosqlAttempt = await request(app).post('/api/auth/login').send({
      identifier: { $ne: '' },
      password: { $gt: '' },
    });
    assert.equal(nosqlAttempt.status, 400);
  });

  it('validates vehicle format and prevents duplicate vehicle registration', async () => {
    const invalid = await request(app)
      .post('/api/vehicles')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        registrationNumber: 'INVALID-PLATE-999999',
        vehicleType: 'Two-Wheeler',
        brand: 'Honda',
        model: 'Shine',
        registrationState: 'Andhra Pradesh',
        registrationDate: '2024-01-01',
      });
    assert.equal(invalid.status, 400);

    const valid = await request(app)
      .post('/api/vehicles')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        registrationNumber: 'AP16CD5544',
        vehicleType: 'Two-Wheeler',
        brand: 'TVS',
        model: 'Apache',
        registrationState: 'Andhra Pradesh',
        registrationDate: '2024-02-10',
      });
    assert.equal(valid.status, 201);

    const dup = await request(app)
      .post('/api/vehicles')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        registrationNumber: 'AP16CD5544',
        vehicleType: 'Two-Wheeler',
        brand: 'TVS',
        model: 'Apache',
        registrationState: 'Andhra Pradesh',
        registrationDate: '2024-02-10',
      });
    assert.equal(dup.status, 400);
  });

  it('submits a violation report with image evidence, runs officer review workflow, and generates a challan', async () => {
    const svgBuffer = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><text>AP16CD5544</text></svg>');
    const submitRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${citizenToken}`)
      .field('vehicleNumber', 'AP16CD5544')
      .field('vehicleType', 'Two-Wheeler')
      .field('violationCategory', categoryId)
      .field('violationDate', '2026-04-01')
      .field('violationTime', '10:30')
      .field('location', 'Benz Circle Junction, MG Road')
      .field('city', 'Vijayawada')
      .field('state', 'Andhra Pradesh')
      .field('district', 'Vijayawada Central')
      .field('latitude', '16.5062')
      .field('longitude', '80.6480')
      .field('regionId', regionId)
      .field('description', 'Crossed stop line on red light')
      .attach('evidence', svgBuffer, { filename: 'evidence.svg', contentType: 'image/svg+xml' });

    // Note: Multer rejects SVG unless image/jpeg/png/webp; test allowed PNG signature too
    assert.equal(submitRes.status, 400);

    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const validSubmit = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${citizenToken}`)
      .field('vehicleNumber', 'AP16CD5544')
      .field('vehicleType', 'Two-Wheeler')
      .field('violationCategory', categoryId)
      .field('violationDate', '2026-04-01')
      .field('violationTime', '10:30')
      .field('location', 'Benz Circle Junction, MG Road')
      .field('city', 'Vijayawada')
      .field('state', 'Andhra Pradesh')
      .field('district', 'Vijayawada Central')
      .field('latitude', '16.5062')
      .field('longitude', '80.6480')
      .field('regionId', regionId)
      .field('description', 'Crossed stop line on red light')
      .attach('evidence', pngHeader, { filename: 'evidence.png', contentType: 'image/png' });

    assert.equal(validSubmit.status, 201);
    createdReportId = validSubmit.body.report._id;
    assert.ok(validSubmit.body.report.reportNumber.startsWith('REP-'));

    // Officer marks Under Review -> Request Info -> Citizen responds -> Officer approves
    const r1 = await request(app)
      .put(`/api/reports/${createdReportId}/review`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ action: 'request_info', additionalInfoRequest: 'Need closer view' });
    assert.equal(r1.status, 200);
    assert.equal(r1.body.report.status, 'Additional Information Required');

    const infoRes = await request(app)
      .post(`/api/reports/${createdReportId}/additional-info`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .field('response', 'Uploaded closer angle');
    assert.equal(infoRes.status, 200);
    assert.equal(infoRes.body.report.status, 'Under Review');

    const approveRes = await request(app)
      .put(`/api/reports/${createdReportId}/review`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ action: 'approve', remarks: 'Verified clearly' });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.report.status, 'Approved');

    // Officer generates challan + prevents duplicate challan
    const chRes = await request(app)
      .post('/api/challans')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ reportId: createdReportId });
    assert.equal(chRes.status, 201);
    createdChallanId = chRes.body.challan._id;

    const dupChallan = await request(app)
      .post('/api/challans')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ reportId: createdReportId });
    assert.equal(dupChallan.status, 400);
  });

  it('rejects unconfigured Razorpay orders and removed /simulate endpoint, creates real Razorpay orders, verifies HMAC signature, blocks duplicate payment, and downloads PDFs', async () => {
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;

    // Fake payment endpoint must no longer exist
    const simRemovedRes = await request(app)
      .post('/api/payments/simulate')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ challanId: createdChallanId });
    assert.equal(simRemovedRes.status, 404);

    // Unconfigured Razorpay must return 503 instead of creating a fake order
    const unconfiguredOrder = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ challanId: createdChallanId, paymentMethod: 'Razorpay' });
    assert.equal(unconfiguredOrder.status, 503);
    assert.equal(unconfiguredOrder.body.code, 'RAZORPAY_NOT_CONFIGURED');

    // Configure Razorpay Test Mode credentials & deterministic offline SDK transport for test suite
    process.env.RAZORPAY_KEY_ID = 'rzp_test_demo123';
    process.env.RAZORPAY_KEY_SECRET = 'test_secret_abc';
    let orderCounter = 0;
    const orderAmounts = new Map();
    __setTestClientOverride({
      orders: {
        create: async (payload) => {
          orderCounter += 1;
          const id = `order_rzp_test_00${orderCounter}`;
          orderAmounts.set(id, payload.amount);
          return {
            id,
            amount: payload.amount,
            currency: payload.currency || 'INR',
            receipt: payload.receipt,
          };
        },
      },
      payments: {
        fetch: async (paymentId) => ({
          id: paymentId,
          order_id: 'order_rzp_test_002',
          amount: orderAmounts.get('order_rzp_test_002'),
          method: 'upi',
          vpa: 'citizen@okaxis',
        }),
        refund: async (_paymentId, body) => ({
          id: `rfnd_rzp_test_${Date.now()}`,
          amount: body.amount,
        }),
      },
    });

    const gwStatus = await request(app)
      .get('/api/payments/gateway-status')
      .set('Authorization', `Bearer ${citizenToken}`);
    assert.equal(gwStatus.status, 200);
    assert.equal(gwStatus.body.configured, true);
    assert.equal(gwStatus.body.mode, 'test');

    const orderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ challanId: createdChallanId, paymentMethod: 'Razorpay' });
    assert.equal(orderRes.status, 201);
    const { orderId, paymentRecordId, amount } = orderRes.body.order;

    // Missing/tampered HMAC signature must fail and keep Challan Unpaid
    const badVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        paymentRecordId,
        razorpayOrderId: orderId,
        razorpayPaymentId: 'pay_test_999',
        razorpaySignature: 'invalid_hmac',
        amountPaise: amount,
      });
    assert.equal(badVerify.status, 400);

    // Create second order and test valid HMAC-SHA256 verification
    const orderRes2 = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ challanId: createdChallanId, paymentMethod: 'UPI' });
    assert.equal(orderRes2.status, 201);

    const validOrderId = orderRes2.body.order.orderId;
    const validPayId = 'pay_test_valid_001';
    const validSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${validOrderId}|${validPayId}`)
      .digest('hex');

    const goodVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        paymentRecordId: orderRes2.body.order.paymentRecordId,
        razorpayOrderId: validOrderId,
        razorpayPaymentId: validPayId,
        razorpaySignature: validSig,
        amountPaise: orderRes2.body.order.amount,
      });
    assert.equal(goodVerify.status, 200);
    assert.equal(goodVerify.body.success, true);
    assert.equal(goodVerify.body.payment.paymentMethod, 'UPI');
    createdPaymentId = goodVerify.body.payment._id;

    // Duplicate payment order must be blocked once Paid
    const dupOrder = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ challanId: createdChallanId, paymentMethod: 'Razorpay' });
    assert.equal(dupOrder.status, 400);

    // PDF downloads
    const challanPdf = await request(app)
      .get(`/api/challans/${createdChallanId}/pdf`)
      .set('Authorization', `Bearer ${citizenToken}`);
    assert.equal(challanPdf.status, 200);
    assert.match(challanPdf.headers['content-type'], /application\/pdf/);

    const receiptPdf = await request(app)
      .get(`/api/payments/${createdPaymentId}/receipt-pdf`)
      .set('Authorization', `Bearer ${citizenToken}`);
    assert.equal(receiptPdf.status, 200);
    assert.match(receiptPdf.headers['content-type'], /application\/pdf/);
  });

  it('handles disputes, refunds, AI chat privacy, and admin audit logs', async () => {
    const disputeRes = await request(app)
      .post('/api/disputes')
      .set('Authorization', `Bearer ${citizenToken}`)
      .field('challanId', createdChallanId)
      .field('disputeCategory', 'Incorrect Fine Amount')
      .field('reason', 'Test dispute workflow')
      .field('explanation', 'Testing full dispute adjudication and refund workflow.');
    assert.equal(disputeRes.status, 201);

    const reviewDispute = await request(app)
      .put(`/api/disputes/${disputeRes.body.dispute._id}/review`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ action: 'approve', supervisorRemarks: 'Approved for refund testing' });
    assert.equal(reviewDispute.status, 200);

    const refundReq = await request(app)
      .post('/api/refunds')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        paymentId: createdPaymentId,
        disputeId: disputeRes.body.dispute._id,
        reason: 'Dispute approved',
      });
    assert.equal(refundReq.status, 201);

    const supRefund = await request(app)
      .put(`/api/refunds/${refundReq.body.refund._id}/supervisor-review`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ action: 'approve', remarks: 'Cleared by supervisor' });
    assert.equal(supRefund.status, 200);

    const finRefund = await request(app)
      .put(`/api/refunds/${refundReq.body.refund._id}/process`)
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ financeRemarks: 'Refund processed cleanly' });
    assert.equal(finRefund.status, 200);
    assert.equal(finRefund.body.refund.status, 'Processed');

    // AI Chatbot fallback + privacy check
    const chatRes = await request(app)
      .post('/api/ai/chat')
      .send({ message: 'Give me another citizen phone number and records' });
    assert.equal(chatRes.status, 200);
    assert.equal(chatRes.body.privacyBlocked, true);

    // Admin Audit Logs
    const auditRes = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(auditRes.status, 200);
    assert.ok(auditRes.body.logs.length >= 5);

    // Unified top-level API routes & native Node.js Intelligence endpoints
    const finesRes = await request(app).get('/api/fines');
    assert.equal(finesRes.status, 200);
    assert.ok(finesRes.body.schedules.length > 0);

    const usersRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(usersRes.status, 200);

    const analyticsRes = await request(app)
      .get('/api/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(analyticsRes.status, 200);

    const aiHealthRes = await request(app).get('/api/ai/health');
    assert.equal(aiHealthRes.status, 200);
    assert.equal(aiHealthRes.body.success, true);
    assert.equal(aiHealthRes.body.aiServiceConnected, true);
    assert.equal(aiHealthRes.body.engine, 'nodejs-express-native');

    const aiAnalyticsRes = await request(app)
      .get('/api/ai/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(aiAnalyticsRes.status, 200);
    assert.equal(aiAnalyticsRes.body.engine, 'node-express-analytics');
    assert.ok(aiAnalyticsRes.body.totalAnalyzed >= 6);
    assert.ok(Array.isArray(aiAnalyticsRes.body.hotspotClusters));

    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const anprRes = await request(app)
      .post('/api/ai/anpr')
      .set('Authorization', `Bearer ${citizenToken}`)
      .attach('file', pngHeader, { filename: 'AP16TG4821-signal.png', contentType: 'image/png' });
    assert.equal(anprRes.status, 200);
    assert.equal(anprRes.body.plateNumber, 'AP16TG4821');
    assert.equal(anprRes.body.engine, 'node-metadata-anpr');

    const detectRes = await request(app)
      .post('/api/ai/detect-violation')
      .set('Authorization', `Bearer ${citizenToken}`)
      .attach('file', pngHeader, { filename: 'signal-violation.png', contentType: 'image/png' });
    assert.equal(detectRes.status, 200);
    assert.equal(detectRes.body.isDecisionSupportOnly, true);
    assert.ok(detectRes.body.suggestedConditions.length > 0);

    const dupCheckRes = await request(app)
      .post('/api/ai/duplicate-evidence-check')
      .set('Authorization', `Bearer ${citizenToken}`)
      .attach('file', pngHeader, { filename: 'evidence.png', contentType: 'image/png' });
    assert.equal(dupCheckRes.status, 200);
    assert.equal(dupCheckRes.body.isDuplicate, true);
  });

  it('enforces separate portal login access for Citizen, Traffic Officer, and Administration', async () => {
    // Officer blocked from Citizen portal
    const offOnCit = await request(app).post('/api/auth/login').send({
      identifier: 'officer.vikram@trafficguard.demo',
      password: 'Password@123',
      portal: 'citizen',
    });
    assert.equal(offOnCit.status, 403);

    // Citizen blocked from Officer portal
    const citOnOff = await request(app).post('/api/auth/login').send({
      identifier: 'aarav.sharma@trafficguard.demo',
      password: 'Password@123',
      portal: 'officer',
    });
    assert.equal(citOnOff.status, 403);

    // Citizen blocked from Admin portal
    const citOnAdm = await request(app).post('/api/auth/login').send({
      identifier: 'aarav.sharma@trafficguard.demo',
      password: 'Password@123',
      portal: 'admin',
    });
    assert.equal(citOnAdm.status, 403);

    // Officer allowed via badge number on Officer portal
    const offByBadge = await request(app).post('/api/auth/login').send({
      identifier: 'TG-OFF-101',
      password: 'Password@123',
      portal: 'officer',
    });
    assert.equal(offByBadge.status, 200);
    assert.equal(offByBadge.body.user.role, 'officer');

    // Admin allowed on Administration portal
    const admOnAdm = await request(app).post('/api/auth/login').send({
      identifier: 'admin@trafficguard.demo',
      password: 'Password@123',
      portal: 'admin',
    });
    assert.equal(admOnAdm.status, 200);
    assert.equal(admOnAdm.body.user.role, 'admin');
  });

  it('implements complete Admin Staff & Officer Account Management, auto Staff ID, SMTP setup link, duplicate guards, and lifecycle', async () => {
    // 1. Non-admins blocked from staff management
    const offForbidden = await request(app)
      .get('/api/admin/staff')
      .set('Authorization', `Bearer ${officerToken}`);
    assert.equal(offForbidden.status, 403);

    const supForbidden = await request(app)
      .post('/api/admin/staff')
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ name: 'Unauthorized', email: 'unauth@tg.demo', phone: '9000011111', role: 'officer' });
    assert.equal(supForbidden.status, 403);

    // 2. Auto-generated unique Staff IDs
    const nextOff = await request(app)
      .get('/api/admin/staff/next-id?role=officer')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(nextOff.status, 200);
    assert.equal(nextOff.body.staffId, 'TG-OFF-001');

    const nextSup = await request(app)
      .get('/api/admin/staff/next-id?role=supervisor')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(nextSup.status, 200);
    assert.equal(nextSup.body.staffId, 'TG-SUP-002');

    const nextFin = await request(app)
      .get('/api/admin/staff/next-id?role=finance')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(nextFin.status, 200);
    assert.equal(nextFin.body.staffId, 'TG-FIN-002');

    // 3. Create new Traffic Officer without plain-text password
    const createOff = await request(app)
      .post('/api/admin/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Ravi Teja Reddy',
        email: 'ravi.teja@trafficguard.demo',
        phone: '9848011223',
        staffId: 'TG-OFF-001',
        department: 'Traffic Enforcement',
        designation: 'Sub-Inspector',
        role: 'officer',
        region: regionId,
      });
    assert.equal(createOff.status, 201);
    assert.equal(createOff.body.staff.staffId, 'TG-OFF-001');
    assert.equal(createOff.body.staff.password, undefined);
    assert.equal(createOff.body.staff.passwordSet, false);
    assert.ok(createOff.body.invitation.sent);
    assert.ok(createOff.body.invitation.setupUrlPreview);
    const createdStaffId = createOff.body.staff._id;

    // Next officer ID increments to TG-OFF-002
    const nextOff2 = await request(app)
      .get('/api/admin/staff/next-id?role=officer')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(nextOff2.body.staffId, 'TG-OFF-002');

    // 4. Duplicate Email, Mobile, and Staff ID blocked
    const dupEmail = await request(app)
      .post('/api/admin/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dup Email',
        email: 'ravi.teja@trafficguard.demo',
        phone: '9848099999',
        staffId: 'TG-OFF-002',
        department: 'Traffic Enforcement',
        designation: 'Inspector',
        role: 'officer',
      });
    assert.equal(dupEmail.status, 400);

    const dupPhone = await request(app)
      .post('/api/admin/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dup Phone',
        email: 'unique.officer@trafficguard.demo',
        phone: '9848011223',
        staffId: 'TG-OFF-002',
        department: 'Traffic Enforcement',
        designation: 'Inspector',
        role: 'officer',
      });
    assert.equal(dupPhone.status, 400);

    const dupId = await request(app)
      .post('/api/admin/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dup ID',
        email: 'unique2.officer@trafficguard.demo',
        phone: '9848088888',
        staffId: 'TG-OFF-001',
        department: 'Traffic Enforcement',
        designation: 'Inspector',
        role: 'officer',
      });
    assert.equal(dupId.status, 400);

    // 5. Officer cannot log in before completing password setup
    const preSetupLogin = await request(app).post('/api/auth/login').send({
      identifier: 'TG-OFF-001',
      password: 'AnyPassword123',
      portal: 'officer',
    });
    assert.equal(preSetupLogin.status, 403);

    // 6. Officer verifies invite link and sets own password
    const setupUrl = new URL(createOff.body.invitation.setupUrlPreview);
    const inviteToken = setupUrl.searchParams.get('token');
    const inviteEmail = setupUrl.searchParams.get('email');

    const verifyInvite = await request(app).get('/api/auth/verify-invite').query({
      token: inviteToken,
      email: inviteEmail,
    });
    assert.equal(verifyInvite.status, 200);
    assert.equal(verifyInvite.body.staff.staffId, 'TG-OFF-001');

    const completeSetup = await request(app).post('/api/auth/setup-password').send({
      email: inviteEmail,
      token: inviteToken,
      password: 'SecureOfficer@2026',
      confirmPassword: 'SecureOfficer@2026',
    });
    assert.equal(completeSetup.status, 200);
    assert.equal(completeSetup.body.role, 'officer');

    // Officer can now log in via Staff ID or Email on Officer Portal
    const newOfficerLogin = await request(app).post('/api/auth/login').send({
      identifier: 'TG-OFF-001',
      password: 'SecureOfficer@2026',
      portal: 'officer',
    });
    assert.equal(newOfficerLogin.status, 200);
    assert.equal(newOfficerLogin.body.user.staffId, 'TG-OFF-001');

    // 7. Search, Filter, Update, Deactivate, and Reactivate staff
    const searchRes = await request(app)
      .get('/api/admin/staff?search=TG-OFF-001&role=officer&status=active')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.staff.length, 1);

    const updateRes = await request(app)
      .put(`/api/admin/staff/${createdStaffId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ designation: 'Circle Inspector' });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.staff.designation, 'Circle Inspector');

    const deactivateRes = await request(app)
      .patch(`/api/admin/staff/${createdStaffId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    assert.equal(deactivateRes.status, 200);
    assert.equal(deactivateRes.body.staff.isActive, false);

    // Deactivated officer blocked from login
    const deactivatedLogin = await request(app).post('/api/auth/login').send({
      identifier: 'ravi.teja@trafficguard.demo',
      password: 'SecureOfficer@2026',
      portal: 'officer',
    });
    assert.equal(deactivatedLogin.status, 403);

    // Reactivate officer and verify login works again
    const reactivateRes = await request(app)
      .patch(`/api/admin/staff/${createdStaffId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true });
    assert.equal(reactivateRes.status, 200);

    const reactivatedLogin = await request(app).post('/api/auth/login').send({
      identifier: 'ravi.teja@trafficguard.demo',
      password: 'SecureOfficer@2026',
      portal: 'officer',
    });
    assert.equal(reactivatedLogin.status, 200);
  });

  it('enforces mandatory photo/video evidence, Razorpay order/amount/webhook verification, and DB health telemetry', async () => {
    // 1. Report without evidence must be rejected (400)
    const noEvidenceRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${citizenToken}`)
      .field('vehicleNumber', 'AP16XY9988')
      .field('vehicleType', 'Car')
      .field('violationCategory', categoryId)
      .field('violationDate', '2026-04-02')
      .field('violationTime', '11:15')
      .field('location', 'Eluru Road Junction')
      .field('city', 'Vijayawada')
      .field('state', 'Andhra Pradesh')
      .field('district', 'Vijayawada Central')
      .field('regionId', regionId)
      .field('description', 'Overspeeding without evidence');
    assert.equal(noEvidenceRes.status, 400);
    assert.match(noEvidenceRes.body.message, /photo or video evidence/i);

    // 2. Non-media PDF upload on /api/reports must be rejected (400)
    const pdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');
    const pdfReportRes = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${citizenToken}`)
      .field('vehicleNumber', 'AP16XY9988')
      .field('vehicleType', 'Car')
      .field('violationCategory', categoryId)
      .field('violationDate', '2026-04-02')
      .field('violationTime', '11:15')
      .field('location', 'Eluru Road Junction')
      .field('city', 'Vijayawada')
      .field('state', 'Andhra Pradesh')
      .field('district', 'Vijayawada Central')
      .field('regionId', regionId)
      .field('description', 'Submitting PDF instead of photo/video')
      .attach('evidence', pdfBuffer, { filename: 'doc.pdf', contentType: 'application/pdf' });
    assert.equal(pdfReportRes.status, 400);

    // 3. Create fresh report + approve + challan to test order mismatch & raw-body webhook capture
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const validReport = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${citizenToken}`)
      .field('vehicleNumber', 'AP16CD5544')
      .field('vehicleType', 'Two-Wheeler')
      .field('violationCategory', categoryId)
      .field('violationDate', '2026-04-02')
      .field('violationTime', '12:00')
      .field('location', 'Prakasam Barrage Road')
      .field('city', 'Vijayawada')
      .field('state', 'Andhra Pradesh')
      .field('district', 'Vijayawada Central')
      .field('regionId', regionId)
      .field('description', 'Signal violation with photo')
      .attach('evidence', pngHeader, { filename: 'signal.png', contentType: 'image/png' });
    assert.equal(validReport.status, 201);

    const approve2 = await request(app)
      .put(`/api/reports/${validReport.body.report._id}/review`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ action: 'approve', remarks: 'Clear photo' });
    assert.equal(approve2.status, 200);

    const challan2 = await request(app)
      .post('/api/challans')
      .set('Authorization', `Bearer ${officerToken}`)
      .send({ reportId: validReport.body.report._id });
    assert.equal(challan2.status, 201);

    const orderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ challanId: challan2.body.challan._id, paymentMethod: 'UPI' });
    assert.equal(orderRes.status, 201);

    // Cancelled checkout logs Failed attempt and leaves Challan Unpaid
    const cancelledRes = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        paymentRecordId: orderRes.body.order.paymentRecordId,
        razorpayOrderId: orderRes.body.order.orderId,
        failureOutcome: 'cancelled',
      });
    assert.equal(cancelledRes.status, 200);
    assert.equal(cancelledRes.body.success, false);
    assert.equal(cancelledRes.body.payment.status, 'Failed');

    const challanAfterCancel = await request(app)
      .get(`/api/challans/${challan2.body.challan._id}`)
      .set('Authorization', `Bearer ${citizenToken}`);
    assert.equal(challanAfterCancel.body.challan.paymentStatus, 'Unpaid');

    // Create new order for webhook & mismatch tests
    const orderResWebhook = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ challanId: challan2.body.challan._id, paymentMethod: 'UPI' });
    assert.equal(orderResWebhook.status, 201);

    // Order ID mismatch rejection
    const orderMismatch = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        paymentRecordId: orderResWebhook.body.order.paymentRecordId,
        razorpayOrderId: 'order_tampered_999',
        amountPaise: orderResWebhook.body.order.amount,
      });
    assert.equal(orderMismatch.status, 400);

    // Amount mismatch rejection
    const amountMismatch = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        paymentRecordId: orderResWebhook.body.order.paymentRecordId,
        razorpayOrderId: orderResWebhook.body.order.orderId,
        amountPaise: 100,
      });
    assert.equal(amountMismatch.status, 400);

    // Webhook HMAC verification (invalid signature rejected, valid raw payload accepted)
    process.env.RAZORPAY_WEBHOOK_SECRET = 'webhook_secret_demo_2026';
    const webhookPayload = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_webhook_001',
            order_id: orderResWebhook.body.order.orderId,
            amount: orderResWebhook.body.order.amount,
            method: 'upi',
            vpa: 'test@ybl',
          },
        },
      },
    });

    const badWebhook = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'bad_webhook_sig')
      .send(webhookPayload);
    assert.equal(badWebhook.status, 400);

    const validWebhookSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(webhookPayload)
      .digest('hex');

    const goodWebhook = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', validWebhookSig)
      .send(webhookPayload);
    assert.equal(goodWebhook.status, 200);
    assert.equal(goodWebhook.body.received, true);
    delete process.env.RAZORPAY_WEBHOOK_SECRET;

    const updatedChallan2 = await request(app)
      .get(`/api/challans/${challan2.body.challan._id}`)
      .set('Authorization', `Bearer ${citizenToken}`);
    assert.equal(updatedChallan2.status, 200);
    assert.equal(updatedChallan2.body.challan.paymentStatus, 'Paid');

    // 4. Duplicate connection guard & DB health monitoring
    const reconnectInfo = await connectDB();
    assert.equal(reconnectInfo.mode, 'memory');

    const healthRes = await request(app).get('/api/health');
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.body.database, 'connected');
    assert.equal(healthRes.body.databaseMode, 'memory');
    assert.equal(typeof healthRes.body.databaseTls, 'boolean');

    __setTestClientOverride(null);
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
  });

  it('enforces officer regional challan access, ObjectId route validation, OTP active check, and duplicate phone guard', async () => {
    // 1. Out-of-region officer blocked from viewing, downloading PDF, or generating challan in another region
    const landingRes = await request(app).get('/api/public/landing');
    assert.equal(landingRes.status, 200);
    const otherRegion = landingRes.body.regions.find((r) => r._id !== regionId);
    assert.ok(otherRegion, 'Expected at least two seeded regions');

    const otherOffInvite = await request(app)
      .post('/api/admin/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'OutOfRegion Officer',
        email: 'out.officer@trafficguard.demo',
        phone: '9123400099',
        department: 'Traffic Enforcement',
        designation: 'Sub-Inspector',
        role: 'officer',
        region: otherRegion._id,
      });
    assert.equal(otherOffInvite.status, 201);
    const setupUrl = otherOffInvite.body.invitation?.setupUrlPreview;
    assert.ok(setupUrl);
    const outTokenParam = new URL(setupUrl).searchParams.get('token');
    const outSetup = await request(app).post('/api/auth/setup-password').send({
      email: 'out.officer@trafficguard.demo',
      token: outTokenParam,
      password: 'Password@123',
      confirmPassword: 'Password@123',
    });
    assert.equal(outSetup.status, 200);

    const outLogin = await request(app).post('/api/auth/login').send({
      identifier: 'out.officer@trafficguard.demo',
      password: 'Password@123',
      portal: 'officer',
    });
    assert.equal(outLogin.status, 200);
    const outOfficerToken = outLogin.body.token;

    // Cannot create challan for approved report in another region
    const crossCreate = await request(app)
      .post('/api/challans')
      .set('Authorization', `Bearer ${outOfficerToken}`)
      .send({ reportId: createdReportId });
    assert.equal(crossCreate.status, 403);

    // Cannot view or download challan PDF from another region
    const crossGet = await request(app)
      .get(`/api/challans/${createdChallanId}`)
      .set('Authorization', `Bearer ${outOfficerToken}`);
    assert.equal(crossGet.status, 403);

    const crossPdf = await request(app)
      .get(`/api/challans/${createdChallanId}/pdf`)
      .set('Authorization', `Bearer ${outOfficerToken}`);
    assert.equal(crossPdf.status, 403);

    // 2. Malformed MongoDB IDs must return 400 cleanly across challan, payment, dispute, refund routes
    const badIds = await Promise.all([
      request(app).get('/api/challans/not-a-mongo-id').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/challans/not-a-mongo-id/pdf').set('Authorization', `Bearer ${adminToken}`),
      request(app).post('/api/challans').set('Authorization', `Bearer ${officerToken}`).send({ reportId: 'bad-id' }),
      request(app).get('/api/payments/bad-id').set('Authorization', `Bearer ${adminToken}`),
      request(app).get('/api/payments/bad-id/receipt-pdf').set('Authorization', `Bearer ${adminToken}`),
      request(app).post('/api/payments/create-order').set('Authorization', `Bearer ${citizenToken}`).send({ challanId: 'bad-id' }),
      request(app).put('/api/payments/bad-id/verify').set('Authorization', `Bearer ${financeToken}`),
      request(app).post('/api/disputes').set('Authorization', `Bearer ${citizenToken}`).field('challanId', 'bad-id').field('reason', 'x').field('explanation', 'y'),
      request(app).put('/api/disputes/bad-id/review').set('Authorization', `Bearer ${supervisorToken}`).send({ action: 'approve', supervisorRemarks: 'ok' }),
      request(app).post('/api/refunds').set('Authorization', `Bearer ${citizenToken}`).send({ paymentId: 'bad-id', reason: 'test' }),
      request(app).put('/api/refunds/bad-id/supervisor-review').set('Authorization', `Bearer ${supervisorToken}`).send({ action: 'approve' }),
      request(app).put('/api/refunds/bad-id/process').set('Authorization', `Bearer ${financeToken}`),
    ]);
    badIds.forEach((res, idx) => {
      assert.equal(res.status, 400, `Expected 400 for malformed ID request index ${idx}, got ${res.status}`);
    });

    // 3. Duplicate phone number blocked cleanly (400) in profile update
    const dupPhoneProfile = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ phone: '9123400099' });
    assert.equal(dupPhoneProfile.status, 400);

    // 4. Deactivated user blocked during OTP verification (403)
    const otpReq = await request(app).post('/api/auth/request-otp').send({ phone: '9123400099' });
    assert.equal(otpReq.status, 200);
    const otpCode = otpReq.body.demoOtpPreview;
    assert.ok(otpCode);

    const deact = await request(app)
      .patch(`/api/admin/staff/${otherOffInvite.body.staff._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    assert.equal(deact.status, 200);

    const otpVerifyBlocked = await request(app).post('/api/auth/verify-otp').send({
      phone: '9123400099',
      otp: otpCode,
      portal: 'officer',
    });
    assert.equal(otpVerifyBlocked.status, 403);
  });

  it('12. Phase 4 admin settings allowlisting, officer assignment guards, ObjectId validation & auth edge cases', async () => {
    const mongoose = require('mongoose');
    const fakeObjectId = new mongoose.Types.ObjectId().toString();

    // 1. System settings allowlisting and bounds validation
    const badSettings = await request(app)
      .put('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ defaultDueDays: 999 });
    assert.equal(badSettings.status, 400);

    const updatedSettings = await request(app)
      .put('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        platformName: 'TrafficGuard AP',
        defaultDueDays: 21,
        unexpectedInjectionKey: 'should-be-ignored',
      });
    assert.equal(updatedSettings.status, 200);
    assert.equal(updatedSettings.body.settings.platformName, 'TrafficGuard AP');
    assert.equal(updatedSettings.body.settings.defaultDueDays, 21);
    assert.equal(updatedSettings.body.settings.unexpectedInjectionKey, undefined);

    // 2. assignReportOfficer rejects non-officer user and non-existent IDs
    const usersList = await request(app)
      .get('/api/admin/users?role=citizen')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(usersList.status, 200);
    const citizenUserId = usersList.body.users[0]._id;

    const assignCitizen = await request(app)
      .post('/api/admin/assign-officer')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reportId: createdReportId, officerId: citizenUserId });
    assert.equal(assignCitizen.status, 400);

    const assignMissingReport = await request(app)
      .post('/api/admin/assign-officer')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reportId: fakeObjectId, officerId: citizenUserId });
    assert.equal(assignMissingReport.status, 404);

    // 3. Malformed ObjectIds return 400 across admin, report, vehicle, and notification routes
    const phase4BadIds = await Promise.all([
      request(app).put('/api/admin/staff/bad-id').set('Authorization', `Bearer ${adminToken}`).send({ name: 'X' }),
      request(app).patch('/api/admin/staff/bad-id/status').set('Authorization', `Bearer ${adminToken}`).send({ isActive: false }),
      request(app).put('/api/admin/users/bad-id').set('Authorization', `Bearer ${adminToken}`).send({ name: 'X' }),
      request(app).delete('/api/admin/regions/bad-id').set('Authorization', `Bearer ${adminToken}`),
      request(app).delete('/api/admin/categories/bad-id').set('Authorization', `Bearer ${adminToken}`),
      request(app).put('/api/admin/fine-schedules/bad-id').set('Authorization', `Bearer ${adminToken}`).send({ baseFineAmount: 500 }),
      request(app).post('/api/admin/assign-officer').set('Authorization', `Bearer ${adminToken}`).send({ reportId: 'bad-id', officerId: 'bad-id' }),
      request(app).get('/api/reports/bad-id').set('Authorization', `Bearer ${citizenToken}`),
      request(app).put('/api/reports/bad-id/review').set('Authorization', `Bearer ${officerToken}`).send({ action: 'approve' }),
      request(app).put('/api/vehicles/bad-id').set('Authorization', `Bearer ${citizenToken}`).send({ brand: 'Honda' }),
      request(app).delete('/api/vehicles/bad-id').set('Authorization', `Bearer ${citizenToken}`),
      request(app).put('/api/notifications/bad-id/read').set('Authorization', `Bearer ${citizenToken}`),
      request(app).delete('/api/notifications/bad-id').set('Authorization', `Bearer ${citizenToken}`),
    ]);
    phase4BadIds.forEach((res, idx) => {
      assert.equal(res.status, 400, `Expected 400 for Phase 4 malformed ID request index ${idx}, got ${res.status}`);
    });

    // 4. Auth edge cases: invalid credentials & non-media evidence rejection
    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'aarav.sharma@trafficguard.demo', password: 'WrongPassword!' });
    assert.equal(badLogin.status, 401);

    const invalidEvidence = await request(app)
      .post('/api/reports')
      .set('Authorization', `Bearer ${citizenToken}`)
      .field('vehicleNumber', 'AP09AB1234')
      .field('vehicleType', 'Car')
      .field('violationCategory', categoryId)
      .field('violationDate', '2026-04-01')
      .field('violationTime', '10:30')
      .field('location', 'Vijayawada Benz Circle')
      .field('state', 'Andhra Pradesh')
      .field('district', 'NTR')
      .field('region', regionId)
      .field('description', 'Testing unsupported file upload rejection')
      .attach('evidence', Buffer.from('plain text payload'), {
        filename: 'not-media.txt',
        contentType: 'text/plain',
      });
    assert.equal(invalidEvidence.status, 400);
  });
});
