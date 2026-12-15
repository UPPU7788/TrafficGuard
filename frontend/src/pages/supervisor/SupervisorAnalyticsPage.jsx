import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Sparkles, MapPin } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import ViolationMap from '../../components/ViolationMap';
import api from '../../services/api';

const COLORS = ['#2563EB', '#16A34A', '#F59E0B', '#DC2626', '#6366F1', '#0EA5E9'];

export default function SupervisorAnalyticsPage() {
  const [analytics, setAnalytics] = useState(null);
  const [aiInsights, setAiInsights] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/admin/analytics'),
      api.get('/ai/analytics').catch(() => ({ data: null })),
    ])
      .then(([adminRes, aiRes]) => {
        setAnalytics(adminRes.data);
        setAiInsights(aiRes.data);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <DashboardLayout title="Regional Analytics">
        <LoadingSkeleton cards={4} rows={4} />
      </DashboardLayout>
    );
  }

  const charts = analytics?.charts || {};
  const hotspotMarkers = (aiInsights?.hotspotClusters || []).map((c) => ({
    latitude: c.latitude,
    longitude: c.longitude,
    popup: `Hotspot #${c.clusterId}: ${c.incidentCount} incidents (${c.topCategory})`,
  }));

  return (
    <DashboardLayout
      title="Traffic Violation Analytics"
      subtitle="Regional statistics, category breakdowns, AI hotspot clustering, and monthly trends"
    >
      {aiInsights && (
        <div className="card p-6 mb-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#14213D] flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#F97316]" /> AI Trend &amp; Hotspot Intelligence
              </h2>
              <p className="text-xs text-slate-500">
                Engine: {aiInsights.engine} • Analyzed {aiInsights.totalAnalyzed} violation records
              </p>
            </div>
            <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-2 text-xs">
              <span className="text-slate-600">Next Month Projected Reports: </span>
              <span className="font-extrabold text-[#2563EB]">{aiInsights.nextMonthForecast ?? 0}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">
                Frequently Reported Locations
              </h3>
              <div className="space-y-2 text-xs">
                {(aiInsights.frequentLocations || []).map((loc, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-[#F4F7FB] px-3 py-2"
                  >
                    <span className="font-semibold text-[#14213D] flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#F97316]" /> {loc.location} ({loc.region})
                    </span>
                    <span className="font-bold text-[#2563EB]">{loc.reportCount} reports</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              {hotspotMarkers.length > 0 && (
                <ViolationMap
                  markers={hotspotMarkers}
                  height="220px"
                  label="AI Violation Hotspot Clusters (OpenStreetMap)"
                />
              )}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="text-sm font-bold text-[#14213D] mb-4">Violations by Region</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.regionalStats || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6">
          <h2 className="text-sm font-bold text-[#14213D] mb-4">Report Status Breakdown</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.reportStatusDistribution || []}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  label
                >
                  {(charts.reportStatusDistribution || []).map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6 lg:col-span-2">
          <h2 className="text-sm font-bold text-[#14213D] mb-4">Violation Category Distribution</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.categoryDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#14213D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
