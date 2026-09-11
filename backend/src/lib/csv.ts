import { stringify } from 'csv-stringify';

export const CSV_COLUMN_LABELS = {
  id: 'ID',
  date: 'Date',
  amount: 'Amount',
  category: 'Category',
  status: 'Status',
  userId: 'User ID',
  userName: 'User Name',
} as const;

export type CsvColumn = keyof typeof CSV_COLUMN_LABELS;

export const CSV_COLUMNS = Object.keys(CSV_COLUMN_LABELS) as [CsvColumn, ...CsvColumn[]];

export type CsvRow = Record<CsvColumn, string>;

const FORMULA_PREFIX = /^[=+\-@]/;

const guardCsvCell = (cell: string) => (FORMULA_PREFIX.test(cell) ? `'${cell}` : cell);

export const createCsvStream = (columns: CsvColumn[]) =>
  stringify({
    bom: true,
    header: true,
    record_delimiter: '\r\n',
    columns: columns.map((column) => ({ key: column, header: CSV_COLUMN_LABELS[column] })),
    cast: { string: guardCsvCell },
  });
