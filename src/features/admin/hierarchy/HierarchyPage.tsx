import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Edit2, Plus } from 'lucide-react';
import { useToast } from '@/app/providers/ApiProvider';
import { useSession } from '@/app/providers/SessionProvider';
import { SERVICE_TYPE_NAMES } from '@/domain/constants';
import type { Area, AreaLevel, Service, ServiceType } from '@/domain/types';
import { t18 } from '@/i18n';
import { Modal } from '@/shared/components/StateViews';
import { TicketMap } from '@/shared/components/TicketMap';
import { useApiMutation } from '@/shared/hooks/useApiMutation';

const LEVELS: AreaLevel[] = ['wilaya', 'daira', 'commune'];
const SERVICE_TYPES: ServiceType[] = [
  'roads',
  'water',
  'sanitation',
  'lighting',
  'waste',
  'technical',
];

export function HierarchyPage() {
  const { areas, services } = useSession();
  const pushToast = useToast();
  const { t, i18n } = useTranslation('admin');
  const { t: tc } = useTranslation('common');

  const [selectedCommuneId, setSelectedCommuneId] = useState<string>('commune-azazga');
  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [editingArea, setEditingArea] = useState<Area | null>(null);
  const [nameFr, setNameFr] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [level, setLevel] = useState<AreaLevel>('commune');
  const [parentId, setParentId] = useState('daira-azazga');
  const [center, setCenter] = useState({ lat: 36.7445, lng: 4.3714 });
  const [active, setActive] = useState(true);

  const [srvModalOpen, setSrvModalOpen] = useState(false);
  const [srvType, setSrvType] = useState<ServiceType>('roads');
  const [srvNameFr, setSrvNameFr] = useState('');
  const [srvNameAr, setSrvNameAr] = useState('');

  const upsertAreaMut = useApiMutation((api, input: Omit<Area, 'id'> & { id?: string }) =>
    api.upsertArea(input)
  );
  const upsertSrvMut = useApiMutation((api, input: Omit<Service, 'id'> & { id?: string }) =>
    api.upsertService(input)
  );

  function openNewArea() {
    setEditingArea(null);
    setNameFr('');
    setNameAr('');
    setLevel('commune');
    setParentId('daira-azazga');
    setCenter({ lat: 36.74, lng: 4.37 });
    setActive(true);
    setAreaModalOpen(true);
  }

  function openEditArea(area: Area) {
    setEditingArea(area);
    setNameFr(area.name.fr);
    setNameAr(area.name.ar);
    setLevel(area.level);
    setParentId(area.parentId ?? '');
    setCenter(area.center);
    setActive(area.active);
    setAreaModalOpen(true);
  }

  async function saveArea() {
    await upsertAreaMut.mutate({
      id: editingArea?.id,
      level,
      name: { fr: nameFr, ar: nameAr },
      parentId: parentId || null,
      center,
      active,
    });
    pushToast(tc('actions.save'), 'success');
    setAreaModalOpen(false);
  }

  async function saveService() {
    await upsertSrvMut.mutate({
      communeId: selectedCommuneId,
      type: srvType,
      name: {
        fr: srvNameFr || SERVICE_TYPE_NAMES[srvType].fr,
        ar: srvNameAr || SERVICE_TYPE_NAMES[srvType].ar,
      },
      active: true,
    });
    pushToast(tc('actions.save'), 'success');
    setSrvModalOpen(false);
  }

  async function toggleServiceActive(srv: Service) {
    await upsertSrvMut.mutate({ ...srv, active: !srv.active });
  }

  const communeServices = services.filter((s) => s.communeId === selectedCommuneId);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F2A22]">
            {t('hierarchy.title')}
          </h1>
          <p className="mt-1 text-xs text-[#5B6661]">{t('hierarchy.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={openNewArea}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#17734A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#125C3B]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t('hierarchy.addArea')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Areas Tree */}
        <section className="rounded-lg border border-[#E2DDD1] bg-white p-4 lg:col-span-7">
          <div className="divide-y divide-[#EFECE3]">
            {areas.map((area) => {
              const indent =
                area.level === 'ministry'
                  ? 'ps-0'
                  : area.level === 'wilaya'
                  ? 'ps-4'
                  : area.level === 'daira'
                  ? 'ps-8'
                  : 'ps-12';
              const isSelected = area.id === selectedCommuneId;
              return (
                <div
                  key={area.id}
                  onClick={() => {
                    if (area.level === 'commune') setSelectedCommuneId(area.id);
                  }}
                  className={`flex items-center justify-between gap-3 py-2.5 px-2 rounded transition-colors ${
                    area.level === 'commune' ? 'cursor-pointer hover:bg-[#F6F4EE]' : ''
                  } ${isSelected ? 'bg-[#F6F4EE]' : ''}`}
                >
                  <div className={`min-w-0 ${indent}`}>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#0F2A22]">
                        {t18(area.name, i18n.language)}
                      </span>
                      <span className="text-xs text-[#5B6661]">
                        · {tc(`levels.${area.level}`)}
                      </span>
                      {!area.active && (
                        <span className="rounded bg-stone-200 px-1.5 py-0.5 text-[10px] font-medium text-stone-700">
                          {t('hierarchy.inactive')}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditArea(area);
                    }}
                    className="rounded p-1.5 text-[#5B6661] hover:bg-[#EFECE3] hover:text-[#0F2A22]"
                    aria-label={t('hierarchy.editArea')}
                  >
                    <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Commune Services */}
        <section className="rounded-lg border border-[#E2DDD1] bg-white p-4 lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F2A22]">
                {t18(
                  areas.find((a) => a.id === selectedCommuneId)?.name,
                  i18n.language
                )}
              </h2>
              <p className="text-xs text-[#5B6661]">
                {t('hierarchy.servicesCount', { count: communeServices.length })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSrvType('roads');
                setSrvNameFr('');
                setSrvNameAr('');
                setSrvModalOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-[#E2DDD1] bg-[#F6F4EE] px-2.5 py-1.5 text-xs font-medium text-[#0F2A22] hover:bg-[#EFECE3]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('hierarchy.addService')}</span>
            </button>
          </div>

          <div className="divide-y divide-[#EFECE3]">
            {communeServices.map((srv) => (
              <div key={srv.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                <div>
                  <div className="font-medium text-[#111C18]">
                    {t18(srv.name, i18n.language)}
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#5B6661]">
                    {srv.type}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleServiceActive(srv)}
                  className={`rounded px-2 py-1 text-[11px] font-medium ${
                    srv.active
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {srv.active ? t('hierarchy.active') : t('hierarchy.inactive')}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Add/Edit Area Modal */}
      <Modal
        open={areaModalOpen}
        onClose={() => setAreaModalOpen(false)}
        title={editingArea ? t('hierarchy.editArea') : t('hierarchy.addArea')}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5B6661]">
                {t('hierarchy.nameFr')}
              </label>
              <input
                type="text"
                value={nameFr}
                onChange={(e) => setNameFr(e.target.value)}
                className="h-9 w-full rounded-md border border-[#E2DDD1] px-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5B6661]">
                {t('hierarchy.nameAr')}
              </label>
              <input
                type="text"
                dir="rtl"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                className="h-9 w-full rounded-md border border-[#E2DDD1] px-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5B6661]">
                {t('hierarchy.level')}
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as AreaLevel)}
                className="h-9 w-full rounded-md border border-[#E2DDD1] bg-white px-2.5 text-sm"
              >
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {tc(`levels.${l}`)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#5B6661]">
                {t('hierarchy.parent')}
              </label>
              <select
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="h-9 w-full rounded-md border border-[#E2DDD1] bg-white px-2.5 text-sm"
              >
                {areas
                  .filter((a) => a.level !== 'commune')
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {t18(a.name, i18n.language)}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <TicketMap
            mode="picker"
            center={center}
            heightClass="h-[180px]"
            onPickLocation={setCenter}
          />
          <div className="font-mono-tabular text-[11px] text-[#5B6661]">
            {center.lat}, {center.lng}
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="accent-[#17734A]"
            />
            <span>{t('hierarchy.active')}</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAreaModalOpen(false)}
              className="rounded-md border border-[#E2DDD1] px-4 py-2 text-xs font-medium"
            >
              {tc('actions.cancel')}
            </button>
            <button
              type="button"
              disabled={!nameFr.trim() || !nameAr.trim() || upsertAreaMut.loading}
              onClick={saveArea}
              className="rounded-md bg-[#17734A] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              {tc('actions.save')}
            </button>
          </div>
        </div>
      </Modal>

      {/* Add Service Modal */}
      <Modal
        open={srvModalOpen}
        onClose={() => setSrvModalOpen(false)}
        title={t('hierarchy.addService')}
      >
        <div className="space-y-3">
          <select
            value={srvType}
            onChange={(e) => setSrvType(e.target.value as ServiceType)}
            className="h-9 w-full rounded-md border border-[#E2DDD1] bg-white px-2.5 text-sm"
          >
            {SERVICE_TYPES.map((st) => (
              <option key={st} value={st}>
                {t18(SERVICE_TYPE_NAMES[st], i18n.language)}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder={t('hierarchy.nameFr')}
            value={srvNameFr}
            onChange={(e) => setSrvNameFr(e.target.value)}
            className="h-9 w-full rounded-md border border-[#E2DDD1] px-2.5 text-sm"
          />
          <input
            type="text"
            dir="rtl"
            placeholder={t('hierarchy.nameAr')}
            value={srvNameAr}
            onChange={(e) => setSrvNameAr(e.target.value)}
            className="h-9 w-full rounded-md border border-[#E2DDD1] px-2.5 text-sm"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSrvModalOpen(false)}
              className="rounded-md border border-[#E2DDD1] px-4 py-2 text-xs font-medium"
            >
              {tc('actions.cancel')}
            </button>
            <button
              type="button"
              disabled={upsertSrvMut.loading}
              onClick={saveService}
              className="rounded-md bg-[#17734A] px-4 py-2 text-xs font-medium text-white"
            >
              {tc('actions.save')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
