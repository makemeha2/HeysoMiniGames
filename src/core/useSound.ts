import { useCallback } from 'react';
import { useAppData } from './AppDataContext';
import { playSound, type SoundName } from './sound';

export function useSound(): (name: SoundName) => void {
  const { data } = useAppData();
  const settings = data.settings;
  return useCallback((name: SoundName) => playSound(name, settings), [settings]);
}
