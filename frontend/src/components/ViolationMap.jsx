import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Crosshair } from 'lucide-react';

// Fix Leaflet default icon resolution in Vite builds
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

export default function ViolationMap({
  latitude,
  longitude,
  onLocationSelect,
  interactive = false,
  markers = [],
  height = '260px',
  label = 'OpenStreetMap Location',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  const defaultLat = Number(latitude) || 16.5062;
  const defaultLng = Number(longitude) || 80.6480;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView([defaultLat, defaultLng], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    if (markers.length > 0) {
      markers.forEach((m) => {
        if (m.latitude && m.longitude) {
          const mk = L.marker([m.latitude, m.longitude]).addTo(map);
          if (m.popup) mk.bindPopup(m.popup);
        }
      });
      const firstValid = markers.find((m) => m.latitude && m.longitude);
      if (firstValid) {
        map.setView([firstValid.latitude, firstValid.longitude], 11);
      }
    } else if (latitude && longitude) {
      markerRef.current = L.marker([Number(latitude), Number(longitude)]).addTo(map);
    }

    if (interactive && onLocationSelect) {
      map.on('click', (e) => {
        const lat = Number(e.latlng.lat.toFixed(6));
        const lng = Number(e.latlng.lng.toFixed(6));
        if (markerRef.current) {
          markerRef.current.setLatLng([lat, lng]);
        } else {
          markerRef.current = L.marker([lat, lng]).addTo(map);
        }
        onLocationSelect(lat, lng);
      });
    }

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !latitude || !longitude) return;
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else if (markers.length === 0) {
      markerRef.current = L.marker([lat, lng]).addTo(mapRef.current);
    }
    mapRef.current.panTo([lat, lng]);
  }, [latitude, longitude]);

  const handleUseMyGps = () => {
    if (!navigator.geolocation || !onLocationSelect) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onLocationSelect(lat, lng);
      },
      () => {}
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#14213D]">
          <MapPin className="h-3.5 w-3.5 text-[#F97316]" /> {label}
          {latitude && longitude && (
            <span className="font-mono text-[11px] text-slate-500">
              ({Number(latitude).toFixed(4)}, {Number(longitude).toFixed(4)})
            </span>
          )}
        </span>
        {interactive && (
          <button
            type="button"
            onClick={handleUseMyGps}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-blue-50"
          >
            <Crosshair className="h-3 w-3" /> Use Current GPS
          </button>
        )}
      </div>
      <div
        ref={containerRef}
        style={{ height }}
        className="w-full rounded-xl border border-slate-200 overflow-hidden z-0"
      />
      {interactive && (
        <p className="text-[11px] text-slate-500">
          Click anywhere on the OpenStreetMap view to drop the incident GPS pin.
        </p>
      )}
    </div>
  );
}
