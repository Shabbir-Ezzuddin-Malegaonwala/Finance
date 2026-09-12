import { useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, X } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ALL_EXPORT_COLUMNS } from '@/features/export/exportConfig';
import { cn } from '@/lib/utils';
import { EXPORT_COLUMN_LABELS, type ExportColumn } from '@/types/api';

function SortableChip({ column, onRemove }: { column: ExportColumn; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: column,
  });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex items-center gap-2 rounded-full bg-surface py-1.5 pl-2 pr-3 text-sm text-foreground',
        isDragging && 'opacity-60',
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Reorder ${EXPORT_COLUMN_LABELS[column]}`}
        className="cursor-grab touch-none rounded p-1 text-muted-foreground active:cursor-grabbing"
      >
        <GripVertical className="h-4 w-4" aria-hidden="true" />
      </button>
      {EXPORT_COLUMN_LABELS[column]}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${EXPORT_COLUMN_LABELS[column]}`}
        className="ml-auto rounded-full p-0.5 text-muted-foreground hover:text-foreground"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </li>
  );
}

export function ColumnPicker({
  selected,
  onChange,
}: {
  selected: ExportColumn[];
  onChange: (next: ExportColumn[]) => void;
}) {
  const [search, setSearch] = useState('');
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const availableColumns = ALL_EXPORT_COLUMNS.filter((column) =>
    EXPORT_COLUMN_LABELS[column].toLowerCase().includes(search.toLowerCase()),
  );

  const toggleColumn = (column: ExportColumn, checked: boolean) => {
    onChange(checked ? [...selected, column] : selected.filter((entry) => entry !== column));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const fromIndex = selected.indexOf(active.id as ExportColumn);
    const toIndex = selected.indexOf(over.id as ExportColumn);
    const reordered = [...selected];
    reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, active.id as ExportColumn);
    onChange(reordered);
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="rounded-xl border border-border p-3">
        <div className="flex items-center justify-between gap-2 pb-2">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search columns…"
            aria-label="Search columns"
            className="h-8 border-transparent bg-surface text-xs"
          />
        </div>
        <div className="flex items-center justify-between pb-2 text-xs text-muted-foreground">
          <span>Available columns</span>
          <div className="flex gap-2">
            <button
              type="button"
              className="font-medium text-primary"
              onClick={() => onChange([...ALL_EXPORT_COLUMNS])}
            >
              Select all
            </button>
            <button
              type="button"
              className="font-medium text-muted-foreground"
              onClick={() => onChange([])}
            >
              Clear
            </button>
          </div>
        </div>
        <ul className="space-y-1">
          {availableColumns.map((column) => {
            const isSelected = selected.includes(column);
            return (
              <li
                key={column}
                className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-surface"
              >
                <Checkbox
                  id={`export-column-${column}`}
                  checked={isSelected}
                  onCheckedChange={(checked) => toggleColumn(column, checked === true)}
                />
                <Label
                  htmlFor={`export-column-${column}`}
                  className="cursor-pointer text-sm font-normal"
                >
                  {EXPORT_COLUMN_LABELS[column]}
                </Label>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="rounded-xl border border-border p-3">
        <p className="pb-2 text-xs text-muted-foreground">
          Selected columns · drag to reorder ({selected.length}/{ALL_EXPORT_COLUMNS.length})
        </p>
        {selected.length === 0 ? (
          <p className="rounded-md bg-surface px-3 py-6 text-center text-xs text-muted-foreground">
            Pick at least one column
          </p>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={selected} strategy={verticalListSortingStrategy}>
              <ul className="space-y-1.5">
                {selected.map((column) => (
                  <SortableChip
                    key={column}
                    column={column}
                    onRemove={() => toggleColumn(column, false)}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </div>
  );
}
