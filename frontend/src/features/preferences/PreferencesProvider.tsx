import { createContext, useMemo } from 'react';
import { useAuth } from '@/features/auth/useAuth';
import { formatCurrency, formatDate, formatSignedAmount } from '@/lib/format';
import { DEFAULT_PREFERENCES, type Preferences, type TransactionCategory } from '@/types/api';

export type PreferencesContextValue = {
  preferences: Preferences;
  pageSize: Preferences['pageSize'];
  defaultGranularity: Preferences['defaultGranularity'];
  defaultExportPreset: Preferences['defaultExportPreset'];
  formatDate: (iso: string) => string;
  formatCurrency: (amount: number) => string;
  formatInteger: (value: number) => string;
  formatSignedAmount: (amount: number, category: TransactionCategory) => string;
};

export const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const preferences = user?.preferences ?? DEFAULT_PREFERENCES;

  const value = useMemo<PreferencesContextValue>(
    () => ({
      preferences,
      pageSize: preferences.pageSize,
      defaultGranularity: preferences.defaultGranularity,
      defaultExportPreset: preferences.defaultExportPreset,
      formatDate: (iso) => formatDate(iso, preferences.dateFormat),
      formatCurrency: (amount) => formatCurrency(amount, preferences.numberLocale),
      formatInteger: (value) => new Intl.NumberFormat(preferences.numberLocale).format(value),
      formatSignedAmount: (amount, category) =>
        formatSignedAmount(amount, category, preferences.numberLocale),
    }),
    [preferences],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}
