import { ArrowUpRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { EscalationLevel } from '@/domain/types';

export function EscalatedBadge({ level }: { level: EscalationLevel }) {
  const { t } = useTranslation('common');
  if (level === 'service') return null;

  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-900 whitespace-nowrap shrink-0">
      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {t('nav.escalations')} → {t(`levels.${level}`)}
      </span>
    </span>
  );
}
