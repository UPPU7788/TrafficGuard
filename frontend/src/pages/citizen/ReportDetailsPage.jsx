import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Clock, MapPin, UserCheck, Send, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import Breadcrumbs from '../../components/Breadcrumbs';
import StatusBadge from '../../components/StatusBadge';
import EvidencePreview from '../../components/EvidencePreview';
import FileUploadZone from '../../components/FileUploadZone';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import api from '../../services/api';
import { formatDate, formatDateTime } from '../../utils/formatters';

export default function ReportDetailsPage() {
  const { id } = useParams();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [infoText, setInfoText] = useState('');
  const [extraFiles, setExtraFiles] = useState([]);
  const [sendingInfo, setSendingInfo] = useState(false);

  const loadReport = async () => {
    try {
      const { data } = await api.get(`/reports/${id}`);
      setReport(data.report);
    } catch {
      toast.error('Failed to load report details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [id]);

  const handleAdditionalInfoSubmit = async (e) => {
    e.preventDefault();
    setSendingInfo(true);
    try {
      const formData = new FormData();
      formData.append('response', infoText);
      extraFiles.forEach((f) => formData.append('evidence', f));

      await api.post(`/reports/${id}/additional-info`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Additional information sent to officer.');
      setInfoText('');
      setExtraFiles([]);
      loadReport();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit additional information.');
    } finally {
      setSendingInfo(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Report Details">
        <LoadingSkeleton rows={6} />
      </DashboardLayout>
    );
  }

  if (!report) {
    return (
      <DashboardLayout title="Report Not Found">
        <div className="card p-8 text-center">
          <p className="text-sm text-slate-600">Report could not be found.</p>
          <Link to="/citizen/reports" className="btn-primary mt-4">Back to My Reports</Link>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title={`Report ${report.reportNumber}`}
      subtitle={`Submitted on ${formatDateTime(report.createdAt)}`}
    >
      <Breadcrumbs
        items={[
          { label: 'Citizen Dashboard', to: '/citizen/dashboard' },
          { label: 'My Reports', to: '/citizen/reports' },
          { label: report.reportNumber },
        ]}
      />

      <div className="mb-4">
        <Link to="/citizen/reports" className="btn-secondary text-xs">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Reports
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Core Info */}
          <div className="card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-extrabold text-[#14213D]">{report.reportNumber}</h2>
                <p className="text-xs text-slate-500">
                  {report.violationCategory?.name} • {report.vehicleNumber} ({report.vehicleType})
                </p>
              </div>
              <StatusBadge status={report.status} />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
              <div>
                <span className="text-slate-400 font-semibold uppercase">Violation Date &amp; Time</span>
                <p className="mt-1 font-bold text-[#14213D]">
                  {formatDate(report.violationDate)} at {report.violationTime}
                </p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold uppercase">Region / District</span>
                <p className="mt-1 font-bold text-[#14213D] flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#2563EB]" />
                  {report.region?.name || report.district}, {report.state}
                </p>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-400 font-semibold uppercase">Exact Location</span>
                <p className="mt-1 font-semibold text-slate-800">{report.location}</p>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-400 font-semibold uppercase">Description</span>
                <p className="mt-1 text-slate-700 leading-relaxed">{report.description}</p>
              </div>
            </div>

            {report.rejectionReason && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
                <p className="font-bold">Officer Rejection Reason:</p>
                <p className="mt-1">{report.rejectionReason}</p>
              </div>
            )}

            {report.officerRemarks && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
                <p className="font-bold text-[#14213D]">Officer Review Remarks:</p>
                <p className="mt-1">{report.officerRemarks}</p>
              </div>
            )}
          </div>

          {/* Additional Info Form if requested */}
          {report.status === 'Additional Information Required' && (
            <form onSubmit={handleAdditionalInfoSubmit} className="card border-l-4 border-l-[#F59E0B] p-6 space-y-4">
              <div className="flex items-start gap-2.5 text-amber-800">
                <AlertTriangle className="h-5 w-5 shrink-0 text-[#F59E0B]" />
                <div>
                  <h3 className="text-sm font-bold">Officer Requested Additional Information</h3>
                  <p className="mt-1 text-xs">{report.additionalInfoRequest}</p>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Your Clarification *</label>
                <textarea
                  rows={3}
                  required
                  className="input-field"
                  placeholder="Provide clarification or vehicle plate details..."
                  value={infoText}
                  onChange={(e) => setInfoText(e.target.value)}
                />
              </div>
              <FileUploadZone
                files={extraFiles}
                onChange={setExtraFiles}
                label="Upload Additional Evidence (Optional)"
              />
              <button type="submit" disabled={sendingInfo} className="btn-primary">
                <Send className="h-4 w-4" /> {sendingInfo ? 'Sending...' : 'Submit Clarification'}
              </button>
            </form>
          )}

          {/* Evidence Preview */}
          <div className="card p-6">
            <h3 className="text-sm font-bold text-[#14213D] mb-4">Uploaded Evidence</h3>
            <EvidencePreview files={report.evidenceFiles} />
          </div>
        </div>

        {/* Status Tracking Timeline & Officer */}
        <div className="space-y-6">
          <div className="card p-6">
            <h3 className="text-sm font-bold text-[#14213D] mb-3 flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[#2563EB]" /> Assigned Officer
            </h3>
            {report.assignedOfficer ? (
              <div className="text-xs space-y-1">
                <p className="font-bold text-[#14213D]">{report.assignedOfficer.name}</p>
                <p className="text-slate-500">Badge: {report.assignedOfficer.badgeNumber}</p>
                <p className="text-slate-500">{report.assignedOfficer.email}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-400">Pending officer assignment</p>
            )}
          </div>

          <div className="card p-6">
            <h3 className="text-sm font-bold text-[#14213D] mb-4 flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#2563EB]" /> Status Tracking Timeline
            </h3>
            <ol className="relative border-l border-slate-200 ml-2 space-y-5">
              {(report.statusHistory || []).map((item, idx) => (
                <li key={idx} className="ml-4">
                  <span className="absolute -left-1.5 mt-1 h-3 w-3 rounded-full border-2 border-white bg-[#2563EB]" />
                  <p className="text-xs font-bold text-[#14213D]">{item.status}</p>
                  {item.remark && <p className="mt-0.5 text-[11px] text-slate-600">{item.remark}</p>}
                  <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(item.changedAt)}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
