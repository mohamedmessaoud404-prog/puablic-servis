import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getAreaPath, getChildAreas, isAreaInUserScope } from '@/domain/scope';
import type { Area, User } from '@/domain/types';
import { t18 } from '@/i18n';

export function AreaBreadcrumb({
  user,
  areas,
  selectedAreaId,
  onSelectArea,
}: {
  user: User;
  areas: Area[];
  selectedAreaId?: string;
  onSelectArea: (areaId?: string) => void;
}) {
  const { i18n, t } = useTranslation('common');
  const activeAreaId =
    selectedAreaId && isAreaInUserScope(user, selectedAreaId, areas)
      ? selectedAreaId
      : user.areaId;

  const fullPath = getAreaPath(activeAreaId, areas);
  const userPathIndex = fullPath.findIndex((a) => a.id === user.areaId);
  const visiblePath = userPathIndex >= 0 ? fullPath.slice(userPathIndex) : fullPath;
  const childAreas = getChildAreas(activeAreaId, areas);

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <nav aria-label="Scope breadcrumb" className="flex flex-wrap items-center gap-1">
        {visiblePath.map((area, idx) => {
          const isLast = idx === visiblePath.length - 1;
          const canClick = !isLast;
          return (
            <div key={area.id} className="flex items-center gap-1">
              {idx > 0 && (
                <ChevronRight
                  className="h-3.5 w-3.5 text-[#5B6661] rtl:rotate-180 shrink-0"
                  aria-hidden="true"
                />
              )}
              {canClick ? (
                <button
                  type="button"
                  onClick={() =>
                    onSelectArea(area.id === user.areaId ? undefined : area.id)
                  }
                  className="rounded px-1.5 py-0.5 text-sm font-medium text-[#5B6661] hover:bg-[#EFECE3] hover:text-[#0F2A22] transition-colors whitespace-nowrap"
                >
                  {t18(area.name, i18n.language)}
                </button>
              ) : (
                <span className="px-1.5 py-0.5 text-sm font-semibold text-[#0F2A22] whitespace-nowrap">
                  {t18(area.name, i18n.language)}
                </span>
              )}
            </div>
          );
        })}
      </nav>

      {childAreas.length > 0 && (
        <select
          aria-label={t('actions.allAreas')}
          value=""
          onChange={(e) => {
            if (e.target.value) onSelectArea(e.target.value);
          }}
          className="h-8 rounded-md border border-[#E2DDD1] bg-white px-2.5 text-xs font-medium text-[#111C18] focus-visible:outline-2 focus-visible:outline-[#17734A]"
        >
          <option value="">
            + {t18(childAreas[0].level === 'wilaya' ? { fr: 'Wilaya…', ar: 'ولاية…' } : childAreas[0].level === 'daira' ? { fr: 'Daïra…', ar: 'دائرة…' } : { fr: 'Commune…', ar: 'بلدية…' }, i18n.language)}
          </option>
          {childAreas.map((child) => (
            <option key={child.id} value={child.id}>
              {t18(child.name, i18n.language)}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
