import { useState } from 'react';
import { Outlet, useSearchParams } from 'react-router-dom';
import { DevToolbar } from './DevToolbar';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

export function AppShell() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedAreaId = searchParams.get('area') ?? undefined;

  function handleSelectArea(areaId?: string) {
    const next = new URLSearchParams(searchParams);
    if (areaId) {
      next.set('area', areaId);
    } else {
      next.delete('area');
    }
    setSearchParams(next);
  }

  return (
    <div className="flex min-h-screen bg-[#F6F4EE]">
      <Sidebar
        areaParam={selectedAreaId}
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          selectedAreaId={selectedAreaId}
          onSelectArea={handleSelectArea}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>

      <DevToolbar />
    </div>
  );
}
