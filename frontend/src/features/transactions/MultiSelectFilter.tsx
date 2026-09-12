import { Check, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

type MultiSelectOption = { value: string; label: string };

type MultiSelectFilterProps = {
  label: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (values: string[]) => void;
  testId?: string;
  renderOption?: (option: MultiSelectOption) => React.ReactNode;
};

export function MultiSelectFilter({
  label,
  options,
  selected,
  onChange,
  testId,
  renderOption,
}: MultiSelectFilterProps) {
  const toggle = (value: string) => {
    onChange(
      selected.includes(value) ? selected.filter((entry) => entry !== value) : [...selected, value],
    );
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          data-testid={testId}
          className="h-10 rounded-full border-border bg-surface font-normal"
        >
          {label}
          {selected.length > 0 ? (
            <span className="ml-1 rounded-full bg-primary/20 px-2 text-xs font-semibold text-primary">
              {selected.length}
            </span>
          ) : null}
          <ChevronDown className="h-4 w-4 opacity-60" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-1" align="start">
        <ul role="listbox" aria-label={label} aria-multiselectable="true">
          {options.map((option) => {
            const isSelected = selected.includes(option.value);
            return (
              <li key={option.value} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => toggle(option.value)}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-sm outline-none focus-visible:bg-surface',
                    isSelected ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  <span
                    className={cn(
                      'grid h-4 w-4 shrink-0 place-items-center rounded border border-border',
                      isSelected && 'border-primary bg-primary text-primary-foreground',
                    )}
                  >
                    {isSelected ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                  </span>
                  {renderOption ? renderOption(option) : option.label}
                </button>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
