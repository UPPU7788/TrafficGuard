export default function StatCard({ title, value, subtitle, icon: Icon, tone = 'blue', onClick }) {
  const toneStyles = {
    blue: 'bg-blue-50 text-[#2563EB]',
    navy: 'bg-slate-100 text-[#14213D]',
    green: 'bg-emerald-50 text-[#16A34A]',
    amber: 'bg-amber-50 text-[#F59E0B]',
    red: 'bg-red-50 text-[#DC2626]',
    purple: 'bg-purple-50 text-purple-600',
  };

  return (
    <div
      onClick={onClick}
      className={`card p-5 transition-all duration-200 ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-elevated' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-extrabold text-[#14213D]">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${toneStyles[tone] || toneStyles.blue}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
