import { ShieldCheck } from 'lucide-react';

export default function BrandLogo({ darkText = true, compact = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#14213D] text-white shadow-md shadow-blue-900/20">
        <ShieldCheck className="h-5 w-5" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className={`text-lg font-extrabold tracking-tight ${darkText ? 'text-[#14213D]' : 'text-white'}`}>
            Traffic<span className="text-[#2563EB]">Guard</span>
          </div>
          <div className={`text-[10px] font-semibold uppercase tracking-wider ${darkText ? 'text-slate-500' : 'text-slate-300'}`}>
            E-Enforcement Portal
          </div>
        </div>
      )}
    </div>
  );
}
