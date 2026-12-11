import React, { useEffect } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import i18n, { setAppLanguage } from '@/i18n';
import type { Lang } from '@/domain/types';

function HtmlDirSync({ children }: { children: React.ReactNode }) {
  const { i18n: instance } = useTranslation();

  useEffect(() => {
    const lang = (instance.language === 'ar' ? 'ar' : 'fr') as Lang;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [instance.language]);

  return <>{children}</>;
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const lang = (i18n.language === 'ar' ? 'ar' : 'fr') as Lang;
    setAppLanguage(lang);
  }, []);

  return (
    <I18nextProvider i18n={i18n}>
      <HtmlDirSync>{children}</HtmlDirSync>
    </I18nextProvider>
  );
}
