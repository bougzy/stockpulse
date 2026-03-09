'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  label: string;
  options: SelectOption[];
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  name?: string;
  className?: string;
}

export default function Select({
  label,
  options,
  value,
  onChange,
  error,
  required = false,
  disabled = false,
  name,
  className,
}: SelectProps) {
  const [focused, setFocused] = useState(false);
  const isFloating = focused || value.length > 0;

  return (
    <div className={clsx('relative w-full', className)}>
      <div className="relative">
        <select
          value={value}
          onChange={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          disabled={disabled}
          required={required}
          name={name}
          className={clsx(
            'peer w-full px-4 pt-5 pb-2 rounded-xl text-white bg-white/5 border backdrop-blur-sm appearance-none',
            'outline-none transition-all duration-200',
            error
              ? 'border-red-400/60 focus:border-red-400'
              : 'border-white/20 focus:border-indigo-400/60',
            disabled && 'opacity-50 cursor-not-allowed',
            !value && 'text-white/50'
          )}
        >
          <option value="" disabled className="bg-slate-900 text-white/50">
            Select an option
          </option>
          {options.map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              className="bg-slate-900 text-white"
            >
              {opt.label}
            </option>
          ))}
        </select>

        {/* Dropdown arrow */}
        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-white/40">
          <svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </div>

        <motion.label
          initial={false}
          animate={{
            y: isFloating ? -10 : 0,
            scale: isFloating ? 0.75 : 1,
            color: error
              ? 'rgb(248, 113, 113)'
              : focused
                ? 'rgb(129, 140, 248)'
                : 'rgba(255, 255, 255, 0.5)',
          }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="absolute left-4 top-3.5 origin-left pointer-events-none text-sm"
        >
          {label}
          {required && <span className="text-red-400 ml-0.5">*</span>}
        </motion.label>
      </div>

      {error && (
        <motion.p
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-1.5 text-xs text-red-400 pl-1"
        >
          {error}
        </motion.p>
      )}
    </div>
  );
}
