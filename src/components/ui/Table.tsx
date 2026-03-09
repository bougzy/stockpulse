'use client';

import { ReactNode } from 'react';
import clsx from 'clsx';
import Skeleton from './Skeleton';

interface Column {
  key: string;
  label: string;
  render?: (value: unknown, row: Record<string, unknown>) => ReactNode;
}

interface TableProps {
  columns: Column[];
  data: Record<string, unknown>[];
  loading?: boolean;
  emptyMessage?: string;
  className?: string;
}

function TableSkeleton({ columns }: { columns: number }) {
  return (
    <>
      {Array.from({ length: 5 }).map((_, i) => (
        <tr key={i}>
          {Array.from({ length: columns }).map((_, j) => (
            <td key={j} className="px-4 py-3">
              <Skeleton height="20px" className="w-full" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export default function Table({
  columns,
  data,
  loading = false,
  emptyMessage = 'No data available',
  className,
}: TableProps) {
  return (
    <div className={clsx('w-full', className)}>
      {/* Desktop table */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-white/10">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="px-4 py-3 text-left text-xs font-semibold text-white/60 uppercase tracking-wider"
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {loading ? (
              <TableSkeleton columns={columns.length} />
            ) : data.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-12 text-center text-white/40 text-sm"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row, i) => (
                <tr
                  key={i}
                  className="hover:bg-white/5 transition-colors duration-150"
                >
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3 text-sm text-white/80">
                      {col.render
                        ? col.render(row[col.key], row)
                        : (row[col.key] as ReactNode)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile stacked cards */}
      <div className="sm:hidden space-y-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="backdrop-blur-lg bg-white/10 border border-white/20 rounded-xl p-4 space-y-3"
            >
              {columns.map((col) => (
                <Skeleton key={col.key} height="20px" className="w-full" />
              ))}
            </div>
          ))
        ) : data.length === 0 ? (
          <div className="backdrop-blur-lg bg-white/10 border border-white/20 rounded-xl p-8 text-center text-white/40 text-sm">
            {emptyMessage}
          </div>
        ) : (
          data.map((row, i) => (
            <div
              key={i}
              className="backdrop-blur-lg bg-white/10 border border-white/20 rounded-xl p-4 space-y-2"
            >
              {columns.map((col) => (
                <div key={col.key} className="flex justify-between items-start gap-2">
                  <span className="text-xs font-medium text-white/50 uppercase tracking-wider shrink-0">
                    {col.label}
                  </span>
                  <span className="text-sm text-white/80 text-right">
                    {col.render
                      ? col.render(row[col.key], row)
                      : (row[col.key] as ReactNode)}
                  </span>
                </div>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
