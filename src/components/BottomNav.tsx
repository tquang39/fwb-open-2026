import React from 'react';
import { NavLink } from 'react-router-dom';
import { Activity, BarChart3, BookOpen, ShieldCheck } from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Sân Live', icon: Activity },
  { to: '/bracket', label: 'Bảng & Nhánh', icon: BarChart3 },
  { to: '/referee', label: 'Trọng tài', icon: ShieldCheck },
  { to: '/rules', label: 'Luật & Giải', icon: BookOpen },
];

export const BottomNav: React.FC = () => {
  return (
    <nav
      aria-label="Điều hướng chính"
      className="fixed bottom-0 left-0 right-0 z-40 flex justify-center pointer-events-none"
    >
      <div className="w-full max-w-[460px] md:max-w-[860px] bg-surface border-t border-border pb-safe pointer-events-auto shadow-[0_-4px_16px_rgba(11,31,58,0.06)]">
        <div className="min-h-[70px] px-2.5 py-1.5 flex items-center gap-1.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex-1 min-h-[54px] rounded-control flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive
                    ? 'bg-surface-tint text-ink font-extrabold'
                    : 'text-ink-muted font-semibold hover:bg-canvas/70'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.3]' : 'stroke-[1.9]'}`} />
                  <span className="text-[11px] leading-none">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </div>
    </nav>
  );
};
