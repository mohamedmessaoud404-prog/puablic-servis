import React from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/app/layout/AppShell';
import { useSession } from '@/app/providers/SessionProvider';
import type { Role } from '@/domain/types';
import { CategoriesPage } from '@/features/admin/categories/CategoriesPage';
import { HierarchyPage } from '@/features/admin/hierarchy/HierarchyPage';
import { ModerationPage } from '@/features/admin/moderation/ModerationPage';
import { UsersPage } from '@/features/admin/users/UsersPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { EscalationsPage } from '@/features/escalations/EscalationsPage';
import { InsightsPage } from '@/features/insights/InsightsPage';
import { OverviewPage } from '@/features/overview/OverviewPage';
import { TicketDetailPage } from '@/features/tickets/TicketDetailPage';
import { TicketQueuePage } from '@/features/tickets/TicketQueuePage';
import { EmptyState, TableSkeleton } from '@/shared/components/StateViews';

const OPS_ROLES: Role[] = [
  'service_agent',
  'service_manager',
  'commune_official',
  'daira_official',
  'wilaya_official',
  'ministry',
];

const HIGHER_ROLES: Role[] = [
  'commune_official',
  'daira_official',
  'wilaya_official',
  'ministry',
];

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useSession();
  if (loading) {
    return (
      <div className="mx-auto max-w-4xl p-8">
        <TableSkeleton rows={6} />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireRole({
  roles,
  children,
}: {
  roles: Role[];
  children: React.ReactNode;
}) {
  const { user } = useSession();
  const { t } = useTranslation('common');
  if (!user || !roles.includes(user.role)) {
    return (
      <EmptyState
        title={t('states.noAccessTitle')}
        description={t('states.noAccessDescription')}
        action={
          <Link
            to="/"
            className="rounded-md bg-[#0F2A22] px-4 py-2 text-xs font-medium text-white"
          >
            {t('actions.back')}
          </Link>
        }
      />
    );
  }
  return <>{children}</>;
}

function HomeRedirect() {
  const { user, loading } = useSession();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <Navigate
      to={user.role === 'platform_admin' ? '/admin/hierarchy' : '/overview'}
      replace
    />
  );
}

function NotFoundView() {
  const { t } = useTranslation('common');
  return (
    <EmptyState
      title={t('states.notFoundTitle')}
      description={t('states.notFoundDescription')}
      action={
        <Link
          to="/"
          className="rounded-md bg-[#0F2A22] px-4 py-2 text-xs font-medium text-white"
        >
          {t('actions.back')}
        </Link>
      }
    />
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route path="/" element={<HomeRedirect />} />
          <Route
            path="/overview"
            element={
              <RequireRole roles={OPS_ROLES}>
                <OverviewPage />
              </RequireRole>
            }
          />
          <Route
            path="/tickets"
            element={
              <RequireRole roles={OPS_ROLES}>
                <TicketQueuePage />
              </RequireRole>
            }
          />
          <Route
            path="/tickets/:id"
            element={
              <RequireRole roles={OPS_ROLES}>
                <TicketDetailPage />
              </RequireRole>
            }
          />
          <Route
            path="/escalations"
            element={
              <RequireRole roles={HIGHER_ROLES}>
                <EscalationsPage />
              </RequireRole>
            }
          />
          <Route
            path="/insights"
            element={
              <RequireRole roles={HIGHER_ROLES}>
                <InsightsPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin"
            element={<Navigate to="/admin/hierarchy" replace />}
          />
          <Route
            path="/admin/hierarchy"
            element={
              <RequireRole roles={['platform_admin']}>
                <HierarchyPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/users"
            element={
              <RequireRole roles={['platform_admin']}>
                <UsersPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/categories"
            element={
              <RequireRole roles={['platform_admin']}>
                <CategoriesPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/moderation"
            element={
              <RequireRole roles={['platform_admin']}>
                <ModerationPage />
              </RequireRole>
            }
          />
          <Route path="*" element={<NotFoundView />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
