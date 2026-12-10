'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { MoreVertical } from 'lucide-react';

export interface RowActionItem {
  label: string;
  icon?: React.ReactNode;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  variant?: 'default' | 'danger';
}

interface RowActionsMenuProps {
  items: RowActionItem[];
  ariaLabel?: string;
}

/**
 * Compact 3-dot dropdown menu for table row actions.
 * Uses fixed positioning from the trigger rect so DataTable overflow containers never clip the menu.
 */
export function RowActionsMenu({ items, ariaLabel = 'Row actions' }: RowActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyOrScroll = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      setOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyOrScroll);
    window.addEventListener('scroll', handleKeyOrScroll, true);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyOrScroll);
      window.removeEventListener('scroll', handleKeyOrScroll, true);
    };
  }, [open]);

  const handleToggle = () => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const menuWidth = 152;
      const estimatedHeight = items.length * 36 + 12;
      const openUpward = rect.bottom + estimatedHeight > window.innerHeight - 12;

      setCoords({
        top: openUpward ? Math.max(8, rect.top - estimatedHeight - 4) : rect.bottom + 4,
        left: Math.max(8, rect.right - menuWidth),
      });
    }
    setOpen((prev) => !prev);
  };

  return (
    <div className="inline-flex justify-center">
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-label={ariaLabel}
        aria-expanded={open}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {open && (
        <div
          ref={menuRef}
          style={{ top: coords.top, left: coords.left }}
          className="fixed z-50 w-38 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
        >
          {items.map((item) => {
            const colorClass =
              item.variant === 'danger'
                ? 'text-red-600 hover:bg-red-50'
                : 'text-slate-700 hover:bg-slate-100';

            const baseClass = `flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition disabled:opacity-50 ${colorClass}`;

            if (item.href) {
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={baseClass}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            }

            return (
              <button
                key={item.label}
                type="button"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onClick?.();
                }}
                className={baseClass}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
