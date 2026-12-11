import { Globe, LogOut, Menu } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useSession } from '@/app/providers/SessionProvider';
import { setAppLanguage } from '@/i18n';
import { AreaBreadcrumb } from '@/shared/components/AreaBreadcrumb';

export function Header({
  selectedAreaId,
  onSelectArea,
  onOpenMobileMenu,
}: {
  selectedAreaId?: string;
  onSelectArea: (areaId?: string) => void;
  onOpenMobileMenu: () => void;
}) {
  const { user, areas, logout } = useSession();
  const { t, i18n } = useTranslation('common');
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="flex h-14 items-center justify-between gap-4 border-b border-[#E2DDD1] bg-white px-4 lg:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-md p-2 text-[#5B6661] hover:bg-[#EFECE3] hover:text-[#111C18] lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {user && (
          <AreaBreadcrumb
            user={user}
            areas={areas}
            selectedAreaId={selectedAreaId}
            onSelectArea={onSelectArea}
          />
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setAppLanguage(i18n.language === 'ar' ? 'fr' : 'ar')}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E2DDD1] bg-white px-3 py-1.5 text-xs font-medium text-[#111C18] hover:bg-[#F6F4EE] transition-colors whitespace-nowrap shrink-0"
        >
          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{i18n.language === 'ar' ? 'FR' : 'العربية'}</span>
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#E2DDD1] bg-white px-3 py-1.5 text-xs font-medium text-[#111C18] hover:bg-[#F6F4EE] transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{t('actions.logout')}</span>
        </button>
      </div>
    </header>
  );
}
