import { useContext } from 'react';
import {
  PreferencesContext,
  type PreferencesContextValue,
} from '@/features/preferences/PreferencesProvider';

export function usePreferences(): PreferencesContextValue {
  const preferences = useContext(PreferencesContext);
  if (!preferences) throw new Error('usePreferences must be used inside PreferencesProvider');
  return preferences;
}
