import React from 'react';
import { AlertTriangle, Inbox, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function EmptyState({
  title,
  description,
  action,
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
}) {
  const { t } = useTranslation('common');
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-[#E2DDD1] bg-white px-6 py-12 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#EFECE3] text-[#5B6661]">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-[#0F2A22]">
        {title ?? t('states.emptyTitle')}
      </h3>
      <p className="mt-1 max-w-sm text-xs text-[#5B6661]">
        {description ?? t('states.emptyDescription')}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  const { t } = useTranslation('common');
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-red-200 bg-red-50/70 px-6 py-10 text-center">
      <AlertTriangle className="mb-2 h-6 w-6 text-red-700" aria-hidden="true" />
      <h3 className="text-sm font-semibold text-red-950">{t('states.errorTitle')}</h3>
      {message && <p className="mt-1 max-w-md text-xs text-red-800">{message}</p>}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-md bg-red-700 px-4 py-2 text-xs font-medium text-white hover:bg-red-800 transition-colors"
        >
          {t('actions.retry')}
        </button>
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-lg border border-[#E2DDD1] bg-white">
      <div className="divide-y divide-[#EFECE3]">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3 animate-pulse">
            <div className="h-3.5 w-24 rounded bg-[#EFECE3]" />
            <div className="h-3.5 flex-1 rounded bg-[#EFECE3]" />
            <div className="h-5 w-20 rounded bg-[#EFECE3]" />
            <div className="h-5 w-20 rounded bg-[#EFECE3]" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2A22]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-lg rounded-lg border border-[#E2DDD1] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#EFECE3] px-5 py-3.5">
          <h2 className="text-base font-semibold text-[#0F2A22]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#5B6661] hover:bg-[#EFECE3] hover:text-[#111C18]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  danger = false,
  loading = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation('common');
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      <p className="text-sm text-[#5B6661] leading-relaxed">{body}</p>
      <div className="mt-5 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-[#E2DDD1] bg-white px-4 py-2 text-xs font-medium text-[#111C18] hover:bg-[#F6F4EE]"
        >
          {t('actions.cancel')}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={onConfirm}
          className={`rounded-md px-4 py-2 text-xs font-medium text-white transition-colors disabled:opacity-50 ${
            danger
              ? 'bg-red-700 hover:bg-red-800'
              : 'bg-[#17734A] hover:bg-[#125C3B]'
          }`}
        >
          {confirmLabel ?? t('actions.confirm')}
        </button>
      </div>
    </Modal>
  );
}
