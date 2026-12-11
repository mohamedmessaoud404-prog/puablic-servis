import { format } from 'date-fns';
import { arSA, fr } from 'date-fns/locale';

export function formatDateTime(iso: string, lang: string): string {
  const date = new Date(Date.parse(iso));
  if (Number.isNaN(date.getTime())) return iso;
  return format(date, 'dd MMM yyyy · HH:mm', {
    locale: lang === 'ar' ? arSA : fr,
  });
}

export function formatShortDate(iso: string, lang: string): string {
  const date = new Date(Date.parse(iso));
  if (Number.isNaN(date.getTime())) return iso;
  return format(date, 'dd MMM yyyy', {
    locale: lang === 'ar' ? arSA : fr,
  });
}

export function formatDayMonth(iso: string, lang: string): string {
  const date = new Date(Date.parse(iso));
  if (Number.isNaN(date.getTime())) return iso;
  return format(date, 'dd MMM', {
    locale: lang === 'ar' ? arSA : fr,
  });
}

export function formatNumber(value: number, lang: string): string {
  return new Intl.NumberFormat(lang === 'ar' ? 'ar-DZ' : 'fr-FR').format(value);
}

export function formatCompactDuration(hours: number, lang: string): string {
  const abs = Math.max(0, Math.round(hours));
  if (abs < 24) {
    return lang === 'ar' ? `${abs} س` : `${abs} h`;
  }
  const days = Math.round((abs / 24) * 10) / 10;
  const formatted = Number.isInteger(days) ? String(days) : String(days).replace('.', ',');
  return lang === 'ar' ? `${formatted} ي` : `${formatted} j`;
}
