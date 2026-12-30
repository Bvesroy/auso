/**
 * AUSO — Services React Context
 *
 * Provides the provider-independent AusoServices container to all pages and components.
 */

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { AusoServices } from '../types/services';
import { createMockServices } from '../services';

const ServicesContext = createContext<AusoServices | null>(null);

export interface ServicesProviderProps {
  children: ReactNode;
  services?: AusoServices;
}

export function ServicesProvider({ children, services }: ServicesProviderProps) {
  const value = useMemo<AusoServices>(
    () => services ?? createMockServices(),
    [services],
  );

  return (
    <ServicesContext.Provider value={value}>
      {children}
    </ServicesContext.Provider>
  );
}

export function useServices(): AusoServices {
  const ctx = useContext(ServicesContext);
  if (!ctx) {
    throw new Error('useServices must be used within a ServicesProvider');
  }
  return ctx;
}
