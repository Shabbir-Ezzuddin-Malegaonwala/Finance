const KB = 1024;
const MB = KB * 1024;

export function formatBytes(bytes: number | null): string {
  if (bytes === null) return '—';
  if (bytes >= MB) return `${(bytes / MB).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / KB))} KB`;
}
