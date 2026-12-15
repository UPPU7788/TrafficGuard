import { ChevronRight, Home } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Breadcrumbs({ items = [] }) {
  return (
    <nav className="no-print mb-4 flex items-center gap-1.5 text-xs text-slate-500" aria-label="Breadcrumb">
      <Link to="/" className="inline-flex items-center hover:text-[#2563EB]">
        <Home className="h-3.5 w-3.5" />
      </Link>
      {items.map((item, idx) => (
        <div key={idx} className="flex items-center gap-1.5">
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          {item.to ? (
            <Link to={item.to} className="font-medium hover:text-[#2563EB]">
              {item.label}
            </Link>
          ) : (
            <span className="font-semibold text-slate-700">{item.label}</span>
          )}
        </div>
      ))}
    </nav>
  );
}
