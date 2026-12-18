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
      className="fixed bottom-0 left-0 right-0 z-40 flex justify-center px-3 pb-safe pointer-events-none"
    >
      <div className="mb-2.5 w-full max-w-[436px] md:max-w-[560px] glass-dock rounded-[26px] p-1.5 pointer-events-auto">
        <div className="flex items-center gap-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex-1 min-h-[54px] rounded-[20px] flex flex-col items-center justify-center gap-1 transition-all ${
                  isActive
                    ? 'bg-navy-950/92 text-white font-extrabold shadow-[0_6px_16px_rgba(11,31,58,0.26),inset_0_1px_0_rgba(255,255,255,0.26)]'
                    : 'text-ink/75 font-semibold hover:bg-white/45 hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`w-5 h-5 ${
                      isActive ? 'stroke-[2.3] text-gold' : 'stroke-[1.9]'
                    }`}
                  />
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
