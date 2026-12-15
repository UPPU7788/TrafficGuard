import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FileWarning, Send, ArrowRight, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import DashboardLayout from '../../layouts/DashboardLayout';
import Breadcrumbs from '../../components/Breadcrumbs';
import FileUploadZone from '../../components/FileUploadZone';
import ViolationMap from '../../components/ViolationMap';
import api from '../../services/api';

const VEHICLE_TYPES = [
  'Two-Wheeler',
  'Three-Wheeler',
  'Four-Wheeler (Car)',
  'Commercial / Truck',
  'Bus',
  'Other',
];

export default function ReportViolationPage() {
  const [vehicles, setVehicles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [regions, setRegions] = useState([]);
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [submittedReport, setSubmittedReport] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null);

  const STRICT_MEDIA_TYPES = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'video/mp4',
    'video/webm',
    'video/quicktime',
  ];

  const [form, setForm] = useState({
    vehicleId: '',
    vehicleNumber: '',
    vehicleType: 'Four-Wheeler (Car)',
    violationCategory: '',
    violationDate: new Date().toISOString().split('T')[0],
    violationTime: '12:00',
    location: '',
    city: '',
    state: '',
    district: '',
    latitude: '16.5062',
    longitude: '80.6480',
    regionId: '',
    description: '',
  });

  useEffect(() => {
    Promise.all([
      api.get('/vehicles'),
      api.get('/admin/categories'),
      api.get('/admin/regions'),
    ]).then(([vRes, cRes, rRes]) => {
      setVehicles(vRes.data.vehicles || []);
      const cats = cRes.data.categories || [];
      setCategories(cats);
      const regs = rRes.data.regions || [];
      setRegions(regs);
      setForm((prev) => ({
        ...prev,
        violationCategory: cats[0]?._id || '',
        regionId: regs[0]?._id || '',
        state: regs[0]?.state || '',
        district: regs[0]?.district || '',
      }));
    });
  }, []);

  const handleVehicleSelect = (id) => {
    const found = vehicles.find((v) => v._id === id);
    if (found) {
      setForm((prev) => ({
        ...prev,
        vehicleId: found._id,
        vehicleNumber: found.registrationNumber,
        vehicleType: found.vehicleType,
      }));
    } else {
      setForm((prev) => ({ ...prev, vehicleId: '' }));
    }
  };

  const handleRegionSelect = (regionId) => {
    const reg = regions.find((r) => r._id === regionId);
    setForm((prev) => ({
      ...prev,
      regionId,
      state: reg ? reg.state : prev.state,
      district: reg ? reg.district : prev.district,
    }));
  };

  const handleRunAiScan = async () => {
    const firstImage = files.find((f) => f.type?.startsWith('image/'));
    if (!firstImage) {
      toast.error('Please upload at least one photo evidence first to run AI ANPR scan.');
      return;
    }
    setAiLoading(true);
    try {
      const anprForm = new FormData();
      anprForm.append('file', firstImage);
      if (form.vehicleNumber) anprForm.append('hintPlate', form.vehicleNumber);

      const detectForm = new FormData();
      detectForm.append('file', firstImage);
      const selectedCat = categories.find((c) => c._id === form.violationCategory);
      if (selectedCat) detectForm.append('reportedCategory', selectedCat.name);

      const dupForm = new FormData();
      dupForm.append('file', firstImage);

      const [anprRes, detectRes, dupRes] = await Promise.all([
        api.post('/ai/number-plate-recognition', anprForm, { headers: { 'Content-Type': 'multipart/form-data' } }),
        api.post('/ai/analyze-evidence', detectForm, { headers: { 'Content-Type': 'multipart/form-data' } }),
        api.post('/ai/duplicate-evidence-check', dupForm, { headers: { 'Content-Type': 'multipart/form-data' } }),
      ]);

      const anpr = anprRes.data;
      const detect = detectRes.data;
      const dup = dupRes.data;
      setAiResult({ anpr, detect, dup });

      if (anpr.plateNumber && !form.vehicleNumber) {
        setForm((prev) => ({ ...prev, vehicleNumber: anpr.plateNumber }));
      }
      if (dup?.isDuplicate) {
        toast.warning(dup.message);
      } else {
        toast.success('AI analysis complete! Review suggestions below (manual verification required).');
      }
    } catch {
      toast.error('AI analysis service unavailable. You can still submit normally.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setUploadError('');

    if (!form.vehicleNumber.trim() || !form.violationCategory || !form.location.trim()) {
      toast.error('Please fill all required fields.');
      return;
    }

    if (!files || files.length === 0) {
      const msg =
        'Mandatory evidence required: please upload at least one photo or video of the traffic violation.';
      setUploadError(msg);
      toast.error(msg);
      return;
    }

    const hasValidMedia = files.some(
      (f) => STRICT_MEDIA_TYPES.includes(f.type) && f.size > 0 && f.size <= 15 * 1024 * 1024
    );
    if (!hasValidMedia) {
      const msg =
        'Please attach at least one valid photo (JPG, PNG, WEBP) or video (MP4, WEBM, MOV) under 15MB.';
      setUploadError(msg);
      toast.error(msg);
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([key, val]) => {
        if (val !== undefined && val !== '') formData.append(key, val);
      });
      if (aiResult) {
        formData.append(
          'aiSuggestions',
          JSON.stringify({
            anprPlate: aiResult.anpr?.plateNumber || '',
            anprConfidence: aiResult.anpr?.confidence || 0,
            anprEngine: aiResult.anpr?.engine || '',
            detectedObjects: aiResult.detect?.detectedObjects || [],
            suggestedConditions: aiResult.detect?.suggestedConditions || [],
            analyzedAt: new Date().toISOString(),
          })
        );
      }
      files.forEach((f) => formData.append('evidence', f));

      const { data } = await api.post('/reports', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgress(pct);
          }
        },
      });

      setSubmittedReport(data.report);
      toast.success(`Report ${data.report.reportNumber} submitted!`);
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to submit violation report.';
      setUploadError(errMsg);
      toast.error(errMsg);
    } finally {
      setSubmitting(false);
      setUploadProgress(0);
    }
  };

  if (submittedReport) {
    return (
      <DashboardLayout title="Violation Report Submitted" subtitle="Confirmation & tracking reference">
        <div className="mx-auto max-w-xl card p-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-[#16A34A]">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h2 className="mt-4 text-2xl font-extrabold text-[#14213D]">Report Logged Successfully</h2>
          <p className="mt-2 text-sm text-slate-600">
            Your traffic violation report has been assigned to the regional traffic office for review.
          </p>

          <div className="mt-6 rounded-xl border border-slate-200 bg-[#F4F7FB] p-4 text-left text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500">Report Reference Number</span>
              <span className="font-extrabold text-[#2563EB]">{submittedReport.reportNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Vehicle Number</span>
              <span className="font-bold text-[#14213D]">{submittedReport.vehicleNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Category</span>
              <span className="font-semibold">{submittedReport.violationCategory?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Assigned Region</span>
              <span className="font-semibold">{submittedReport.region?.name || 'Central Queue'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Assigned Officer</span>
              <span className="font-semibold">
                {submittedReport.assignedOfficer?.name || 'Pending Assignment'}
              </span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to={`/citizen/reports/${submittedReport._id}`} className="btn-primary">
              Track Report Status <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setSubmittedReport(null);
                setFiles([]);
                setForm((p) => ({ ...p, vehicleNumber: '', location: '', description: '' }));
              }}
              className="btn-secondary"
            >
              Submit Another Report
            </button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Report a Traffic Violation"
      subtitle="Submit photographic or video evidence for official officer verification"
    >
      <Breadcrumbs
        items={[
          { label: 'Citizen Dashboard', to: '/citizen/dashboard' },
          { label: 'Report Violation' },
        ]}
      />

      <form onSubmit={handleSubmit} className="mx-auto max-w-4xl card p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <FileWarning className="h-5 w-5 text-[#2563EB]" />
          <div>
            <h2 className="text-base font-bold text-[#14213D]">Violation Incident Details</h2>
            <p className="text-xs text-slate-500">Provide accurate vehicle, location, and evidence details</p>
          </div>
        </div>

        {/* Optional registered vehicle picker */}
        {vehicles.length > 0 && (
          <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
            <label className="block text-xs font-bold text-[#14213D] mb-1.5">
              Quick-Fill from My Registered Vehicles (Optional)
            </label>
            <select
              className="input-field"
              value={form.vehicleId}
              onChange={(e) => handleVehicleSelect(e.target.value)}
            >
              <option value="">-- Enter violating vehicle manually --</option>
              {vehicles.map((v) => (
                <option key={v._id} value={v._id}>
                  {v.registrationNumber} — {v.brand} {v.model} ({v.vehicleType})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Vehicle Registration Number *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. AP16TG4821"
              className="input-field uppercase"
              value={form.vehicleNumber}
              onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value.toUpperCase() })}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Vehicle Type *</label>
            <select
              required
              className="input-field"
              value={form.vehicleType}
              onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
            >
              {VEHICLE_TYPES.map((vt) => (
                <option key={vt} value={vt}>{vt}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Violation Category *
            </label>
            <select
              required
              className="input-field"
              value={form.violationCategory}
              onChange={(e) => setForm({ ...form, violationCategory: e.target.value })}
            >
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>{cat.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                required
                className="input-field"
                value={form.violationDate}
                onChange={(e) => setForm({ ...form, violationDate: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Time *</label>
              <input
                type="time"
                required
                className="input-field"
                value={form.violationTime}
                onChange={(e) => setForm({ ...form, violationTime: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Enforcement Region *
            </label>
            <select
              className="input-field"
              value={form.regionId}
              onChange={(e) => handleRegionSelect(e.target.value)}
            >
              {regions.map((reg) => (
                <option key={reg._id} value={reg._id}>
                  {reg.name} ({reg.district}, {reg.state})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:col-span-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
              <input
                type="text"
                className="input-field"
                placeholder="Vijayawada"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">State *</label>
              <input
                type="text"
                required
                className="input-field"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">District *</label>
              <input
                type="text"
                required
                className="input-field"
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
              />
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Exact Location / Junction / Landmark *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Benz Circle Junction near MG Road"
              className="input-field"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </div>

          <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-[#F4F7FB] p-4">
            <ViolationMap
              interactive
              latitude={form.latitude}
              longitude={form.longitude}
              label="Pin Incident Coordinates (OpenStreetMap)"
              onLocationSelect={(lat, lng) =>
                setForm((prev) => ({ ...prev, latitude: String(lat), longitude: String(lng) }))
              }
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description of Violation *
            </label>
            <textarea
              rows={3}
              required
              placeholder="Describe what happened clearly (lane direction, signal state, visible details)..."
              className="input-field"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </div>

        <FileUploadZone
          files={files}
          onChange={(nextFiles) => {
            setUploadError('');
            setFiles(nextFiles);
          }}
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
          allowedMimeTypes={STRICT_MEDIA_TYPES}
          maxSizeMB={15}
          required
          label="Photographic & Video Evidence (Compulsory — at least 1 photo or video)"
          hint="JPG, PNG, WEBP images or MP4/WEBM/MOV videos (Max 15MB each, up to 5 files)"
        />

        {uploadError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {uploadError}
          </div>
        )}

        {submitting && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#14213D]">
              <span>Uploading evidence securely...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-[#2563EB] transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* AI ANPR & Advisory Decision-Support Panel */}
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#14213D] flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#F97316]" />
                AI Number Plate Recognition (ANPR) &amp; Scene Assist
              </p>
              <p className="text-[11px] text-slate-600">
                Optional decision-support scan to extract registration plate from uploaded photo.
              </p>
            </div>
            <button
              type="button"
              disabled={aiLoading || files.length === 0}
              onClick={handleRunAiScan}
              className="btn-secondary text-xs border-blue-300 text-[#2563EB]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {aiLoading ? 'Analyzing Evidence...' : 'Scan Plate & Scene with AI'}
            </button>
          </div>

          {aiResult && (
            <div className="rounded-lg border border-blue-200 bg-white p-3 text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-slate-500">Extracted Plate: </span>
                  <span className="font-extrabold text-[#14213D]">
                    {aiResult.anpr?.plateNumber || 'Not detected'}
                  </span>
                  {aiResult.anpr?.confidence > 0 && (
                    <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      {Math.round(aiResult.anpr.confidence * 100)}% confidence
                    </span>
                  )}
                </div>
                {aiResult.anpr?.plateNumber && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, vehicleNumber: aiResult.anpr.plateNumber }))
                    }
                    className="text-[11px] font-bold text-[#2563EB] hover:underline"
                  >
                    Use Suggested Plate
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                {aiResult.detect?.disclaimer || aiResult.anpr?.disclaimer}
              </p>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <Link to="/citizen/dashboard" className="btn-secondary">
            Cancel
          </Link>
          <button type="submit" disabled={submitting} className="btn-primary">
            <Send className="h-4 w-4" /> {submitting ? 'Submitting Report...' : 'Submit Violation Report'}
          </button>
        </div>
      </form>
    </DashboardLayout>
  );
}
