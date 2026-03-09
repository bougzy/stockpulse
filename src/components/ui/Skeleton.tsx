'use client';

import clsx from 'clsx';

interface SkeletonProps {
  width?: string;
  height?: string;
  className?: string;
  rounded?: boolean;
}

export default function Skeleton({
  width,
  height,
  className,
  rounded = false,
}: SkeletonProps) {
  return (
    <div
      className={clsx(
        'relative overflow-hidden bg-white/10',
        rounded ? 'rounded-full' : 'rounded-xl',
        className
      )}
      style={{ width, height }}
    >
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
    </div>
  );
}
