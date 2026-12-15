import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-6">
      <div className="card max-w-md w-full p-8 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-[#2563EB]" />
        <h1 className="mt-4 text-3xl font-extrabold text-[#14213D]">404 — Page Not Found</h1>
        <p className="mt-2 text-sm text-slate-500">
          The TrafficGuard page you requested does not exist or has moved.
        </p>
        <Link to="/" className="btn-primary mt-6">
          Return to Home
        </Link>
      </div>
    </div>
  );
}
