import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Clock,
  Receipt,
  MapPin,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import EvidencePreview from '../../components/EvidencePreview';
import ViolationMap from '../../components/ViolationMap';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters';

export default function OfficerReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [report, setReport] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [remarks, setRemarks] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [infoRequest, setInfoRequest] = useState('');
  const [fineDesc, setFineDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadDetails = async () => {
    setLoading(true);
    try {
      const [repRes, schedRes] = await Promise.all([
        api.get(`/reports/${id}`),
        api.get('/admin/fine-schedules'),
      ]);
      const rep = repRes.data.report;
      setReport(rep);
      setRemarks(rep.officerRemarks || '');
      const matchedSched = (schedRes.data.schedules || []).find(
        (s) => s.violationCategory?._id === rep.violationCategory?._id
      );
      setSchedule(matchedSched || null);
      setFineDesc(`E-Challan issued for ${rep.violationCategory?.name} at ${rep.location}.`);
    } catch {
      toast.error('Failed to load report for review.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetails();
  }, [id]);

  const handleReviewAction = async (action) => {
    setSubmitting(true);
    try {
      await api.put(`/reports/${id}/review`, {
        action,
        remarks,
        rejectionReason,
        additionalInfoRequest: infoRequest,
      });
      toast.success('Report review updated.');
      loadDetails();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateChallan = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await api.post('/challans', {
        reportId: report._id,
        description: fineDesc,
      });
      toast.success(`Challan ${data.challan.challanNumber} generated and citizen notified!`);
      navigate('/officer/fines');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate challan.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Review Violation Report">
        <LoadingSkeleton rows={6} />
      </DashboardLayout>
    );
  }

  if (!report) {
    return (
      <DashboardLayout title="Report Not Found">
        <Link to="/officer/reports" className="btn-primary">Back to Queue</Link>
      </DashboardLayout>
    );
  }

  const canReview = !['Approved', 'Rejected', 'Fine Generated'].includes(report.status);

  return (
    <DashboardLayout
      title={`Review ${report.reportNumber}`}
      subtitle={`Vehicle ${report.vehicleNumber} • ${report.violationCategory?.name}`}
    >
      <div className="mb-4">
        <Link to="/officer/reports" className="btn-secondary text-xs">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Assigned Reports
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Incident & Vehicle Summary */}
          <div className="card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-extrabold text-[#14213D]">{report.reportNumber}</h2>
                <p className="text-xs text-slate-500">
                  Submitted by {report.citizen?.name} ({report.citizen?.phone})
                </p>
              </div>
              <StatusBadge status={report.status} />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
              <div>
                <span className="text-slate-400 font-semibold uppercase">Vehicle Registration</span>
                <p className="mt-1 font-bold text-[#14213D]">
                  {report.vehicleNumber} ({report.vehicleType})
                </p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold uppercase">Violation Category</span>
                <p className="mt-1 font-bold text-[#DC2626]">{report.violationCategory?.name}</p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold uppercase">Violation Date &amp; Time</span>
                <p className="mt-1 font-semibold">
                  {formatDate(report.violationDate)} at {report.violationTime}
                </p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold uppercase">Location &amp; Zone</span>
                <p className="mt-1 font-semibold flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#2563EB]" />
                  {report.location}, {report.district}
                </p>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-400 font-semibold uppercase">Citizen Description</span>
                <p className="mt-1 rounded-xl bg-[#F4F7FB] p-3.5 text-slate-700">
                  {report.description}
                </p>
              </div>
              {report.additionalInfoResponse && (
                <div className="sm:col-span-2">
                  <span className="text-amber-600 font-semibold uppercase">Citizen Clarification Response</span>
                  <p className="mt-1 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-amber-900">
                    {report.additionalInfoResponse}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Evidence Preview */}
          <div className="card p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#14213D]">Uploaded Evidence Examination</h3>
            <EvidencePreview files={report.evidenceFiles} />

            {report.latitude && report.longitude && (
              <div className="pt-2 border-t border-slate-100">
                <ViolationMap
                  latitude={report.latitude}
                  longitude={report.longitude}
                  height="220px"
                  label="Incident GPS Location (OpenStreetMap)"
                />
              </div>
            )}

            {report.aiSuggestions && (report.aiSuggestions.anprPlate || report.aiSuggestions.suggestedConditions?.length > 0) && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 text-xs space-y-1.5">
                <p className="font-bold text-[#14213D] flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-[#F97316]" /> AI Decision-Support Advisory
                </p>
                {report.aiSuggestions.anprPlate && (
                  <p>
                    ANPR Suggested Plate: <span className="font-bold">{report.aiSuggestions.anprPlate}</span> (
                    {Math.round((report.aiSuggestions.anprConfidence || 0) * 100)}% confidence)
                  </p>
                )}
                {(report.aiSuggestions.suggestedConditions || []).map((c, idx) => (
                  <p key={idx} className="text-slate-700">
                    • {c.condition} — {c.rationale}
                  </p>
                ))}
                <p className="text-[11px] text-slate-500 italic">
                  Advisory only: Officer verification is mandatory before approval or challan generation.
                </p>
              </div>
            )}
          </div>

          {/* Fine Creation Interface (Unlocked once Approved) */}
          {report.status === 'Approved' && (
            <form onSubmit={handleGenerateChallan} className="card border-t-4 border-t-[#16A34A] p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Receipt className="h-5 w-5 text-[#16A34A]" />
                <div>
                  <h3 className="text-base font-bold text-[#14213D]">Create Fine &amp; Generate E-Challan</h3>
                  <p className="text-xs text-slate-500">
                    Fine schedule automatically loaded from Administrator configuration
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 rounded-xl bg-[#F4F7FB] p-4 text-xs">
                <div>
                  <span className="text-slate-400">Vehicle Number</span>
                  <p className="font-bold text-[#14213D] mt-0.5">{report.vehicleNumber}</p>
                </div>
                <div>
                  <span className="text-slate-400">Violation Category</span>
                  <p className="font-bold text-[#14213D] mt-0.5">{report.violationCategory?.name}</p>
                </div>
                <div>
                  <span className="text-slate-400">Scheduled Fine Amount</span>
                  <p className="font-extrabold text-[#2563EB] text-base mt-0.5">
                    {schedule ? formatCurrency(schedule.baseFineAmount) : 'Schedule Missing'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Issue Date</span>
                  <p className="font-semibold mt-0.5">{dayjs().format('DD MMM YYYY')}</p>
                </div>
                <div>
                  <span className="text-slate-400">Due Date</span>
                  <p className="font-semibold mt-0.5">
                    {dayjs().add(schedule?.dueDays || 15, 'day').format('DD MMM YYYY')} ({schedule?.dueDays || 15} days)
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Late Fee Rule</span>
                  <p className="font-semibold mt-0.5">
                    {formatCurrency(schedule?.lateFeePerDay || 50)}/day (max {formatCurrency(schedule?.maxLateFee || 2000)})
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fine / Challan Description
                </label>
                <textarea
                  rows={2}
                  required
                  className="input-field"
                  value={fineDesc}
                  onChange={(e) => setFineDesc(e.target.value)}
                />
              </div>

              <button type="submit" disabled={submitting || !schedule} className="btn-success w-full py-3">
                <Receipt className="h-4 w-4" />
                {submitting ? 'Generating Challan...' : 'Generate Official E-Challan'}
              </button>
            </form>
          )}
        </div>

        {/* Officer Decision Panel */}
        <div className="space-y-6">
          <div className="card p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#14213D] border-b border-slate-100 pb-3">
              Officer Verification Actions
            </h3>

            {!canReview ? (
              <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
                This report is finalized as <span className="font-bold text-[#14213D]">{report.status}</span>.
                {report.status === 'Approved' && ' Use the Generate E-Challan panel to issue the fine.'}
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Internal Officer Remarks
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Notes about evidence clarity, plate visibility..."
                    className="input-field"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {report.status === 'Submitted' && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleReviewAction('under_review')}
                      className="btn-secondary w-full"
                    >
                      <Clock className="h-4 w-4 text-amber-600" /> Mark Under Review
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleReviewAction('approve')}
                    className="btn-success w-full"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Approve &amp; Validate Report
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleReviewAction('escalate')}
                    className="btn-secondary w-full text-xs text-purple-700 border-purple-200 hover:bg-purple-50"
                  >
                    <AlertTriangle className="h-4 w-4" /> Escalate to Supervisor
                  </button>
                </div>

                <div className="border-t border-slate-100 pt-3 space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Request Additional Information
                  </label>
                  <input
                    type="text"
                    placeholder="Specify what extra proof is needed..."
                    className="input-field"
                    value={infoRequest}
                    onChange={(e) => setInfoRequest(e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleReviewAction('request_info')}
                    className="btn-secondary w-full text-amber-700 border-amber-200 hover:bg-amber-50"
                  >
                    <HelpCircle className="h-4 w-4" /> Request Info from Citizen
                  </button>
                </div>

                <div className="border-t border-slate-100 pt-3 space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Reject Report (Reason Mandatory)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Unclear plate, insufficient evidence..."
                    className="input-field"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleReviewAction('reject')}
                    className="btn-danger w-full"
                  >
                    <XCircle className="h-4 w-4" /> Reject Report
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="card p-6">
            <h3 className="text-sm font-bold text-[#14213D] mb-4">Audit Timeline</h3>
            <ol className="relative border-l border-slate-200 ml-2 space-y-4 text-xs">
              {(report.statusHistory || []).map((h, i) => (
                <li key={i} className="ml-4">
                  <span className="absolute -left-1.5 mt-1 h-3 w-3 rounded-full bg-[#2563EB] border-2 border-white" />
                  <p className="font-bold text-[#14213D]">{h.status}</p>
                  <p className="text-slate-600">{h.remark}</p>
                  <p className="text-[10px] text-slate-400">{formatDateTime(h.changedAt)}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
