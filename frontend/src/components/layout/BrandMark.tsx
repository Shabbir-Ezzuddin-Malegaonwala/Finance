import { cn } from '@/lib/utils';

export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
        <path d="M12 3 H25 V16 H20 V8 H12 Z" fill="#FFC01E" />
        <path
          d="M14 24a8 8 0 1 1 6.5-12.8"
          fill="none"
          stroke="#1FCB4F"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </svg>
      <span className="text-[22px] font-semibold tracking-tight text-white">Loopr</span>
    </span>
  );
}
