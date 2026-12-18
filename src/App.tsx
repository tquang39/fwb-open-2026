import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppHeader } from './components/AppHeader';
import { BottomNav } from './components/BottomNav';
import { TournamentProvider, useTournament } from './context/TournamentContext';
import { AdminPage } from './pages/AdminPage';
import { BracketPage } from './pages/BracketPage';
import { LivePage } from './pages/LivePage';
import { RefereePage } from './pages/RefereePage';
import { RulesPage } from './pages/RulesPage';

const AppShell: React.FC = () => {
  const location = useLocation();
  const { loading } = useTournament();
  const isAdminRoute = location.pathname.startsWith('/admin');

  if (isAdminRoute) {
    return <AdminPage />;
  }

  return (
    <div className="min-h-dvh bg-[#E2E8F0]/50 flex justify-center">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#F0F4F8] flex flex-col relative shadow-sm">
        <AppHeader />

        <main className="flex-1 pb-[84px]">
          {loading ? (
            <div className="p-8 text-center text-[13px] font-bold text-[#50647B]">
              Đang đồng bộ dữ liệu giải đấu...
            </div>
          ) : (
            <Routes>
              <Route path="/" element={<LivePage />} />
              <Route path="/bracket" element={<BracketPage />} />
              <Route path="/referee" element={<RefereePage />} />
              <Route path="/rules" element={<RulesPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </main>

        <BottomNav />
      </div>
    </div>
  );
};

export function App() {
  return (
    <BrowserRouter>
      <TournamentProvider>
        <AppShell />
      </TournamentProvider>
    </BrowserRouter>
  );
}

export default App;
