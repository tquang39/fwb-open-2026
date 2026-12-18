import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Activity, BarChart3, BookOpen, ShieldCheck } from 'lucide-react';
import { GlassLens } from './liquid-glass';

const NAV_ITEMS = [
  { to: '/', label: 'Sân Live', icon: Activity },
  { to: '/bracket', label: 'Bảng & Nhánh', icon: BarChart3 },
  { to: '/referee', label: 'Trọng tài', icon: ShieldCheck },
  { to: '/rules', label: 'Luật & Giải', icon: BookOpen },
] as const;

export const BottomNav: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const activePath =
    NAV_ITEMS.find((item) =>
      item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
    )?.to ?? '/';

  return (
    <nav
      aria-label="Điều hướng chính"
      className="fixed bottom-0 left-0 right-0 z-40 flex justify-center px-3 pb-safe pointer-events-none"
    >
      <div
        role="tablist"
        aria-label="Điều hướng chính"
        data-glass-host=""
        className="relative isolate mb-2.5 w-full max-w-[436px] md:max-w-[560px] rounded-[22px] bg-white border border-border p-1.5 flex items-center gap-1 shadow-[0_8px_24px_-4px_rgba(11,31,58,0.14)] pointer-events-auto"
      >
        <GlassLens value={activePath} />

        {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
          const isActive = activePath === to;
          return (
            <button
              key={to}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => navigate(to)}
              className="relative flex-1 min-h-[52px] rounded-[16px] flex flex-col items-center justify-center gap-1 cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              {isActive && (
                <span
                  data-glass-highlight=""
                  className="absolute inset-0 rounded-[16px] bg-navy-950 [[data-glass-moving]_&]:opacity-0"
                />
              )}
              <span
                className={`relative z-20 flex flex-col items-center justify-center gap-1 ${
                  isActive
                    ? 'text-white font-extrabold [[data-glass-traveling]_&]:text-ink-muted'
                    : 'text-ink-muted font-semibold'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.3]' : 'stroke-[1.9]'}`} />
                <span className="text-[11px] leading-none">{label}</span>
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
