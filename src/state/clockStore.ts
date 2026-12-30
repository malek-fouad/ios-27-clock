import { createContext, useContext } from 'react';
import type { Dispatch } from 'react';
import type { ClockStoreState } from '../types/clock';
import type { ClockAction } from './clockReducer';

export interface ClockContextValue {
  state: ClockStoreState;
  dispatch: Dispatch<ClockAction>;
}

export const ClockContext = createContext<ClockContextValue | null>(null);

export function useClock(): ClockContextValue {
  const ctx = useContext(ClockContext);
  if (!ctx) {
    throw new Error('useClock must be used within a ClockProvider');
  }
  return ctx;
}
