import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  PlusCircle,
  RotateCcw,
  Wrench,
} from 'lucide-react';
import { useApi, useDataVersion, useToast } from '@/app/providers/ApiProvider';
import { useMockClock } from '@/app/providers/ClockProvider';
import { useSession } from '@/app/providers/SessionProvider';
import { formatDateTime } from '@/shared/utils/formatters';

export function DevToolbar() {
  const { user, demoUsers, login } = useSession();
  const api = useApi();
  const { bumpDataVersion } = useDataVersion();
  const { nowIso } = useMockClock();
  const pushToast = useToast();
  const { t, i18n } = useTranslation('common');
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(true);
  const [busy, setBusy] = useState(false);

  const enabled = (import.meta.env.VITE_USE_MOCK ?? 'true') !== 'false';
  if (!enabled) return null;

  async function handleUserSwitch(userId: string) {
    setBusy(true);
    try {
      const nextUser = await login(userId);
      if (nextUser.role === 'platform_admin') {
        navigate('/admin/hierarchy');
      } else {
        navigate('/overview');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleAdvance(hours: number) {
    setBusy(true);
    try {
      const res = await api.dev.advanceTime(hours);
      bumpDataVersion();
      if (res.escalated.length > 0) {
        pushToast(
          t('dev.escalatedToast', { count: res.escalated.length }),
          'success'
        );
      } else {
        pushToast(t('dev.noEscalationsToast'), 'info');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleInject(mode: 'duplicate' | 'new' | 'critical') {
    setBusy(true);
    try {
      const communeId =
        user?.areaId.startsWith('commune-') ? user.areaId : 'commune-azazga';
      await api.dev.injectCitizenReport({ mode, communeId });
      bumpDataVersion();
      const key =
        mode === 'duplicate'
          ? 'dev.injectedDuplicateToast'
          : mode === 'critical'
          ? 'dev.injectedCriticalToast'
          : 'dev.injectedNewToast';
      pushToast(t(key), 'success');
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    setBusy(true);
    try {
      await api.dev.reset();
      bumpDataVersion();
      pushToast(t('dev.resetToast'), 'info');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed bottom-3 end-3 z-40 max-w-sm rounded-lg border border-[#0F2A22]/25 bg-white shadow-lg">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="flex w-full items-center justify-between gap-3 rounded-lg bg-[#0F2A22] px-3.5 py-2 text-xs font-semibold text-white"
      >
        <span className="flex items-center gap-2 whitespace-nowrap">
          <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('dev.title')}</span>
        </span>
        {collapsed ? (
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>

      {!collapsed && (
        <div className="space-y-3 p-3.5 text-xs">
          <div>
            <label className="mb-1 block font-medium text-[#5B6661]">
              {t('dev.userSwitcher')}
            </label>
            <select
              disabled={busy}
              value={user?.id ?? ''}
              onChange={(e) => handleUserSwitch(e.target.value)}
              className="h-8 w-full rounded-md border border-[#E2DDD1] bg-white px-2 text-xs font-medium text-[#111C18]"
            >
              {demoUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} — {t(`roles.${u.role}`)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[#5B6661]">
              <span className="flex items-center gap-1 font-medium">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {t('dev.mockClock')}
              </span>
              <span className="font-mono-tabular text-[11px] text-[#0F2A22]">
                {formatDateTime(nowIso(), i18n.language)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAdvance(1)}
                className="rounded border border-[#E2DDD1] bg-[#F6F4EE] px-2 py-1.5 font-medium text-[#0F2A22] hover:bg-[#EFECE3] disabled:opacity-50"
              >
                +1 h
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAdvance(24)}
                className="rounded border border-[#E2DDD1] bg-[#F6F4EE] px-2 py-1.5 font-medium text-[#0F2A22] hover:bg-[#EFECE3] disabled:opacity-50"
              >
                +1 d
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAdvance(24 * 7)}
                className="rounded border border-[#E2DDD1] bg-[#F6F4EE] px-2 py-1.5 font-medium text-[#0F2A22] hover:bg-[#EFECE3] disabled:opacity-50"
              >
                +7 d
              </button>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center gap-1 font-medium text-[#5B6661]">
              <PlusCircle className="h-3 w-3" aria-hidden="true" />
              {t('dev.injectReport')}
            </div>
            <div className="flex flex-col gap-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleInject('duplicate')}
                className="rounded border border-[#E2DDD1] bg-white px-2.5 py-1.5 text-start font-medium text-[#111C18] hover:bg-[#F6F4EE] disabled:opacity-50"
              >
                {t('dev.injectDuplicate')}
              </button>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleInject('new')}
                  className="rounded border border-[#E2DDD1] bg-white px-2 py-1.5 font-medium text-[#111C18] hover:bg-[#F6F4EE] disabled:opacity-50"
                >
                  {t('dev.injectNew')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleInject('critical')}
                  className="rounded border border-red-200 bg-red-50 px-2 py-1.5 font-medium text-red-900 hover:bg-red-100 disabled:opacity-50"
                >
                  {t('dev.injectCritical')}
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleReset}
            className="flex w-full items-center justify-center gap-1.5 rounded border border-[#E2DDD1] bg-white px-3 py-1.5 font-medium text-[#5B6661] hover:bg-[#F6F4EE] hover:text-[#111C18] disabled:opacity-50"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>{t('dev.reset')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
