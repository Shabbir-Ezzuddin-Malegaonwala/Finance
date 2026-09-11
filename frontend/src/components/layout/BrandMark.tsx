import { cn } from '@/lib/utils';

export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
        <path d="M11 1h16v16h-6V7H11z" fill="#FFC01E" />
        <path d="M11 9a8 8 0 1 0 8 8" fill="none" stroke="#1FCB4F" strokeWidth="6" />
      </svg>
      <span className="text-[22px] font-semibold tracking-tight text-white">Loopr</span>
    </span>
  );
}
