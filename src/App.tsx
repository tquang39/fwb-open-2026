import React, { Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppHeader } from './components/AppHeader';
import { BottomNav } from './components/BottomNav';
import { LiquidGlassDefs } from './components/liquid-glass';
import { MatchWinnerPopup } from './components/MatchWinnerPopup';
import { PlayerIdentityModal } from './components/PlayerIdentityModal';
import { PodiumReadyPushToast } from './components/PodiumReadyBanner';
import { TournamentProvider, useTournament } from './context/TournamentContext';
import { initAudioUnlockListeners } from './lib/celebrationAudio';
import { BracketPage } from './pages/BracketPage';
import { LivePage } from './pages/LivePage';
import { RefereePage } from './pages/RefereePage';
import { RulesPage } from './pages/RulesPage';

const AdminPage = React.lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);

const AppShell: React.FC = () => {
  const location = useLocation();
  const { loading } = useTournament();
  const isAdminRoute = location.pathname.startsWith('/admin');

  useEffect(() => initAudioUnlockListeners(), []);

  if (isAdminRoute) {
    return (
      <Suspense
        fallback={
          <div className="min-h-dvh bg-canvas flex items-center justify-center p-8 text-[13px] font-bold text-ink-muted">
            Đang mở trang điều hành Ban Tổ Chức...
          </div>
        }
      >
        <AdminPage />
      </Suspense>
    );
  }

  return (
    <div className="min-h-dvh bg-border/50 flex justify-center">
      <LiquidGlassDefs />
      <div className="w-full max-w-[460px] md:max-w-[860px] min-h-dvh stadium-ambient-bg flex flex-col relative shadow-sm">
        <AppHeader />

        <main className="flex-1 pb-nav-safe">
          {loading ? (
            <div className="p-8 text-center text-[13px] font-bold text-ink-muted">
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
        <MatchWinnerPopup />
        <PodiumReadyPushToast />
        <PlayerIdentityModal />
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
