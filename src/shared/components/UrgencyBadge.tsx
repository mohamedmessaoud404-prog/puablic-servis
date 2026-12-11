import { AlertOctagon, ArrowUp, Minus, ArrowDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Urgency } from '@/domain/types';

const URGENCY_STYLES: Record<
  Urgency,
  { cls: string; Icon: typeof AlertOctagon }
> = {
  critical: {
    cls: 'border-red-300 bg-red-600 text-white',
    Icon: AlertOctagon,
  },
  high: {
    cls: 'border-orange-200 bg-orange-50 text-orange-900',
    Icon: ArrowUp,
  },
  medium: {
    cls: 'border-amber-200 bg-amber-50 text-amber-900',
    Icon: Minus,
  },
  low: {
    cls: 'border-stone-200 bg-stone-100 text-stone-700',
    Icon: ArrowDown,
  },
};

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  const { t } = useTranslation('tickets');
  const { cls, Icon } = URGENCY_STYLES[urgency];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap shrink-0 ${cls}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{t(`urgency.${urgency}`)}</span>
    </span>
  );
}
