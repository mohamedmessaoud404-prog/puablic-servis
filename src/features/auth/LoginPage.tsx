import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Globe, ShieldCheck } from 'lucide-react';
import { useSession } from '@/app/providers/SessionProvider';
import { setAppLanguage, t18 } from '@/i18n';
import type { User } from '@/domain/types';

export function LoginPage() {
  const { demoUsers, areas, services, login } = useSession();
  const { t, i18n } = useTranslation('common');
  const navigate = useNavigate();
  const [busyId, setBusyId] = useState<string | null>(null);

  const areaById = new Map(areas.map((a) => [a.id, a]));
  const serviceById = new Map(services.map((s) => [s.id, s]));

  async function handleLogin(user: User) {
    setBusyId(user.id);
    try {
      await login(user.id);
      navigate(user.role === 'platform_admin' ? '/admin/hierarchy' : '/overview', {
        replace: true,
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F4EE] flex flex-col">
      <header className="border-b border-[#E2DDD1] bg-white px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F2A22] text-white font-bold text-base">
              ب
            </div>
            <span className="text-lg font-bold tracking-tight text-[#0F2A22] whitespace-nowrap">
              {t('appName')}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setAppLanguage(i18n.language === 'ar' ? 'fr' : 'ar')}
            className="inline-flex items-center gap-2 rounded-md border border-[#E2DDD1] bg-white px-3 py-1.5 text-xs font-medium text-[#111C18] hover:bg-[#F6F4EE] transition-colors whitespace-nowrap shrink-0"
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{i18n.language === 'ar' ? 'Français' : 'العربية'}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-10">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight text-[#0F2A22] [text-wrap:balance]">
            {t('login.title')}
          </h1>
          <p className="mt-2 text-sm text-[#5B6661] leading-relaxed">
            {t('login.subtitle')}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {demoUsers.map((u) => {
            const area = areaById.get(u.areaId);
            const srv = u.serviceId ? serviceById.get(u.serviceId) : undefined;
            const isBusy = busyId === u.id;

            return (
              <button
                key={u.id}
                type="button"
                disabled={busyId !== null}
                onClick={() => handleLogin(u)}
                className="group flex flex-col justify-between rounded-lg border border-[#E2DDD1] bg-white p-4 text-start transition-colors hover:border-[#17734A] focus-visible:outline-2 focus-visible:outline-[#17734A] disabled:opacity-60"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#0F2A22]">
                      {u.fullName}
                    </span>
                    {u.role === 'platform_admin' && (
                      <ShieldCheck
                        className="h-4 w-4 text-[#17734A] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="mt-1 text-xs font-medium text-[#17734A]">
                    {t(`roles.${u.role}`)}
                  </div>
                  <div className="mt-2 text-xs text-[#5B6661] leading-snug">
                    {srv ? `${t18(srv.name, i18n.language)} · ` : ''}
                    {area ? t18(area.name, i18n.language) : ''}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#EFECE3] pt-3 text-xs font-medium text-[#0F2A22] group-hover:text-[#17734A]">
                  <span>{isBusy ? t('states.loading') : t('login.signInAs')}</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>

        <p className="mt-6 text-xs text-[#5B6661]">{t('login.allRolesHint')}</p>
      </main>
    </div>
  );
}
