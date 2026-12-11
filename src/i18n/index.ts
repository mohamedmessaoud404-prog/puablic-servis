import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { resources } from './resources';
import type { I18nText, Lang } from '@/domain/types';

const LANG_STORAGE_KEY = 'bladi.lang';

function getInitialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'ar' || saved === 'fr') return saved;
  } catch {
    // ignore storage access issues
  }
  return 'fr';
}

const initialLang = getInitialLang();

i18n.use(initReactI18next).init({
  resources,
  lng: initialLang,
  fallbackLng: 'fr',
  defaultNS: 'common',
  interpolation: {
    escapeValue: false,
  },
});

export function setAppLanguage(lang: Lang): void {
  i18n.changeLanguage(lang);
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }
}

export function t18(text: I18nText | null | undefined, lang?: string): string {
  if (!text) return '';
  const l = lang === 'ar' ? 'ar' : 'fr';
  return text[l] || text.fr || text.ar || '';
}

export default i18n;
