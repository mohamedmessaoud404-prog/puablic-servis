import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Search } from 'lucide-react';
import { useToast } from '@/app/providers/ApiProvider';
import { useSession } from '@/app/providers/SessionProvider';
import type { Role, User } from '@/domain/types';
import { t18 } from '@/i18n';
import { ErrorState, Modal, TableSkeleton } from '@/shared/components/StateViews';
import { useApiMutation } from '@/shared/hooks/useApiMutation';
import { useApiQuery } from '@/shared/hooks/useApiQuery';

const ROLES: Role[] = [
  'service_agent',
  'service_manager',
  'commune_official',
  'daira_official',
  'wilaya_official',
  'ministry',
  'platform_admin',
];

export function UsersPage() {
  const { areas, services } = useSession();
  const pushToast = useToast();
  const { t, i18n } = useTranslation('admin');
  const { t: tc } = useTranslation('common');

  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState<Role | ''>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('service_manager');
  const [areaId, setAreaId] = useState('commune-azazga');
  const [serviceId, setServiceId] = useState('srv-azazga-roads');

  const usersQuery = useApiQuery(
    `admin-users-${q}-${roleFilter}`,
    (api) =>
      api.listUsers({
        q: q || undefined,
        role: roleFilter || undefined,
      })
  );

  const upsertUserMut = useApiMutation((api, input: Omit<User, 'id'> & { id?: string }) =>
    api.upsertUser(input)
  );

  const areaById = useMemo(() => new Map(areas.map((a) => [a.id, a])), [areas]);
  const serviceById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);

  const isServiceRole = role === 'service_agent' || role === 'service_manager';
  const communeServices = services.filter((s) => s.communeId === areaId);

  function openNew() {
    setEditing(null);
    setFullName('');
    setEmail('');
    setRole('service_manager');
    setAreaId('commune-azazga');
    setServiceId('srv-azazga-roads');
    setModalOpen(true);
  }

  function openEdit(u: User) {
    setEditing(u);
    setFullName(u.fullName);
    setEmail(u.email);
    setRole(u.role);
    setAreaId(u.areaId);
    setServiceId(u.serviceId ?? '');
    setModalOpen(true);
  }

  async function saveUser() {
    await upsertUserMut.mutate({
      id: editing?.id,
      fullName: fullName.trim(),
      email: email.trim(),
      role,
      areaId,
      serviceId: isServiceRole ? serviceId : undefined,
      active: editing ? editing.active : true,
    });
    pushToast(tc('actions.save'), 'success');
    setModalOpen(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F2A22]">
            {t('users.title')}
          </h1>
          <p className="mt-1 text-xs text-[#5B6661]">{t('users.subtitle')}</p>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#17734A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#125C3B]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t('users.addUser')}</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-3 rounded-lg border border-[#E2DDD1] bg-white p-3.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search
            className="pointer-events-none absolute top-2.5 start-3 h-4 w-4 text-[#5B6661]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('users.fullName')}
            className="h-9 w-full rounded-md border border-[#E2DDD1] ps-9 pe-3 text-xs"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as Role | '')}
          className="h-9 rounded-md border border-[#E2DDD1] bg-white px-3 text-xs"
        >
          <option value="">{t('users.role')}</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {tc(`roles.${r}`)}
            </option>
          ))}
        </select>
      </div>

      {usersQuery.error ? (
        <ErrorState message={usersQuery.error.message} onRetry={usersQuery.refetch} />
      ) : usersQuery.loading || !usersQuery.data ? (
        <TableSkeleton rows={6} />
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#E2DDD1] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2DDD1] bg-[#FAF8F3] font-semibold text-[#5B6661]">
                  <th className="px-4 py-2.5 text-start">{t('users.fullName')}</th>
                  <th className="px-4 py-2.5 text-start">{t('users.email')}</th>
                  <th className="px-4 py-2.5 text-start">{t('users.role')}</th>
                  <th className="px-4 py-2.5 text-start">{t('users.area')}</th>
                  <th className="px-4 py-2.5 text-start">{t('users.service')}</th>
                  <th className="px-4 py-2.5 text-start">{t('users.status')}</th>
                  <th className="px-4 py-2.5 text-end"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE3]">
                {usersQuery.data.map((u) => {
                  const area = areaById.get(u.areaId);
                  const srv = u.serviceId ? serviceById.get(u.serviceId) : null;
                  return (
                    <tr key={u.id} className="hover:bg-[#F6F4EE]/60">
                      <td className="px-4 py-2.5 font-semibold text-[#0F2A22]">
                        {u.fullName}
                      </td>
                      <td className="px-4 py-2.5 font-mono-tabular text-[#5B6661]">
                        {u.email}
                      </td>
                      <td className="px-4 py-2.5">{tc(`roles.${u.role}`)}</td>
                      <td className="px-4 py-2.5">
                        {area ? t18(area.name, i18n.language) : u.areaId}
                      </td>
                      <td className="px-4 py-2.5 text-[#5B6661]">
                        {srv ? t18(srv.name, i18n.language) : '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => upsertUserMut.mutate({ ...u, active: !u.active })}
                          className={`rounded px-2 py-0.5 font-medium ${
                            u.active
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {u.active ? t('hierarchy.active') : t('hierarchy.inactive')}
                        </button>
                      </td>
                      <td className="px-4 py-2.5 text-end">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="font-medium text-[#17734A] hover:underline"
                        >
                          {tc('actions.edit')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t('users.editUser') : t('users.addUser')}
      >
        <div className="space-y-3">
          <input
            type="text"
            placeholder={t('users.fullName')}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="h-9 w-full rounded-md border border-[#E2DDD1] px-3 text-sm"
          />
          <input
            type="email"
            placeholder={t('users.email')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-9 w-full rounded-md border border-[#E2DDD1] px-3 text-sm"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            className="h-9 w-full rounded-md border border-[#E2DDD1] bg-white px-3 text-sm"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {tc(`roles.${r}`)}
              </option>
            ))}
          </select>

          <select
            value={areaId}
            onChange={(e) => {
              const nextArea = e.target.value;
              setAreaId(nextArea);
              const firstSrv = services.find((s) => s.communeId === nextArea);
              if (firstSrv) setServiceId(firstSrv.id);
            }}
            className="h-9 w-full rounded-md border border-[#E2DDD1] bg-white px-3 text-sm"
          >
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {t18(a.name, i18n.language)}
              </option>
            ))}
          </select>

          {isServiceRole && (
            <select
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              className="h-9 w-full rounded-md border border-[#E2DDD1] bg-white px-3 text-sm"
            >
              <option value="">—</option>
              {communeServices.map((s) => (
                <option key={s.id} value={s.id}>
                  {t18(s.name, i18n.language)}
                </option>
              ))}
            </select>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-[#E2DDD1] px-4 py-2 text-xs font-medium"
            >
              {tc('actions.cancel')}
            </button>
            <button
              type="button"
              disabled={
                !fullName.trim() ||
                !email.trim() ||
                (isServiceRole && !serviceId) ||
                upsertUserMut.loading
              }
              onClick={saveUser}
              className="rounded-md bg-[#17734A] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              {tc('actions.save')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
