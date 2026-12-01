'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { api, type Bootstrap } from '@/lib/api';

const Ctx = createContext<{ bootstrap: Bootstrap | null; reload: () => void }>({
  bootstrap: null,
  reload: () => {},
});

export function useBootstrap() {
  return useContext(Ctx);
}

export function BootstrapProvider({ children }: { children: ReactNode }) {
  const [bootstrap, setBootstrap] = useState<Bootstrap | null>(null);
  const pathname = usePathname();
  const load = async () => {
    const r = await api.bootstrap();
    if (r.ok) setBootstrap(r.data);
  };
  useEffect(() => {
    // The public homepage and the login page need no authenticated data —
    // skip the bootstrap call there so they never hit a 401.
    if (pathname === '/' || pathname === '/login') return;
    load();
  }, [pathname]);
  return <Ctx.Provider value={{ bootstrap, reload: load }}>{children}</Ctx.Provider>;
}
