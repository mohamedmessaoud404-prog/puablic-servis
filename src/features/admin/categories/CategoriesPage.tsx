import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '@/app/providers/ApiProvider';
import { useSession } from '@/app/providers/SessionProvider';
import { ESCALATION_LADDER, SERVICE_TYPE_NAMES } from '@/domain/constants';
import type { Category, PlatformRules, ServiceType } from '@/domain/types';
import { t18 } from '@/i18n';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

const SERVICE_TYPES: ServiceType[] = [
  'roads',
  'water',
  'sanitation',
  'lighting',
  'waste',
  'technical',
];

export function CategoriesPage() {
  const { categories, rules } = useSession();
  const pushToast = useToast();
  const { t, i18n } = useTranslation('admin');
  const { t: tc } = useTranslation('common');

  const [draftCats, setDraftCats] = useState<Category[]>(categories);
  const [draftRules, setDraftRules] = useState<PlatformRules | null>(rules);

  useEffect(() => {
    setDraftCats(categories);
  }, [categories]);

  useEffect(() => {
    setDraftRules(rules);
  }, [rules]);

  const updateCatMut = useApiMutation(
    (api, input: { id: Category['id']; patch: Partial<Omit<Category, 'id'>> }) =>
      api.updateCategory(input.id, input.patch)
  );
  const updateRulesMut = useApiMutation((api, input: Partial<PlatformRules>) =>
    api.updateRules(input)
  );

  async function saveCategoryRow(cat: Category) {
    await updateCatMut.mutate({
      id: cat.id,
      patch: {
        name: cat.name,
        defaultService: cat.defaultService,
        deadlineHours: cat.deadlineHours,
        duplicateRadiusMeters: cat.duplicateRadiusMeters,
      },
    });
    pushToast(t('categories.savedToast'), 'success');
  }

  async function saveGlobalRules() {
    if (!draftRules) return;
    await updateRulesMut.mutate(draftRules);
    pushToast(t('categories.savedToast'), 'success');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#0F2A22]">
          {t('categories.title')}
        </h1>
        <p className="mt-1 text-xs text-[#5B6661]">{t('categories.subtitle')}</p>
      </div>

      {/* Categories Table */}
      <section className="overflow-hidden rounded-lg border border-[#E2DDD1] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2DDD1] bg-[#FAF8F3] font-semibold text-[#5B6661]">
                <th className="px-4 py-2.5 text-start">{t('hierarchy.nameFr')}</th>
                <th className="px-4 py-2.5 text-start">{t('hierarchy.nameAr')}</th>
                <th className="px-4 py-2.5 text-start">{t('categories.defaultService')}</th>
                <th className="px-4 py-2.5 text-start">{t('categories.deadlineDays')}</th>
                <th className="px-4 py-2.5 text-start">{t('categories.radiusMeters')}</th>
                <th className="px-4 py-2.5 text-end"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE3]">
              {draftCats.map((cat, idx) => (
                <tr key={cat.id}>
                  <td className="px-4 py-2">
                    <input
                      type="text"
                      value={cat.name.fr}
                      onChange={(e) => {
                        const copy = [...draftCats];
                        copy[idx] = { ...cat, name: { ...cat.name, fr: e.target.value } };
                        setDraftCats(copy);
                      }}
                      className="h-8 w-40 rounded border border-[#E2DDD1] px-2 text-xs"
                    />
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="text"
                      dir="rtl"
                      value={cat.name.ar}
                      onChange={(e) => {
                        const copy = [...draftCats];
                        copy[idx] = { ...cat, name: { ...cat.name, ar: e.target.value } };
                        setDraftCats(copy);
                      }}
                      className="h-8 w-40 rounded border border-[#E2DDD1] px-2 text-xs"
                    />
                  </td>
                  <td className="px-4 py-2">
                    <select
                      value={cat.defaultService}
                      onChange={(e) => {
                        const copy = [...draftCats];
                        copy[idx] = {
                          ...cat,
                          defaultService: e.target.value as ServiceType,
                        };
                        setDraftCats(copy);
                      }}
                      className="h-8 rounded border border-[#E2DDD1] bg-white px-2 text-xs"
                    >
                      {SERVICE_TYPES.map((st) => (
                        <option key={st} value={st}>
                          {t18(SERVICE_TYPE_NAMES[st], i18n.language)}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min={1}
                      value={Math.max(1, Math.round(cat.deadlineHours / 24))}
                      onChange={(e) => {
                        const days = Math.max(1, Number(e.target.value) || 1);
                        const copy = [...draftCats];
                        copy[idx] = { ...cat, deadlineHours: days * 24 };
                        setDraftCats(copy);
                      }}
                      className="h-8 w-20 rounded border border-[#E2DDD1] px-2 font-mono-tabular text-xs"
                    />
                  </td>
                  <td className="px-4 py-2">
                    <input
                      type="number"
                      min={25}
                      step={25}
                      value={cat.duplicateRadiusMeters}
                      onChange={(e) => {
                        const copy = [...draftCats];
                        copy[idx] = {
                          ...cat,
                          duplicateRadiusMeters: Number(e.target.value) || 100,
                        };
                        setDraftCats(copy);
                      }}
                      className="h-8 w-24 rounded border border-[#E2DDD1] px-2 font-mono-tabular text-xs"
                    />
                  </td>
                  <td className="px-4 py-2 text-end">
                    <button
                      type="button"
                      disabled={updateCatMut.loading}
                      onClick={() => saveCategoryRow(cat)}
                      className="rounded-md bg-[#0F2A22] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#163B30] disabled:opacity-50"
                    >
                      {tc('actions.save')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Global Rules */}
      {draftRules && (
        <section className="rounded-lg border border-[#E2DDD1] bg-white p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[#0F2A22]">
            {t('categories.globalRulesTitle')}
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5B6661]">
                {t('categories.criticalHours')}
              </label>
              <input
                type="number"
                min={1}
                value={draftRules.criticalDeadlineHours}
                onChange={(e) =>
                  setDraftRules({
                    ...draftRules,
                    criticalDeadlineHours: Number(e.target.value) || 24,
                  })
                }
                className="h-9 w-36 rounded-md border border-[#E2DDD1] px-3 font-mono-tabular text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#5B6661]">
                {t('categories.autoCloseDays')}
              </label>
              <input
                type="number"
                min={1}
                value={draftRules.autoCloseDays}
                onChange={(e) =>
                  setDraftRules({
                    ...draftRules,
                    autoCloseDays: Number(e.target.value) || 7,
                  })
                }
                className="h-9 w-36 rounded-md border border-[#E2DDD1] px-3 font-mono-tabular text-sm"
              />
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-medium text-[#5B6661]">
              {t('categories.escalationToggles')}
            </div>
            <div className="flex flex-wrap gap-4">
              {ESCALATION_LADDER.map((lvl) => (
                <label
                  key={lvl}
                  className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#111C18]"
                >
                  <input
                    type="checkbox"
                    checked={draftRules.escalationEnabled[lvl]}
                    onChange={(e) =>
                      setDraftRules({
                        ...draftRules,
                        escalationEnabled: {
                          ...draftRules.escalationEnabled,
                          [lvl]: e.target.checked,
                        },
                      })
                    }
                    className="h-4 w-4 accent-[#17734A]"
                  />
                  <span>{tc(`levels.${lvl}`)}</span>
                </label>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={updateRulesMut.loading}
            onClick={saveGlobalRules}
            className="rounded-md bg-[#17734A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#125C3B] disabled:opacity-50"
          >
            {tc('actions.save')}
          </button>
        </section>
      )}
    </div>
  );
}
