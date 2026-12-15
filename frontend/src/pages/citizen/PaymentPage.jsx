import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  CreditCard,
  Smartphone,
  Landmark,
  CheckCircle2,
  XCircle,
  Download,
  Printer,
  ArrowLeft,
  ShieldCheck,
  Lock,
  QrCode,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import Breadcrumbs from '../../components/Breadcrumbs';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters';
import { downloadProtectedBlob } from '../../utils/download';

const loadRazorpayScript = () =>
  new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

export default function PaymentPage() {
  const { challanId } = useParams();
  const [challan, setChallan] = useState(null);
  const [gatewayStatus, setGatewayStatus] = useState({ configured: true, mode: 'test' });
  const [loading, setLoading] = useState(true);
  const [method, setMethod] = useState('Razorpay');
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get(`/challans/${challanId}`),
      api.get('/payments/gateway-status').catch(() => ({ data: { configured: false, mode: 'unconfigured' } })),
    ])
      .then(([challanRes, gwRes]) => {
        setChallan(challanRes.data.challan);
        setGatewayStatus(gwRes.data || { configured: false, mode: 'unconfigured' });
      })
      .catch(() => toast.error('Unable to load challan for payment.'))
      .finally(() => setLoading(false));
  }, [challanId]);

  const buildRazorpayDisplayConfig = (selectedMethod) => {
    if (selectedMethod === 'UPI') {
      return {
        display: {
          sequence: ['block.upi', 'block.card', 'block.netbanking'],
          preferences: { show_default_blocks: true },
        },
      };
    }
    if (selectedMethod === 'Debit/Credit Card') {
      return {
        display: {
          sequence: ['block.card', 'block.upi', 'block.netbanking'],
          preferences: { show_default_blocks: true },
        },
      };
    }
    if (selectedMethod === 'Net Banking') {
      return {
        display: {
          sequence: ['block.netbanking', 'block.upi', 'block.card'],
          preferences: { show_default_blocks: true },
        },
      };
    }
    return undefined;
  };

  const initiateRazorpayCheckout = async () => {
    setProcessing(true);
    try {
      // 1. Load official Razorpay Checkout script before creating order
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded || !window.Razorpay) {
        toast.error(
          'Unable to load Razorpay Checkout SDK (checkout.razorpay.com). Check your internet connection and disable script blockers.'
        );
        setProcessing(false);
        return;
      }

      // 2. Always create real Razorpay order securely on Express backend
      const { data: orderRes } = await api.post('/payments/create-order', {
        challanId,
        paymentMethod: method,
      });
      const order = orderRes?.order;

      if (!order?.orderId || !order?.keyId) {
        console.error('[Razorpay Checkout] Invalid order payload from server:', orderRes);
        toast.error('Server failed to return a valid Razorpay Order ID.');
        setProcessing(false);
        return;
      }

      const displayConfig = buildRazorpayDisplayConfig(method);

      // 3. Open official Razorpay Checkout modal (UPI QR on desktop, UPI Intent on mobile, Cards, Netbanking)
      const options = {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: 'TrafficGuard E-Challan',
        description: `Traffic Fine Payment • ${challan.challanNumber}`,
        order_id: order.orderId,
        prefill: {
          name: order.prefill?.name || '',
          email: order.prefill?.email || '',
          contact: order.prefill?.contact || '',
        },
        notes: {
          challanNumber: challan.challanNumber,
          vehicleNumber: challan.vehicleNumber,
        },
        ...(displayConfig ? { config: displayConfig } : {}),
        handler: async (response) => {
          const razorpayOrderId = response?.razorpay_order_id;
          const razorpayPaymentId = response?.razorpay_payment_id;
          const razorpaySignature = response?.razorpay_signature;

          console.info('[Razorpay Checkout] Success callback fields:', {
            hasOrderId: Boolean(razorpayOrderId),
            hasPaymentId: Boolean(razorpayPaymentId),
            hasSignature: Boolean(razorpaySignature),
          });

          if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
            const msg =
              'Razorpay callback is missing payment verification credentials (order ID, payment ID, or signature).';
            console.error('[Razorpay Checkout] Incomplete response object:', response);
            setResult({
              success: false,
              payment: { transactionId: order.orderId, failureReason: msg },
              message: msg,
            });
            toast.error(msg);
            setProcessing(false);
            return;
          }

          try {
            const { data: verifyRes } = await api.post('/payments/verify', {
              paymentRecordId: order.paymentRecordId,
              razorpayOrderId,
              razorpayPaymentId,
              razorpaySignature,
              amountPaise: order.amount,
              paymentMethod: method,
            });
            setResult({
              success: verifyRes.success,
              payment: verifyRes.payment,
              message: verifyRes.message,
            });
            if (verifyRes.success && verifyRes.payment?.challan) {
              setChallan((prev) => ({ ...prev, ...verifyRes.payment.challan, paymentStatus: 'Paid' }));
            }
            toast.success('Razorpay payment verified cryptographically on backend!');
          } catch (err) {
            const msg = err.response?.data?.message || 'Backend HMAC signature verification failed.';
            console.error('[Razorpay Verification Error]:', msg);
            setResult({
              success: false,
              payment: { transactionId: order.orderId, failureReason: msg },
              message: msg,
            });
            toast.error(msg);
          } finally {
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: async () => {
            try {
              const { data: cancelRes } = await api.post('/payments/verify', {
                paymentRecordId: order.paymentRecordId,
                razorpayOrderId: order.orderId,
                failureOutcome: 'cancelled',
              });
              setResult({
                success: false,
                payment: cancelRes.payment,
                message: cancelRes.message,
              });
            } catch (cancelErr) {
              console.error('[Razorpay Cancel Log Error]:', cancelErr?.message);
            } finally {
              setProcessing(false);
              toast.error('Razorpay checkout closed before completion.');
            }
          },
        },
        theme: { color: '#14213D' },
      };

      const rzp = new window.Razorpay(options);

      rzp.on('payment.failed', async (failResp) => {
        try {
          const reason =
            failResp?.error?.description ||
            failResp?.error?.reason ||
            'Razorpay declined the transaction.';
          console.error('[Razorpay Payment Failed]:', {
            reason: failResp?.error?.reason,
            code: failResp?.error?.code,
            description: failResp?.error?.description,
          });
          const { data: failRes } = await api.post('/payments/verify', {
            paymentRecordId: order.paymentRecordId,
            razorpayOrderId: order.orderId,
            razorpayPaymentId: failResp?.error?.metadata?.payment_id || '',
            paymentMethod: method,
            failureOutcome: 'failed',
            failureReason: reason,
          });
          setResult({
            success: false,
            payment: failRes.payment,
            message: failRes.message || reason,
          });
          toast.error(reason);
        } catch (err) {
          console.error('[Razorpay Failure Record Error]:', err?.message);
          toast.error('Payment failed at Razorpay gateway.');
        } finally {
          setProcessing(false);
        }
      });

      rzp.open();
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to initialize Razorpay order.';
      console.error('[Razorpay Order Init Error]:', errMsg);
      toast.error(errMsg);
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Razorpay Test Mode Checkout">
        <LoadingSkeleton rows={5} />
      </DashboardLayout>
    );
  }

  if (!challan) {
    return (
      <DashboardLayout title="Challan Not Found">
        <div className="card p-8 text-center">
          <Link to="/citizen/challans" className="btn-primary">Back to My Challans</Link>
        </div>
      </DashboardLayout>
    );
  }

  if (result) {
    const p = result.payment;
    return (
      <DashboardLayout title="Payment Confirmation" subtitle="Verified gateway transaction & official receipt">
        <div className="mx-auto max-w-xl print-container card p-8 text-center">
          {result.success ? (
            <>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-[#16A34A]">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h2 className="mt-4 text-2xl font-extrabold text-[#14213D]">Payment Verified</h2>
              <p className="mt-1 text-xs text-slate-500">
                Server-side payment verification succeeded. Challan is now marked Paid.
              </p>

              <div className="mt-6 rounded-xl border border-slate-200 bg-[#F4F7FB] p-5 text-left text-xs space-y-2.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Transaction ID</span>
                  <span className="font-extrabold text-[#2563EB]">{p.transactionId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Receipt Number</span>
                  <span className="font-bold text-[#14213D]">{p.receiptNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Gateway</span>
                  <span className="font-semibold">{p.gateway || 'Razorpay Test Mode'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Order ID</span>
                  <span className="font-mono text-[11px]">{p.razorpayOrderId || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Razorpay Payment ID</span>
                  <span className="font-mono text-[11px]">{p.razorpayPaymentId || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Method</span>
                  <span className="font-semibold">{p.paymentMethod || 'Razorpay'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Status</span>
                  <span className="font-bold text-[#16A34A]">{p.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Challan Number</span>
                  <span className="font-semibold">{challan.challanNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Paid On</span>
                  <span className="font-semibold">{formatDateTime(p.paidAt)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2.5 text-sm">
                  <span className="font-bold text-[#14213D]">Total Paid</span>
                  <span className="font-extrabold text-[#16A34A]">{formatCurrency(p.totalAmount)}</span>
                </div>
              </div>

              <div className="no-print mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    downloadProtectedBlob(
                      `/payments/${p._id}/receipt-pdf`,
                      `TrafficGuard-Receipt-${p.receiptNumber}.pdf`
                    )
                  }
                  className="btn-secondary"
                >
                  <Download className="h-4 w-4" /> Download PDF Receipt
                </button>
                <button type="button" onClick={() => window.print()} className="btn-secondary">
                  <Printer className="h-4 w-4" /> Print
                </button>
                <Link to="/citizen/challans" className="btn-primary">
                  Back to My Challans
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-[#DC2626]">
                <XCircle className="h-9 w-9" />
              </div>
              <h2 className="mt-4 text-2xl font-extrabold text-[#14213D]">Payment Failed</h2>
              <p className="mt-2 text-xs text-slate-600">{p?.failureReason || result.message}</p>
              <p className="mt-2 text-xs text-slate-500">
                Attempt Reference: <span className="font-bold">{p?.transactionId}</span> • Challan remains{' '}
                <span className="font-bold text-amber-600">Unpaid</span>.
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <button type="button" onClick={() => setResult(null)} className="btn-primary">
                  Retry Payment
                </button>
                <Link to="/citizen/challans" className="btn-secondary">
                  Back to Challans
                </Link>
              </div>
            </>
          )}
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Pay E-Challan Fine"
      subtitle="Razorpay Test Mode Gateway — Server-side order creation & HMAC signature verification"
    >
      <Breadcrumbs
        items={[
          { label: 'Citizen Dashboard', to: '/citizen/dashboard' },
          { label: 'My Challans', to: '/citizen/challans' },
          { label: `Pay ${challan.challanNumber}` },
        ]}
      />

      <div className="mb-4">
        <Link to="/citizen/challans" className="btn-secondary text-xs">
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </Link>
      </div>

      <div className="mx-auto max-w-4xl grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card p-6 lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-[#14213D]">Razorpay Secure Checkout</h2>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                gatewayStatus.configured
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              {gatewayStatus.configured
                ? gatewayStatus.mode === 'live'
                  ? 'RAZORPAY LIVE MODE'
                  : 'RAZORPAY TEST MODE'
                : 'KEYS REQUIRED'}
            </span>
          </div>

          {!gatewayStatus.configured && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 space-y-1.5">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-600" /> Razorpay API Keys Not Configured
              </p>
              <p>
                Add <code className="font-mono font-semibold">RAZORPAY_KEY_ID</code> and{' '}
                <code className="font-mono font-semibold">RAZORPAY_KEY_SECRET</code> in{' '}
                <code className="font-mono">backend/.env</code> and restart the server to open the real
                Razorpay Checkout modal. Fake payments are disabled.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { id: 'Razorpay', label: 'All Methods', icon: ShieldCheck },
              { id: 'UPI', label: 'UPI QR / Apps', icon: QrCode },
              { id: 'Debit/Credit Card', label: 'Debit / Credit Card', icon: CreditCard },
              { id: 'Net Banking', label: 'Net Banking', icon: Landmark },
            ].map((item) => {
              const Icon = item.icon;
              const active = method === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMethod(item.id)}
                  className={`flex flex-col items-center gap-2 rounded-xl border p-3.5 text-center text-xs font-bold transition ${
                    active
                      ? 'border-[#2563EB] bg-blue-50 text-[#2563EB] shadow-sm'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#F4F7FB] p-4 text-xs text-slate-600 space-y-2">
            <p className="font-bold text-[#14213D] flex items-center gap-1.5">
              <Smartphone className="h-3.5 w-3.5 text-[#2563EB]" /> Supported Razorpay Checkout Methods
            </p>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                <strong>Desktop:</strong> Dynamic <strong>UPI QR Code</strong> scan, Debit/Credit Cards, and Net Banking inside Razorpay Checkout.
              </li>
              <li>
                <strong>Mobile:</strong> Direct <strong>UPI Intent</strong> apps (GPay, PhonePe, Paytm, BHIM) plus Cards, Net Banking &amp; QR where enabled.
              </li>
            </ul>
            <p className="pt-1 font-medium text-[#16A34A] flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5" /> Server-side order creation &amp; HMAC-SHA256 verification required before updating challan status.
            </p>
          </div>

          {challan.paymentStatus !== 'Unpaid' ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs font-semibold text-amber-800">
              This challan is currently marked as {challan.paymentStatus} and cannot be paid again.
            </div>
          ) : (
            <div className="flex flex-col gap-2.5 sm:flex-row pt-2">
              <button
                type="button"
                disabled={processing || !gatewayStatus.configured}
                onClick={initiateRazorpayCheckout}
                className="btn-success flex-1 py-3 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <ShieldCheck className="h-4 w-4" />
                {processing
                  ? 'Opening Razorpay Checkout...'
                  : `Pay ${formatCurrency(challan.totalPayable)} via Razorpay`}
              </button>
            </div>
          )}
        </div>

        <div className="card p-6 lg:col-span-5 h-fit space-y-4">
          <h3 className="text-sm font-bold text-[#14213D] border-b border-slate-100 pb-3">
            Challan Payment Summary
          </h3>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Challan ID</span>
              <span className="font-bold text-[#14213D]">{challan.challanNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Vehicle</span>
              <span className="font-semibold">{challan.vehicleNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Violation</span>
              <span className="font-semibold">{challan.violationCategory?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Due Date</span>
              <span className="font-semibold">{formatDate(challan.dueDate)}</span>
            </div>
            <div className="border-t border-slate-100 pt-2.5 flex justify-between">
              <span className="text-slate-500">Base Fine Amount</span>
              <span className="font-semibold">{formatCurrency(challan.fineAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Late Fee</span>
              <span className="font-semibold text-[#DC2626]">{formatCurrency(challan.lateFee)}</span>
            </div>
            <div className="border-t border-slate-200 pt-3 flex justify-between text-sm">
              <span className="font-extrabold text-[#14213D]">Total Payable</span>
              <span className="font-extrabold text-[#2563EB]">
                {formatCurrency(challan.totalPayable)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
