'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Menu, Bell } from 'lucide-react';
import clsx from 'clsx';

interface TopBarProps {
  onMenuToggle: () => void;
  notificationCount?: number;
}

const pageTitles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/reports': 'Reports',
  '/inventory': 'Inventory',
  '/analytics': 'Analytics',
  '/notifications': 'Notifications',
  '/audit-log': 'Audit Log',
  '/admin/settings': 'Admin Settings',
};

function getBreadcrumbTitle(pathname: string): string {
  // Check exact match
  if (pageTitles[pathname]) return pageTitles[pathname];

  // Check prefix matches for nested routes
  for (const [path, title] of Object.entries(pageTitles)) {
    if (pathname.startsWith(path + '/')) return title;
  }

  return 'StockPulse';
}

export default function TopBar({
  onMenuToggle,
  notificationCount = 0,
}: TopBarProps) {
  const pathname = usePathname();
  const title = getBreadcrumbTitle(pathname);

  return (
    <header className="sticky top-0 z-20 backdrop-blur-lg bg-white/5 border-b border-white/10">
      <div className="flex items-center justify-between h-16 px-4 lg:px-6">
        {/* Left: hamburger (mobile) + title/breadcrumb */}
        <div className="flex items-center gap-3">
          <button
            onClick={onMenuToggle}
            className="p-2 rounded-xl text-white/60 hover:text-white hover:bg-white/10 transition-colors lg:hidden"
            aria-label="Toggle menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Mobile title */}
          <h1 className="text-lg font-semibold text-white lg:hidden">{title}</h1>

          {/* Desktop breadcrumb */}
          <nav className="hidden lg:flex items-center gap-2 text-sm">
            <Link
              href="/dashboard"
              className="text-white/40 hover:text-white/60 transition-colors"
            >
              Home
            </Link>
            <span className="text-white/20">/</span>
            <span className="text-white font-medium">{title}</span>
          </nav>
        </div>

        {/* Right: notification bell */}
        <Link
          href="/notifications"
          className={clsx(
            'relative p-2 rounded-xl transition-colors',
            pathname === '/notifications'
              ? 'text-white bg-white/10'
              : 'text-white/60 hover:text-white hover:bg-white/10'
          )}
          aria-label="Notifications"
        >
          <Bell className="w-5 h-5" />
          {notificationCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-[10px] font-bold text-white shadow-lg shadow-red-500/30">
              {notificationCount > 99 ? '99+' : notificationCount}
            </span>
          )}
        </Link>
      </div>
    </header>
  );
}
