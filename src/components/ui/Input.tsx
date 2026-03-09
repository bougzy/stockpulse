'use client';

import { useState, InputHTMLAttributes } from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  label: string;
  type?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  name?: string;
}

export default function Input({
  label,
  type = 'text',
  value,
  onChange,
  error,
  required = false,
  disabled = false,
  placeholder,
  name,
  className,
  ...rest
}: InputProps) {
  const [focused, setFocused] = useState(false);
  const isFloating = focused || value.length > 0;

  return (
    <div className={clsx('relative w-full', className)}>
      <div className="relative">
        <input
          type={type}
          value={value}
          onChange={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          disabled={disabled}
          required={required}
          name={name}
          placeholder={focused ? placeholder : undefined}
          className={clsx(
            'peer w-full px-4 pt-5 pb-2 rounded-xl text-white bg-white/5 border backdrop-blur-sm',
            'outline-none transition-all duration-200',
            'placeholder:text-white/30',
            error
              ? 'border-red-400/60 focus:border-red-400'
              : 'border-white/20 focus:border-indigo-400/60',
            disabled && 'opacity-50 cursor-not-allowed'
          )}
          {...rest}
        />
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
