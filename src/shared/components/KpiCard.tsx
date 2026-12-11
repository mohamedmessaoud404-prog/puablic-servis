import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export function KpiCard({
  label,
  value,
  tone = 'default',
  to,
}: {
  label: string;
  value: string | number;
  tone?: 'default' | 'danger' | 'warning' | 'success';
  to?: string;
}) {
  const valueTone =
    tone === 'danger'
      ? 'text-red-700'
      : tone === 'warning'
      ? 'text-amber-700'
      : tone === 'success'
      ? 'text-[#17734A]'
      : 'text-[#0F2A22]';

  const body = (
    <div className="flex h-full flex-col justify-between rounded-lg border border-[#E2DDD1] bg-white p-4 transition-colors hover:border-[#C8C0AE]">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-[#5B6661] leading-snug">{label}</span>
        {to && (
          <ArrowRight
            className="h-3.5 w-3.5 shrink-0 text-[#5B6661] rtl:rotate-180"
            aria-hidden="true"
          />
        )}
      </div>
      <div className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${valueTone}`}>
        {value}
      </div>
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block focus-visible:outline-2 focus-visible:outline-[#17734A] rounded-lg">
        {body}
      </Link>
    );
  }
  return body;
}
