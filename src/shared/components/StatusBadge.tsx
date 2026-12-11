import {
  CheckCircle2,
  CircleDot,
  Clock,
  Lock,
  RotateCcw,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { TicketStatus } from '@/domain/types';

const STATUS_STYLES: Record<
  TicketStatus,
  { cls: string; Icon: typeof CircleDot }
> = {
  new: {
    cls: 'border-sky-200 bg-sky-50 text-sky-900',
    Icon: CircleDot,
  },
  assigned: {
    cls: 'border-indigo-200 bg-indigo-50 text-indigo-900',
    Icon: UserCheck,
  },
  in_progress: {
    cls: 'border-amber-200 bg-amber-50 text-amber-900',
    Icon: Clock,
  },
  resolved: {
    cls: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    Icon: CheckCircle2,
  },
  closed: {
    cls: 'border-stone-200 bg-stone-100 text-stone-700',
    Icon: Lock,
  },
  rejected: {
    cls: 'border-red-200 bg-red-50 text-red-900',
    Icon: XCircle,
  },
  reopened: {
    cls: 'border-orange-200 bg-orange-50 text-orange-900',
    Icon: RotateCcw,
  },
};

export function StatusBadge({ status }: { status: TicketStatus }) {
  const { t } = useTranslation('tickets');
  const { cls, Icon } = STATUS_STYLES[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${cls}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{t(`status.${status}`)}</span>
    </span>
  );
}
