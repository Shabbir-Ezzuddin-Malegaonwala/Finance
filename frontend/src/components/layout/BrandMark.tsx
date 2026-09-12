import { cn } from '@/lib/utils';

export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <img src="/brand-mark.png" alt="" width={30} height={32} className="h-8 w-auto" />
      <span className="text-[26px] font-bold tracking-tight text-white">Loopr</span>
    </span>
  );
}
