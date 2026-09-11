import { useState } from 'react';
import { cn } from '@/lib/utils';

export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0]}${words[words.length - 1]![0]}`.toUpperCase();
}

export function Avatar({
  src,
  name,
  size = 40,
  className,
}: {
  src?: string;
  name: string;
  size?: number;
  className?: string;
}) {
  const [imageFailed, setImageFailed] = useState(false);

  if (src && !imageFailed) {
    return (
      <img
        src={src}
        alt=""
        onError={() => setImageFailed(true)}
        style={{ width: size, height: size }}
        className={cn('shrink-0 rounded-lg bg-surface object-cover', className)}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: size * 0.375 }}
      className={cn(
        'grid shrink-0 place-items-center rounded-lg bg-[rgba(31,203,79,0.15)] font-semibold text-primary',
        className,
      )}
    >
      {getInitials(name)}
    </span>
  );
}
