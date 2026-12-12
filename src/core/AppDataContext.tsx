import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { loadData, saveData, type AppData } from './storage';

interface AppDataValue {
  data: AppData;
  update: (fn: (d: AppData) => AppData) => void;
}

const AppDataContext = createContext<AppDataValue | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadData());

  const latest = useRef(data);

  const update = useCallback((fn: (d: AppData) => AppData) => {
    const next = fn(latest.current);
    latest.current = next;
    setData(next);
    saveData(next);
  }, []);

  const value = useMemo(() => ({ data, update }), [data, update]);

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData는 AppDataProvider 안에서만 쓸 수 있어요');
  return ctx;
}
