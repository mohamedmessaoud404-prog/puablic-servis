import { useEffect } from 'react';
import { CircleMarker, MapContainer, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { CategoryId, Ticket, TicketComputed, Urgency } from '@/domain/types';
import { t18 } from '@/i18n';
import { StatusBadge } from './StatusBadge';

const URGENCY_COLOR: Record<Urgency, string> = {
  critical: '#DC2626',
  high: '#EA580C',
  medium: '#D97706',
  low: '#64748B',
};

function FitBounds({ points }: { points: Array<{ lat: number; lng: number }> }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 14);
      return;
    }
    const lats = points.map((p) => p.lat);
    const lngs = points.map((p) => p.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    map.fitBounds(
      [
        [minLat, minLng],
        [maxLat, maxLng],
      ],
      { padding: [28, 28], maxZoom: 14 }
    );
  }, [map, points]);

  return null;
}

function ClickPicker({ onPick }: { onPick?: (pos: { lat: number; lng: number }) => void }) {
  useMapEvents({
    click(e) {
      if (onPick) {
        onPick({
          lat: Number(e.latlng.lat.toFixed(5)),
          lng: Number(e.latlng.lng.toFixed(5)),
        });
      }
    },
  });
  return null;
}

export function TicketMap({
  tickets = [],
  hotspots = [],
  mode = 'markers',
  heightClass = 'h-[360px]',
  center = { lat: 36.735, lng: 4.22 },
  onPickLocation,
}: {
  tickets?: Array<Ticket & Partial<TicketComputed>>;
  hotspots?: Array<{ lat: number; lng: number; count: number; category: CategoryId }>;
  mode?: 'markers' | 'hotspots' | 'picker';
  heightClass?: string;
  center?: { lat: number; lng: number };
  onPickLocation?: (pos: { lat: number; lng: number }) => void;
}) {
  const { i18n, t } = useTranslation('tickets');

  const points =
    mode === 'hotspots'
      ? hotspots.map((h) => ({ lat: h.lat, lng: h.lng }))
      : tickets.map((tk) => tk.location);

  return (
    <div className={`w-full overflow-hidden rounded-lg border border-[#E2DDD1] bg-[#EFECE3] ${heightClass}`}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={11}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {points.length > 0 && mode !== 'picker' && <FitBounds points={points} />}
        {mode === 'picker' && <ClickPicker onPick={onPickLocation} />}

        {mode === 'picker' && (
          <CircleMarker
            center={[center.lat, center.lng]}
            radius={9}
            pathOptions={{
              color: '#0F2A22',
              fillColor: '#17734A',
              fillOpacity: 0.85,
              weight: 2,
            }}
          />
        )}

        {mode === 'markers' &&
          tickets.map((ticket) => {
            const color = URGENCY_COLOR[ticket.urgency];
            const radius =
              ticket.urgency === 'critical'
                ? 9
                : ticket.urgency === 'high'
                ? 8
                : 6.5;

            return (
              <CircleMarker
                key={ticket.id}
                center={[ticket.location.lat, ticket.location.lng]}
                radius={radius}
                pathOptions={{
                  color: '#FFFFFF',
                  fillColor: color,
                  fillOpacity: 0.9,
                  weight: 2,
                }}
              >
                <Popup>
                  <div className="min-w-[200px] space-y-2 text-xs">
                    <div className="font-mono-tabular text-[11px] font-semibold text-[#5B6661]">
                      {ticket.number}
                    </div>
                    <div className="font-semibold text-[#111C18] leading-snug">
                      {t18(ticket.ai.title, i18n.language)}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status={ticket.status} />
                      <span className="text-[#5B6661] tabular-nums">
                        {ticket.reportCount} {t('queue.columns.reports').toLowerCase()}
                      </span>
                    </div>
                    <Link
                      to={`/tickets/${ticket.id}`}
                      className="inline-block font-semibold text-[#17734A] hover:underline"
                    >
                      {t18({ fr: 'Ouvrir le ticket →', ar: 'فتح التذكرة ←' }, i18n.language)}
                    </Link>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}

        {mode === 'hotspots' &&
          hotspots.map((spot, idx) => (
            <CircleMarker
              key={`${spot.lat}-${spot.lng}-${idx}`}
              center={[spot.lat, spot.lng]}
              radius={Math.min(26, 6 + Math.sqrt(spot.count) * 3.5)}
              pathOptions={{
                color: '#0F2A22',
                fillColor: '#17734A',
                fillOpacity: 0.42,
                weight: 1.5,
              }}
            >
              <Popup>
                <div className="text-xs space-y-1">
                  <div className="font-semibold text-[#0F2A22]">
                    {t(`categories.${spot.category}`)}
                  </div>
                  <div className="text-[#5B6661] tabular-nums">
                    {spot.count} {t('queue.columns.reports').toLowerCase()}
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          ))}
      </MapContainer>
    </div>
  );
}
