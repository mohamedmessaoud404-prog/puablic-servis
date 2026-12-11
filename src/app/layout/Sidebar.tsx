import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  ClipboardList,
  FolderCog,
  LayoutDashboard,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { useSession } from '@/app/providers/SessionProvider';
import { useApiQuery } from '@/shared/hooks/useApiQuery';

type NavItem = {
  to: string;
  label: string;
  Icon: typeof LayoutDashboard;
  badge?: number;
};

export function Sidebar({
  areaParam,
  open,
  onClose,
}: {
  areaParam?: string;
  open: boolean;
  onClose: () => void;
}) {
  const { user } = useSession();
  const { t } = useTranslation('common');

  const canSeeEscalations =
    user !== null &&
    ['commune_official', 'daira_official', 'wilaya_official', 'ministry'].includes(
      user.role
    );
  const canSeeInsights = canSeeEscalations;
  const isAdmin = user?.role === 'platform_admin';

  const escQuery = useApiQuery(
    `sidebar-esc-${user?.id}`,
    (api) => api.listTickets({ escalatedOnly: true, pageSize: 1 }),
    canSeeEscalations
  );

  const modQuery = useApiQuery(
    `sidebar-mod-${user?.id}`,
    (api) => api.listModerationQueue(),
    isAdmin
  );

  const areaQuerySuffix = areaParam ? `?area=${encodeURIComponent(areaParam)}` : '';

  const opsItems: NavItem[] = isAdmin
    ? []
    : [
        {
          to: `/overview${areaQuerySuffix}`,
          label: t('nav.overview'),
          Icon: LayoutDashboard,
        },
        {
          to: `/tickets${areaQuerySuffix}`,
          label: t('nav.tickets'),
          Icon: ClipboardList,
        },
        ...(canSeeEscalations
          ? [
              {
                to: '/escalations',
                label: t('nav.escalations'),
                Icon: AlertTriangle,
                badge: escQuery.data?.total,
              },
            ]
          : []),
        ...(canSeeInsights
          ? [
              {
                to: `/insights${areaQuerySuffix}`,
                label: t('nav.insights'),
                Icon: BarChart3,
              },
            ]
          : []),
      ];

  const adminItems: NavItem[] = isAdmin
    ? [
        {
          to: '/admin/hierarchy',
          label: t('nav.adminHierarchy'),
          Icon: Building2,
        },
        {
          to: '/admin/users',
          label: t('nav.adminUsers'),
          Icon: Users,
        },
        {
          to: '/admin/categories',
          label: t('nav.adminCategories'),
          Icon: FolderCog,
        },
        {
          to: '/admin/moderation',
          label: t('nav.adminModeration'),
          Icon: ShieldAlert,
          badge: modQuery.data?.length,
        },
      ]
    : [];

  const renderLinks = (items: NavItem[]) =>
    items.map(({ to, label, Icon, badge }) => (
      <NavLink
        key={to}
        to={to}
        onClick={onClose}
        className={({ isActive }) =>
          `flex items-center justify-between gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
            isActive
              ? 'bg-[#17734A] text-white'
              : 'text-[#D6E2DC] hover:bg-[#163B30] hover:text-white'
          }`
        }
      >
        <span className="flex items-center gap-2.5 truncate">
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{label}</span>
        </span>
        {typeof badge === 'number' && badge > 0 && (
          <span className="rounded bg-white/15 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white shrink-0">
            {badge}
          </span>
        )}
      </NavLink>
    ));

  const content = (
    <div className="flex h-full w-64 flex-col bg-[#0F2A22] text-white">
      <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#17734A] text-sm font-bold text-white">
            ب
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight">{t('appName')}</div>
            <div className="text-[11px] text-[#9BB4A9]">{t('appSubtitle')}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-[#9BB4A9] hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {opsItems.length > 0 && (
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-medium text-[#8BA79B]">
              {t('nav.operations')}
            </div>
            {renderLinks(opsItems)}
          </div>
        )}

        {adminItems.length > 0 && (
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-medium text-[#8BA79B]">
              {t('nav.administration')}
            </div>
            {renderLinks(adminItems)}
          </div>
        )}
      </nav>

      {user && (
        <div className="border-t border-white/10 px-4 py-3 text-xs text-[#C7D7CF]">
          <div className="font-semibold text-white truncate">{user.fullName}</div>
          <div className="mt-0.5 truncate text-[#9BB4A9]">
            {t(`roles.${user.role}`)}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{content}</aside>
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{content}</aside>
        </div>
      )}
    </>
  );
}
