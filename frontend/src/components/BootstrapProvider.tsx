'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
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
  const load = async () => {
    const r = await api.bootstrap();
    if (r.ok) setBootstrap(r.data);
  };
  useEffect(() => {
    load();
  }, []);
  return <Ctx.Provider value={{ bootstrap, reload: load }}>{children}</Ctx.Provider>;
}
