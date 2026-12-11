import { useTranslation } from 'react-i18next';
import { STATUS_OPEN } from '@/domain/constants';
import type { TicketStatus } from '@/domain/types';
import { formatCompactDuration } from '@/shared/utils/formatters';

export function OverdueLabel({
  status,
  deadlineAt,
  nowIso,
  isOverdue,
  overdueHours,
}: {
  status: TicketStatus;
  deadlineAt: string;
  nowIso: string;
  isOverdue: boolean;
  overdueHours: number;
}) {
  const { t, i18n } = useTranslation('common');

  if (!STATUS_OPEN.includes(status)) {
    return <span className="text-xs text-[#5B6661] tabular-nums">—</span>;
  }

  if (isOverdue) {
    return (
      <span className="text-xs font-semibold text-red-700 tabular-nums whitespace-nowrap">
        {t('time.overdueBy', {
          value: formatCompactDuration(overdueHours, i18n.language),
        })}
      </span>
    );
  }

  const remainingHours = Math.max(
    1,
    Math.round((Date.parse(deadlineAt) - Date.parse(nowIso)) / (3600 * 1000))
  );

  return (
    <span
      className={`text-xs tabular-nums whitespace-nowrap ${
        remainingHours <= 12 ? 'font-medium text-amber-700' : 'text-[#5B6661]'
      }`}
    >
      {t('time.dueIn', {
        value: formatCompactDuration(remainingHours, i18n.language),
      })}
    </span>
  );
}
