'use client';

import { ReactNode } from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  animate?: boolean;
  delay?: number;
}

export default function GlassCard({
  children,
  className,
  animate = true,
  delay = 0,
}: GlassCardProps) {
  const baseClasses =
    'backdrop-blur-lg bg-white/10 border border-white/20 rounded-2xl shadow-xl p-6';

  if (!animate) {
    return <div className={clsx(baseClasses, className)}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: 'easeOut' }}
      className={clsx(baseClasses, className)}
    >
      {children}
    </motion.div>
  );
}
