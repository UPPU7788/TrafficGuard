const Payment = require('../models/Payment');
const Challan = require('../models/Challan');
const Refund = require('../models/Refund');
const { generateReferenceCode, calculateChallanLateFee } = require('../utils/helpers');
const { createNotification, notifyUsersByRole } = require('../services/notificationService');
const { streamPaymentReceiptPdf } = require('../services/pdfService');
const { logAudit } = require('../services/auditService');
const {
  getRazorpayConfigStatus,
  getRazorpayClient,
  verifyPaymentSignature,
  verifyWebhookSignature,
  mapRazorpayMethod,
  withRazorpayRetry,
} = require('../services/razorpayService');

exports.getGatewayStatus = async (req, res) => {
  const status = getRazorpayConfigStatus();
  res.json({
    success: true,
    gateway: 'Razorpay',
    ...status,
  });
};

/**
 * Step 1: Create a real Razorpay Order via Razorpay Node.js SDK
 */
exports.createPaymentOrder = async (req, res) => {
  try {
    const { challanId, paymentMethod = 'Razorpay' } = req.body;
    const configStatus = getRazorpayConfigStatus();

    if (!configStatus.configured) {
      return res.status(503).json({
        success: false,
        code: 'RAZORPAY_NOT_CONFIGURED',
        message:
          'Razorpay API credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are not configured on the server. Add your Razorpay Test API keys to backend/.env.',
      });
    }

    const challan = await Challan.findById(challanId)
      .populate('violationCategory', 'name code')
      .populate('citizen', 'name email phone');

    if (!challan) {
      return res.status(404).json({ success: false, message: 'Challan not found.' });
    }

    if (
      req.user.role === 'citizen' &&
      challan.citizen._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (challan.paymentStatus !== 'Unpaid') {
      return res.status(400).json({
        success: false,
        message: `This challan cannot be paid (current status: ${challan.paymentStatus}).`,
      });
    }

    // Prevent duplicate successful payment processing
    const existingPaid = await Payment.findOne({
      challan: challan._id,
      status: { $in: ['Success', 'Paid'] },
    });
    if (existingPaid) {
      return res.status(400).json({
        success: false,
        message: `Challan ${challan.challanNumber} already has a verified payment (${existingPaid.transactionId}).`,
      });
    }

    const feeInfo = calculateChallanLateFee(challan);
    const amountPaise = Math.round(feeInfo.totalPayable * 100);
    if (amountPaise < 100) {
      return res.status(400).json({
        success: false,
        message: 'Payable amount must be at least ₹1.00 (100 paise) for Razorpay orders.',
      });
    }

    const receiptNumber = generateReferenceCode('RCP');
    const transactionId = `TXN-TG-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 90)}`;

    const razorpay = getRazorpayClient();
    let rzpOrder;
    try {
      rzpOrder = await withRazorpayRetry(() =>
        razorpay.orders.create({
          amount: amountPaise,
          currency: 'INR',
          receipt: receiptNumber,
          notes: {
            challanId: challan._id.toString(),
            challanNumber: challan.challanNumber,
            vehicleNumber: challan.vehicleNumber,
            citizenId: challan.citizen._id.toString(),
          },
        })
      );
    } catch (rzpErr) {
      const apiMsg =
        rzpErr?.error?.description || rzpErr?.message || 'Unable to create Razorpay order.';
      console.error('[Razorpay Order Error]:', apiMsg);
      return res.status(502).json({
        success: false,
        message: `Razorpay order creation failed: ${apiMsg}`,
      });
    }

    if (!rzpOrder?.id) {
      console.error('[Razorpay Order Error]: Empty order ID returned by Razorpay SDK.');
      return res.status(502).json({
        success: false,
        message: 'Razorpay did not return a valid order ID.',
      });
    }

    console.info(
      `[Razorpay Order] Created ${rzpOrder.id} (₹${feeInfo.totalPayable} / ${amountPaise} paise) for Challan ${challan.challanNumber}`
    );

    const payment = await Payment.create({
      transactionId,
      receiptNumber,
      challan: challan._id,
      citizen: challan.citizen._id,
      fineAmount: challan.fineAmount,
      lateFee: feeInfo.lateFee,
      totalAmount: feeInfo.totalPayable,
      paymentMethod,
      gateway: configStatus.mode === 'live' ? 'Razorpay Live Mode' : 'Razorpay Test Mode',
      razorpayOrderId: rzpOrder.id,
      status: 'Pending',
      paymentDetails: {
        reference: rzpOrder.id,
        accountLabel: paymentMethod,
      },
    });

    await logAudit({
      req,
      action: 'PAYMENT_ORDER_CREATED',
      entityType: 'Payment',
      entityId: payment._id,
      entityRef: rzpOrder.id,
      details: `Created Razorpay order ${rzpOrder.id} of ₹${feeInfo.totalPayable} for Challan ${challan.challanNumber}.`,
    });

    res.status(201).json({
      success: true,
      order: {
        orderId: rzpOrder.id,
        amount: rzpOrder.amount,
        amountInr: feeInfo.totalPayable,
        fineAmount: challan.fineAmount,
        lateFee: feeInfo.lateFee,
        currency: rzpOrder.currency || 'INR',
        keyId: process.env.RAZORPAY_KEY_ID,
        mode: configStatus.mode,
        paymentRecordId: payment._id,
        receiptNumber,
        prefill: {
          name: challan.citizen?.name || '',
          email: challan.citizen?.email || '',
          contact: challan.citizen?.phone || '',
        },
      },
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

/**
 * Step 2: Verify real Razorpay HMAC-SHA256 payment signature on backend before updating MongoDB
 */
exports.verifyRazorpayPayment = async (req, res) => {
  try {
    const configStatus = getRazorpayConfigStatus();
    if (!configStatus.configured) {
      return res.status(503).json({
        success: false,
        code: 'RAZORPAY_NOT_CONFIGURED',
        message: 'Razorpay credentials are not configured on the server.',
      });
    }

    const {
      paymentRecordId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      amountPaise,
      failureReason,
      failureOutcome,
      paymentMethod,
    } = req.body;

    const payment = paymentRecordId
      ? await Payment.findById(paymentRecordId)
      : await Payment.findOne({ razorpayOrderId });

    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment order record not found.' });
    }

    if (
      req.user.role === 'citizen' &&
      payment.citizen.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (['Success', 'Paid'].includes(payment.status)) {
      return res.status(400).json({
        success: false,
        message: 'Duplicate payment verification rejected: this payment is already completed.',
      });
    }

    const challan = await Challan.findById(payment.challan);
    if (!challan || challan.paymentStatus !== 'Unpaid') {
      return res.status(400).json({
        success: false,
        message: 'Challan is no longer unpaid. Duplicate payment prevented.',
      });
    }

    if (razorpayOrderId && payment.razorpayOrderId && razorpayOrderId !== payment.razorpayOrderId) {
      await logAudit({
        req,
        action: 'PAYMENT_ORDER_MISMATCH',
        entityType: 'Payment',
        entityId: payment._id,
        entityRef: payment.transactionId,
        details: `Order ID mismatch: expected ${payment.razorpayOrderId}, received ${razorpayOrderId}.`,
      });
      return res.status(400).json({
        success: false,
        message: 'Payment verification failed: order ID mismatch.',
      });
    }

    const expectedAmountPaise = Math.round(payment.totalAmount * 100);
    if (amountPaise !== undefined && Number(amountPaise) !== expectedAmountPaise) {
      await logAudit({
        req,
        action: 'PAYMENT_AMOUNT_MISMATCH',
        entityType: 'Payment',
        entityId: payment._id,
        entityRef: payment.transactionId,
        details: `Amount mismatch: expected ${expectedAmountPaise} paise, received ${amountPaise}.`,
      });
      return res.status(400).json({
        success: false,
        message: 'Payment verification failed: payable amount mismatch.',
      });
    }

    // Explicitly log gateway failure or modal dismissal (never marks Challan Paid)
    if (failureOutcome === 'failed' || failureOutcome === 'cancelled') {
      payment.status = 'Failed';
      if (razorpayPaymentId) payment.razorpayPaymentId = razorpayPaymentId;
      payment.failureReason =
        failureReason ||
        (failureOutcome === 'cancelled'
          ? 'Checkout closed before completing Razorpay authorization.'
          : 'Razorpay payment failed during authorization.');
      await payment.save();

      await createNotification({
        recipient: challan.citizen,
        title: 'Fine Payment Failed',
        message: `Payment attempt for Challan ${challan.challanNumber} failed (${payment.failureReason}).`,
        type: 'error',
        relatedEntity: 'payment',
        relatedId: payment._id,
        link: `/citizen/challans/${challan._id}`,
      });

      await logAudit({
        req,
        action: 'PAYMENT_GATEWAY_FAILED',
        entityType: 'Payment',
        entityId: payment._id,
        entityRef: payment.transactionId,
        details: payment.failureReason,
      });

      return res.status(200).json({
        success: false,
        message: payment.failureReason,
        payment,
      });
    }

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      console.error('[Razorpay Verify Error] Missing verification fields:', {
        paymentRecordId: payment._id.toString(),
        storedOrderId: payment.razorpayOrderId,
        hasOrderId: Boolean(razorpayOrderId),
        hasPaymentId: Boolean(razorpayPaymentId),
        hasSignature: Boolean(razorpaySignature),
      });
      return res.status(400).json({
        success: false,
        message:
          'Payment verification failed: razorpayOrderId, razorpayPaymentId, and razorpaySignature are required.',
      });
    }

    const validSignature = verifyPaymentSignature({
      orderId: payment.razorpayOrderId,
      paymentId: razorpayPaymentId,
      signature: razorpaySignature,
    });

    if (!validSignature) {
      console.warn('[Razorpay Verify Warning] HMAC-SHA256 signature mismatch:', {
        paymentRecordId: payment._id.toString(),
        orderId: payment.razorpayOrderId,
        paymentId: razorpayPaymentId,
      });
      payment.status = 'Failed';
      payment.failureReason = 'Invalid Razorpay HMAC-SHA256 payment signature.';
      await payment.save();
      await logAudit({
        req,
        action: 'PAYMENT_SIGNATURE_FAILED',
        entityType: 'Payment',
        entityId: payment._id,
        entityRef: payment.transactionId,
        details: 'Rejected payment verification due to HMAC-SHA256 signature mismatch.',
      });
      return res.status(400).json({
        success: false,
        message: 'Payment verification failed: invalid signature.',
      });
    }

    // Fetch authoritative payment metadata via Razorpay SDK when available
    let resolvedMethod = paymentMethod || payment.paymentMethod;
    const detailPatch = { ...payment.paymentDetails?.toObject?.(), reference: payment.razorpayOrderId };
    try {
      const razorpay = getRazorpayClient();
      if (razorpay?.payments?.fetch) {
        const rzpPayment = await razorpay.payments.fetch(razorpayPaymentId);
        if (rzpPayment) {
          if (rzpPayment.order_id && rzpPayment.order_id !== payment.razorpayOrderId) {
            return res.status(400).json({
              success: false,
              message: 'Gateway payment order_id does not match the created order.',
            });
          }
          if (rzpPayment.amount !== undefined && Number(rzpPayment.amount) !== expectedAmountPaise) {
            return res.status(400).json({
              success: false,
              message: 'Gateway payment amount does not match expected challan total.',
            });
          }
          resolvedMethod = mapRazorpayMethod(rzpPayment.method, resolvedMethod);
          detailPatch.methodRaw = rzpPayment.method || '';
          detailPatch.vpa = rzpPayment.vpa || '';
          detailPatch.bank = rzpPayment.bank || '';
          detailPatch.cardLast4 = rzpPayment.card?.last4 || '';
          detailPatch.wallet = rzpPayment.wallet || '';
          detailPatch.accountLabel =
            rzpPayment.vpa ||
            rzpPayment.bank ||
            (rzpPayment.card?.last4 ? `Card •••• ${rzpPayment.card.last4}` : resolvedMethod);
        }
      }
    } catch (fetchErr) {
      // If cryptographic signature verified cleanly, record payment even if secondary metadata fetch had a transient timeout
      console.warn(`Razorpay secondary payment fetch notice: ${fetchErr.message}`);
    }

    // Atomic challan update prevents race-condition duplicate payment
    const updatedChallan = await Challan.findOneAndUpdate(
      { _id: challan._id, paymentStatus: 'Unpaid' },
      {
        $set: {
          lateFee: payment.lateFee,
          totalPayable: payment.totalAmount,
          paymentStatus: 'Paid',
          paidAt: new Date(),
        },
        $push: {
          statusHistory: {
            status: 'Paid',
            changedBy: req.user._id,
            remark: `Verified Razorpay payment ₹${payment.totalAmount} via ${resolvedMethod} (TXN: ${payment.transactionId}, RZP: ${razorpayPaymentId})`,
          },
        },
      },
      { new: true }
    );

    if (!updatedChallan) {
      return res.status(409).json({
        success: false,
        message: 'Challan was already paid in another request.',
      });
    }

    payment.status = 'Success';
    payment.paymentMethod = resolvedMethod;
    payment.razorpayPaymentId = razorpayPaymentId;
    payment.razorpaySignature = razorpaySignature;
    payment.paymentDetails = detailPatch;
    payment.failureReason = '';
    payment.paidAt = new Date();
    await payment.save();

    await createNotification({
      recipient: challan.citizen,
      title: 'Fine Payment Successful',
      message: `Payment of ₹${payment.totalAmount} for Challan ${challan.challanNumber} verified (Receipt: ${payment.receiptNumber}).`,
      type: 'success',
      relatedEntity: 'payment',
      relatedId: payment._id,
      link: '/citizen/payments',
    });

    await notifyUsersByRole(['finance'], {
      title: 'New Verified Payment Received',
      message: `₹${payment.totalAmount} paid for ${challan.challanNumber} (${resolvedMethod}).`,
      type: 'info',
      relatedEntity: 'payment',
      relatedId: payment._id,
      link: '/finance/payments',
    });

    await logAudit({
      req,
      action: 'PAYMENT_VERIFIED',
      entityType: 'Payment',
      entityId: payment._id,
      entityRef: payment.transactionId,
      details: `Verified ${payment.gateway} payment ${razorpayPaymentId} of ₹${payment.totalAmount} for ${challan.challanNumber}.`,
    });

    const populatedPayment = await Payment.findById(payment._id)
      .populate({
        path: 'challan',
        populate: { path: 'violationCategory', select: 'name code' },
      })
      .populate('citizen', 'name email phone');

    res.json({
      success: true,
      message: 'Razorpay payment verified and challan marked Paid.',
      payment: populatedPayment,
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

exports.handleRazorpayWebhook = async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const { webhookConfigured } = getRazorpayConfigStatus();
    if (!webhookConfigured) {
      return res.status(503).json({ success: false, message: 'Webhook secret not configured.' });
    }

    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body);
    if (!verifyWebhookSignature(rawBody, signature)) {
      return res.status(400).json({ success: false, message: 'Invalid webhook signature.' });
    }

    const event = req.body.event;
    const paymentEntity = req.body.payload?.payment?.entity;
    const refundEntity = req.body.payload?.refund?.entity;

    if (paymentEntity?.order_id) {
      const payment = await Payment.findOne({ razorpayOrderId: paymentEntity.order_id });
      if (payment && !['Success', 'Paid'].includes(payment.status)) {
        if (event === 'payment.captured' || event === 'order.paid') {
          const expectedPaise = Math.round(payment.totalAmount * 100);
          if (
            paymentEntity.amount !== undefined &&
            Number(paymentEntity.amount) !== expectedPaise
          ) {
            await logAudit({
              req,
              action: 'WEBHOOK_AMOUNT_MISMATCH',
              entityType: 'Payment',
              entityId: payment._id,
              entityRef: payment.transactionId,
              details: `Webhook amount mismatch: expected ${expectedPaise}, received ${paymentEntity.amount}.`,
            });
            return res.status(400).json({
              success: false,
              message: 'Webhook captured amount does not match expected challan total.',
            });
          }

          const resolvedMethod = mapRazorpayMethod(paymentEntity.method, payment.paymentMethod);
          payment.status = 'Success';
          payment.paymentMethod = resolvedMethod;
          payment.razorpayPaymentId = paymentEntity.id || payment.razorpayPaymentId;
          payment.razorpaySignature = signature;
          payment.paymentDetails = {
            ...payment.paymentDetails?.toObject?.(),
            methodRaw: paymentEntity.method || '',
            vpa: paymentEntity.vpa || '',
            bank: paymentEntity.bank || '',
            cardLast4: paymentEntity.card?.last4 || '',
            wallet: paymentEntity.wallet || '',
          };
          payment.failureReason = '';
          payment.paidAt = new Date();
          await payment.save();

          await Challan.findOneAndUpdate(
            { _id: payment.challan, paymentStatus: 'Unpaid' },
            {
              $set: {
                lateFee: payment.lateFee,
                totalPayable: payment.totalAmount,
                paymentStatus: 'Paid',
                paidAt: new Date(),
              },
              $push: {
                statusHistory: {
                  status: 'Paid',
                  remark: `Verified Razorpay webhook payment ₹${payment.totalAmount} (TXN: ${payment.transactionId})`,
                },
              },
            }
          );

          await createNotification({
            recipient: payment.citizen,
            title: 'Fine Payment Confirmed',
            message: `Razorpay confirmed payment of ₹${payment.totalAmount} (Receipt: ${payment.receiptNumber}).`,
            type: 'success',
            relatedEntity: 'payment',
            relatedId: payment._id,
            link: '/citizen/payments',
          });
        } else if (event === 'payment.failed') {
          payment.status = 'Failed';
          payment.razorpayPaymentId = paymentEntity.id || payment.razorpayPaymentId;
          payment.failureReason =
            paymentEntity.error_description ||
            paymentEntity.error_reason ||
            'Payment failed at Razorpay gateway.';
          await payment.save();
        }
      }
    }

    if (event === 'refund.processed' && refundEntity?.payment_id) {
      const payment = await Payment.findOne({ razorpayPaymentId: refundEntity.payment_id });
      if (payment) {
        payment.status = 'Refunded';
        await payment.save();
        await Challan.findByIdAndUpdate(payment.challan, { paymentStatus: 'Refunded' });
        await Refund.findOneAndUpdate(
          { payment: payment._id, status: { $in: ['Approved', 'Processed'] } },
          { $set: { status: 'Processed', refundReferenceId: refundEntity.id, processedAt: new Date() } }
        );
      }
    }

    res.json({ received: true });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPayments = async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === 'citizen') {
      filter.citizen = req.user._id;
    }
    if (req.query.status) filter.status = req.query.status;
    if (req.query.method) filter.paymentMethod = req.query.method;

    const { page = 1, limit = 50 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const [payments, total] = await Promise.all([
      Payment.find(filter)
        .populate({
          path: 'challan',
          select: 'challanNumber vehicleNumber violationDate location paymentStatus',
          populate: { path: 'violationCategory', select: 'name code' },
        })
        .populate('citizen', 'name email phone')
        .populate('verifiedBy', 'name badgeNumber')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Payment.countDocuments(filter),
    ]);

    res.json({
      success: true,
      payments,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.exportPaymentsCsv = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    const payments = await Payment.find(filter)
      .populate('challan', 'challanNumber vehicleNumber')
      .populate('citizen', 'name email')
      .sort({ createdAt: -1 })
      .limit(2000);

    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Transaction ID',
      'Receipt Number',
      'Challan Number',
      'Vehicle Number',
      'Fine Amount',
      'Late Fee',
      'Total Amount',
      'Method',
      'Gateway',
      'Status',
      'Citizen',
      'Paid At',
    ];
    const rows = payments.map((p) =>
      [
        p.transactionId,
        p.receiptNumber,
        p.challan?.challanNumber || '',
        p.challan?.vehicleNumber || '',
        p.fineAmount,
        p.lateFee,
        p.totalAmount,
        p.paymentMethod,
        p.gateway || '',
        p.status,
        p.citizen?.name || '',
        p.paidAt ? new Date(p.paidAt).toISOString() : '',
      ]
        .map(escapeCsv)
        .join(',')
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="trafficguard-payments.csv"');
    res.send([headers.join(','), ...rows].join('\n'));
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPaymentById = async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate({
        path: 'challan',
        populate: [
          { path: 'violationCategory', select: 'name code' },
          { path: 'region', select: 'name district state' },
        ],
      })
      .populate('citizen', 'name email phone address city state')
      .populate('verifiedBy', 'name badgeNumber');

    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found.' });
    }

    if (
      req.user.role === 'citizen' &&
      payment.citizen._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    res.json({ success: true, payment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.downloadReceiptPdf = async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate({
        path: 'challan',
        populate: { path: 'violationCategory', select: 'name code' },
      })
      .populate('citizen', 'name email phone');

    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found.' });
    }

    if (
      req.user.role === 'citizen' &&
      payment.citizen._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    streamPaymentReceiptPdf(res, payment.toObject());
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.verifyPayment = async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment not found.' });
    }

    payment.verifiedBy = req.user._id;
    payment.verifiedAt = new Date();
    await payment.save();

    await logAudit({
      req,
      action: 'PAYMENT_FINANCE_VERIFIED',
      entityType: 'Payment',
      entityId: payment._id,
      entityRef: payment.transactionId,
      details: `Finance staff verified transaction ${payment.transactionId}.`,
    });

    res.json({
      success: true,
      message: 'Payment transaction verified by finance staff.',
      payment,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
