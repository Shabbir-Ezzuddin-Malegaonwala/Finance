import { useState } from 'react';
import { Loader2, RotateCcw, Sparkles } from 'lucide-react';
import { HelpHint } from '@/components/common/HelpHint';
import { useAlertChips } from '@/components/feedback/AlertChips';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EXPORT_PRESETS } from '@/features/export/exportConfig';
import { usePreferencesQuery, useUpdatePreferences } from '@/features/settings/useSettings';
import { DATE_FORMAT_PATTERNS, NUMBER_LOCALES, formatCurrency, formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  DEFAULT_PREFERENCES,
  TREND_GRANULARITY_LABELS,
  type EmailDigest,
  type ExportPreset,
  type PageSize,
  type Preferences,
  type TrendGranularity,
} from '@/types/api';

// Fixed sample so the preview is stable and the option labels double as examples.
const SAMPLE_DATE = '2024-04-20T08:34:12.000Z';
const SAMPLE_AMOUNT = 12345.67;

type Option<V> = { value: V; label: string };

const PAGE_SIZE_OPTIONS: Option<PageSize>[] = [10, 25, 50, 100].map((size) => ({
  value: size as PageSize,
  label: `${size} rows per page`,
}));

const DATE_FORMAT_OPTIONS: Option<Preferences['dateFormat']>[] = DATE_FORMAT_PATTERNS.map(
  (pattern) => ({ value: pattern, label: formatDate(SAMPLE_DATE, pattern) }),
);

const NUMBER_LOCALE_OPTIONS = (Object.keys(NUMBER_LOCALES) as Preferences['numberLocale'][]).map(
  (locale) => ({ value: locale, label: NUMBER_LOCALES[locale] }),
);

const GRANULARITY_OPTIONS = (Object.keys(TREND_GRANULARITY_LABELS) as TrendGranularity[]).map(
  (granularity) => ({ value: granularity, label: TREND_GRANULARITY_LABELS[granularity] }),
);

const EXPORT_PRESET_OPTIONS = (Object.keys(EXPORT_PRESETS) as ExportPreset[]).map((preset) => ({
  value: preset,
  label: EXPORT_PRESETS[preset].label,
}));

const EMAIL_DIGEST_OPTIONS: Option<EmailDigest>[] = [
  { value: 'off', label: 'Off' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

const PREFERENCE_KEYS = Object.keys(DEFAULT_PREFERENCES) as (keyof Preferences)[];

export function isSamePreferences(a: Preferences, b: Preferences): boolean {
  return PREFERENCE_KEYS.every((key) => a[key] === b[key]);
}

function PreferenceSelect<V extends string | number>({
  id,
  label,
  help,
  hint,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  help: string;
  hint?: string;
  value: V;
  options: Option<V>[];
  onChange: (value: V) => void;
}) {
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <Label htmlFor={id}>{label}</Label>
        <HelpHint label={label} text={help} />
      </div>
      <Select
        value={String(value)}
        onValueChange={(next) => {
          const match = options.find((option) => String(option.value) === next);
          if (match) onChange(match.value);
        }}
      >
        <SelectTrigger
          id={id}
          aria-describedby={hintId}
          className="rounded-full border-transparent"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={String(option.value)} value={String(option.value)}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hint ? (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function Fieldset({
  legend,
  description,
  children,
}: {
  legend: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold uppercase tracking-wide text-primary">
        {legend}
      </legend>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function LivePreview({ form, dirty }: { form: Preferences; dirty: boolean }) {
  const granularity = GRANULARITY_OPTIONS.find(
    (option) => option.value === form.defaultGranularity,
  );
  const preset = EXPORT_PRESET_OPTIONS.find((option) => option.value === form.defaultExportPreset);

  return (
    <aside
      data-testid="settings-preview"
      className="animate-fade-up rounded-2xl bg-card p-6 xl:sticky xl:top-6"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Live preview</h2>
        <span
          className={cn(
            'rounded-full px-3 py-1 text-xs font-medium transition-colors',
            dirty ? 'bg-accent/20 text-accent' : 'bg-primary/20 text-primary',
          )}
        >
          {dirty ? 'Unsaved changes' : 'Saved'}
        </span>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        How a transaction will read with the selected format and locale.
      </p>

      <div className="mt-5 rounded-2xl border border-dashed border-border bg-surface/60 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="truncate font-medium">Consulting invoice · Aarav Mehta</p>
            <p
              data-testid="settings-preview-date"
              className="mt-1 text-sm tabular-nums text-muted-foreground"
            >
              {formatDate(SAMPLE_DATE, form.dateFormat)}
            </p>
          </div>
          <p
            data-testid="settings-preview-amount"
            className="shrink-0 text-2xl font-semibold tabular-nums text-primary"
          >
            {formatCurrency(SAMPLE_AMOUNT, form.numberLocale)}
          </p>
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <dt className="text-muted-foreground">Rows per page</dt>
        <dd className="text-right font-medium tabular-nums">{form.pageSize}</dd>
        <dt className="text-muted-foreground">Trend granularity</dt>
        <dd className="text-right font-medium">{granularity?.label}</dd>
        <dt className="text-muted-foreground">Export preset</dt>
        <dd className="text-right font-medium">{preset?.label}</dd>
        <dt className="text-muted-foreground">Email digest</dt>
        <dd className="text-right font-medium capitalize">{form.emailDigest}</dd>
      </dl>
    </aside>
  );
}

function SettingsForm({ saved }: { saved: Preferences }) {
  const [draft, setDraft] = useState<Preferences | null>(null);
  const { pushChip, pushApiErrorChip } = useAlertChips();
  const updatePreferences = useUpdatePreferences();

  const form = draft ?? saved;
  const dirty = !isSamePreferences(form, saved);

  const setField = <K extends keyof Preferences>(key: K, value: Preferences[K]) =>
    setDraft({ ...form, [key]: value });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!dirty || updatePreferences.isPending) return;
    updatePreferences.mutate(form, {
      onSuccess: () => {
        setDraft(null);
        pushChip('Preferences saved', 'success');
      },
      onError: pushApiErrorChip,
    });
  };

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
      <form
        data-testid="settings-form"
        className="animate-fade-up space-y-8 rounded-2xl bg-card p-6 xl:col-span-2"
        onSubmit={handleSubmit}
        noValidate
      >
        <div>
          <h2 className="text-[28px] font-bold text-foreground">Preferences</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Formatting and defaults apply everywhere once saved.
          </p>
        </div>

        <Fieldset legend="Display" description="How dates, amounts and tables are shown.">
          <PreferenceSelect
            id="pref-date-format"
            label="Date format"
            help="How dates look everywhere."
            value={form.dateFormat}
            options={DATE_FORMAT_OPTIONS}
            onChange={(value) => setField('dateFormat', value)}
          />
          <PreferenceSelect
            id="pref-number-locale"
            label="Number locale"
            help="How numbers are grouped — currency stays USD."
            hint="Currency stays USD; only grouping and decimals change."
            value={form.numberLocale}
            options={NUMBER_LOCALE_OPTIONS}
            onChange={(value) => setField('numberLocale', value)}
          />
          <PreferenceSelect
            id="pref-page-size"
            label="Rows per page"
            help="How many rows a table shows."
            value={form.pageSize}
            options={PAGE_SIZE_OPTIONS}
            onChange={(value) => setField('pageSize', value)}
          />
        </Fieldset>

        <Fieldset legend="Defaults" description="Starting points for charts and exports.">
          <PreferenceSelect
            id="pref-granularity"
            label="Trend granularity"
            help="Which chart view opens first."
            value={form.defaultGranularity}
            options={GRANULARITY_OPTIONS}
            onChange={(value) => setField('defaultGranularity', value)}
          />
          <PreferenceSelect
            id="pref-export-preset"
            label="Export preset"
            help="Which columns Export starts with."
            value={form.defaultExportPreset}
            options={EXPORT_PRESET_OPTIONS}
            onChange={(value) => setField('defaultExportPreset', value)}
          />
        </Fieldset>

        <Fieldset legend="Notifications" description="Email summaries of your activity.">
          <PreferenceSelect
            id="pref-email-digest"
            label="Email digest"
            help="Summary emails — stored only, not sent in this version."
            value={form.emailDigest}
            options={EMAIL_DIGEST_OPTIONS}
            onChange={(value) => setField('emailDigest', value)}
          />
        </Fieldset>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {dirty ? 'You have unsaved changes.' : 'Everything is saved.'}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDraft(DEFAULT_PREFERENCES)}
              disabled={updatePreferences.isPending}
            >
              <RotateCcw aria-hidden="true" />
              Reset to defaults
            </Button>
            <Button type="submit" disabled={!dirty || updatePreferences.isPending}>
              {updatePreferences.isPending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles aria-hidden="true" />
              )}
              Save preferences
            </Button>
          </div>
        </div>
      </form>

      <LivePreview form={form} dirty={dirty} />
    </div>
  );
}

function SettingsSkeleton() {
  return (
    <div
      data-testid="settings-skeleton"
      aria-busy="true"
      className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3"
    >
      <div className="space-y-6 rounded-2xl bg-card p-6 xl:col-span-2">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-10 rounded-full" />
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <Skeleton className="h-10 w-36 rounded-full" />
          <Skeleton className="h-10 w-36 rounded-full" />
        </div>
      </div>
      <div className="space-y-4 rounded-2xl bg-card p-6">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-20" />
      </div>
    </div>
  );
}

export function SettingsPage() {
  const preferencesQuery = usePreferencesQuery();

  if (preferencesQuery.isError) {
    return (
      <section className="animate-fade-up rounded-2xl bg-card p-6">
        <ErrorState
          title="Couldn't load your preferences"
          description="Your saved settings could not be fetched."
          action={{ label: 'Retry', onClick: () => preferencesQuery.refetch() }}
        />
      </section>
    );
  }
  if (preferencesQuery.isPending) return <SettingsSkeleton />;
  return <SettingsForm saved={preferencesQuery.data} />;
}
