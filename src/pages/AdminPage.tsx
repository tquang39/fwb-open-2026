import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Dices,
  FastForward,
  Lock,
  RotateCcw,
  Save,
  ShieldAlert,
  Trophy,
  Unlock,
  Users,
  Volume2,
} from 'lucide-react';
import type { CourtId, CourtScreenState, GroupId, MatchStatus, Side } from '../types/tournament';
import { GroupDrawModal } from '../components/GroupDrawModal';
import { MatchWinnerModal } from '../components/MatchWinnerPopup';
import { useTournament } from '../context/TournamentContext';
import {
  buildTestCelebrationPayload,
  type CelebrationPayload,
} from '../lib/celebration';
import { unlockAudioNow } from '../lib/celebrationAudio';
import {
  adminUpdateMatch,
  finishMatch,
  forceUnlockCourt,
  resetTournament,
  setManualGroupOrder,
  skipCourtWaiting,
  updateRefereePool,
  updateTournamentSettings,
} from '../lib/courtActions';
import { DEFAULT_REFEREE_POOL } from '../lib/seed';
import {
  computeStandings,
  formatPairPlayers,
  resolvePair,
  validateRefereePool,
} from '../lib/tournament';

const ADMIN_SESSION_KEY = 'fwb_admin_unlocked';

const COURT_STATE_LABEL: Record<CourtScreenState, string> = {
  handoff: 'Đang bàn giao máy',
  in_progress: 'Đang chấm điểm',
  waiting: 'Đang chờ sân kia',
  completed: 'Đã xong hết trận',
};

const MATCH_STATUS_LABEL: Record<MatchStatus, string> = {
  upcoming: 'Chưa đánh',
  in_progress: 'Đang đánh',
  finished: 'Đã xong',
};

export const AdminPage: React.FC = () => {
  const navigate = useNavigate();
  const { db } = useTournament();
  const expectedPin = String(import.meta.env.VITE_ADMIN_PIN || '202699');

  const [unlocked, setUnlocked] = useState(
    () => typeof window !== 'undefined' && window.sessionStorage.getItem(ADMIN_SESSION_KEY) === '1'
  );
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const [startTime, setStartTime] = useState(db.tournament.startTime);
  const [code1, setCode1] = useState(db.courts['1'].code);
  const [code2, setCode2] = useState(db.courts['2'].code);
  const [draftRefPool, setDraftRefPool] = useState<string[]>(
    db.tournament.refereePool ?? DEFAULT_REFEREE_POOL
  );

  useEffect(() => {
    setStartTime(db.tournament.startTime);
    setCode1(db.courts['1'].code);
    setCode2(db.courts['2'].code);
    setDraftRefPool(db.tournament.refereePool ?? DEFAULT_REFEREE_POOL);
  }, [db.tournament.startTime, db.tournament.refereePool, db.courts]);

  const [toast, setToast] = useState<string | null>(null);
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);
  const [showManualTieSection, setShowManualTieSection] = useState(false);
  const [showMatchesSection, setShowMatchesSection] = useState(false);
  const [openDrawModal, setOpenDrawModal] = useState(false);
  const [testPopupPayload, setTestPopupPayload] =
    useState<CelebrationPayload | null>(null);
  const [resetStep, setResetStep] = useState<0 | 1>(0);
  const [resetConfirmText, setResetConfirmText] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleUnlockPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === expectedPin) {
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
      setUnlocked(true);
      setPinError(null);
    } else {
      setPinError('Mã PIN Ban Tổ Chức không đúng.');
    }
  };

  if (!unlocked) {
    return (
      <div className="min-h-dvh bg-navy-950 text-white flex flex-col items-center justify-center p-5">
        <div className="w-full max-w-[380px] bg-navy-900 border border-navy-700 rounded-card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-extrabold text-gold">
              FWB OPEN 2026 · Ban Tổ Chức
            </span>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="min-h-[38px] px-2 text-[12px] font-bold text-ink-on-dark inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Về trang chủ
            </button>
          </div>
          <h1 className="font-display text-[26px] font-extrabold mb-1">
            Đăng nhập Ban Tổ Chức
          </h1>
          <p className="text-[12.5px] text-ink-on-dark mb-4">
            Nhập mã PIN điều hành giải của Ban Tổ Chức để tiếp tục.
          </p>
          <form onSubmit={handleUnlockPin} className="flex flex-col gap-3">
            <label htmlFor="admin-pin-input" className="sr-only">
              Mã PIN Ban Tổ Chức
            </label>
            <input
              id="admin-pin-input"
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Nhập mã PIN..."
              className="w-full min-h-[48px] px-3.5 py-3 rounded-control bg-navy-950 border border-navy-600 text-[18px] font-extrabold tracking-[4px] text-white"
            />
            {pinError && (
              <div role="alert" className="text-[12px] font-bold text-danger-bg">
                {pinError}
              </div>
            )}
            <button
              type="submit"
              className="w-full min-h-[48px] py-3 rounded-control bg-gold text-navy-950 font-extrabold text-[14.5px]"
            >
              Mở khóa quản trị
            </button>
          </form>
        </div>
      </div>
    );
  }

  const standingA = computeStandings(
    'A',
    db.matches,
    db.pairs,
    db.tournament.manualGroupOrder?.A ?? null
  );
  const standingB = computeStandings(
    'B',
    db.matches,
    db.pairs,
    db.tournament.manualGroupOrder?.B ?? null
  );
  const hasAnyUnresolvedTie = standingA.hasUnresolvedTie || standingB.hasUnresolvedTie;
  const manualTieExpanded = showManualTieSection || hasAnyUnresolvedTie;

  return (
    <div className="min-h-dvh bg-canvas pb-10">
      {/* Admin Topbar */}
      <div className="sticky top-0 z-30 pt-safe bg-navy-950 text-white shadow-sm">
        <div className="h-[60px] px-4 md:px-6 max-w-[780px] mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="min-h-[44px] inline-flex items-center gap-1.5 text-[13px] font-extrabold text-ink-on-dark"
          >
            <ArrowLeft className="w-4 h-4" />
            Về trang chủ
          </button>
          <span className="font-display text-[20px] font-extrabold text-gold tracking-[0.4px]">
            ĐIỀU HÀNH GIẢI
          </span>
          <button
            type="button"
            onClick={() => {
              window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
              setUnlocked(false);
            }}
            className="min-h-[44px] px-2 text-[12px] font-bold text-ink-on-dark inline-flex items-center gap-1"
          >
            <Lock className="w-3.5 h-3.5" />
            Khóa
          </button>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-navy-950 text-live-dark-ink border border-live px-4 py-2 rounded-full text-[12.5px] font-extrabold shadow-lg"
        >
          {toast}
        </div>
      )}

      <div className="max-w-[460px] md:max-w-[780px] mx-auto px-4 md:px-6 py-4 flex flex-col gap-4">
        {/* 0. Sunday Group Draw */}
        <section className="bg-navy-950 text-white rounded-card p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-gold">
              Bốc thăm hôm Chủ Nhật
            </div>
            <div className="text-[15.5px] font-extrabold mt-0.5">
              Chia lại Bảng A (4 cặp) &amp; Bảng B (4 cặp)
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpenDrawModal(true)}
            className="shrink-0 min-h-[44px] px-3.5 py-2 rounded-control bg-gold text-navy-950 text-[12.5px] font-extrabold inline-flex items-center gap-1.5"
          >
            <Dices className="w-4 h-4" />
            Bốc thăm
          </button>
        </section>

        {/* 0.5. Fixed Referee Pool */}
        {(() => {
          const refValidation = validateRefereePool(draftRefPool, db);
          const sortedPairs = Object.values(db.pairs).sort((a, b) => a.id.localeCompare(b.id));
          const togglePlayer = (name: string) => {
            setDraftRefPool((prev) =>
              prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
            );
          };

          return (
            <section className="bg-surface border border-border rounded-card p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[15.5px] font-extrabold text-ink flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-ink" />
                    Tổ trọng tài cố định
                  </h2>
                  <p className="text-[12px] text-ink-muted mt-0.5">
                    Chọn 1 người/cặp (tối ưu 6 người ở 6 cặp). Những người còn lại không phải bắt.
                  </p>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-full bg-surface-tint text-ink text-[11px] font-extrabold">
                  {draftRefPool.length} người ({refValidation.distinctPairCount}/{Object.keys(db.pairs).length} cặp)
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {sortedPairs.map((pair) => (
                  <div
                    key={pair.id}
                    className="rounded-control bg-surface-subtle border border-border p-2 flex items-center gap-2"
                  >
                    <span className="px-1.5 py-0.5 rounded-chip bg-navy-950 text-white text-[10.5px] font-extrabold shrink-0">
                      {pair.id}
                    </span>
                    <div className="flex-1 grid grid-cols-2 gap-1.5">
                      {pair.players.map((playerName) => {
                        const selected = draftRefPool.includes(playerName);
                        return (
                          <button
                            key={playerName}
                            type="button"
                            onClick={() => togglePlayer(playerName)}
                            className={`min-h-[40px] px-2.5 py-1.5 rounded-chip border text-[12px] font-extrabold inline-flex items-center justify-between gap-1 transition-colors ${
                              selected
                                ? 'bg-navy-950 border-navy-950 text-white'
                                : 'bg-surface border-border text-ink-muted'
                            }`}
                          >
                            <span className="truncate">{playerName}</span>
                            {selected && <Check className="w-3.5 h-3.5 text-gold shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div
                className={`rounded-control px-3 py-2 text-[12px] font-bold ${
                  refValidation.status === 'optimal'
                    ? 'bg-live-mint text-live-ink'
                    : refValidation.status === 'warning'
                    ? 'bg-handoff-bg text-handoff-ink'
                    : 'bg-danger-bg text-danger'
                }`}
              >
                {refValidation.message}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDraftRefPool([...DEFAULT_REFEREE_POOL])}
                  className="min-h-[44px] py-2.5 px-3 rounded-control bg-surface-tint text-ink text-[12.5px] font-extrabold"
                >
                  Mặc định (6 người)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await updateRefereePool(draftRefPool);
                    showToast('Đã lưu tổ trọng tài & cập nhật lịch!');
                  }}
                  className="min-h-[44px] py-2.5 px-3 rounded-control bg-navy-950 text-white text-[12.5px] font-extrabold inline-flex items-center justify-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  Lưu tổ trọng tài
                </button>
              </div>
            </section>
          );
        })()}

        {/* 0.75. Test Match Winner Popup & Audio */}
        <section className="bg-surface border border-border rounded-card p-4 flex flex-col gap-3">
          <div>
            <h2 className="text-[15.5px] font-extrabold text-ink flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-ink" />
              Thử Popup Vinh Danh &amp; Âm thanh
            </h2>
            <p className="text-[12px] text-ink-muted mt-0.5">
              Kiểm tra nhanh popup chúc mừng, âm thanh và rung trên điện thoại trước giờ thi đấu (không làm thay đổi dữ liệu giải).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                unlockAudioNow();
                setTestPopupPayload(
                  buildTestCelebrationPayload(db, 'normal', null)
                );
              }}
              className="min-h-[44px] px-3 py-2.5 rounded-control bg-navy-950 text-white text-[12.5px] font-extrabold inline-flex items-center justify-center gap-1.5 active:scale-[0.99] transition-transform"
            >
              <Volume2 className="w-4 h-4 text-gold" />
              Thử Trận thường
            </button>

            <button
              type="button"
              onClick={() => {
                unlockAudioNow();
                setTestPopupPayload(
                  buildTestCelebrationPayload(db, 'championship', null)
                );
              }}
              className="min-h-[44px] px-3 py-2.5 rounded-control bg-gold text-navy-950 text-[12.5px] font-extrabold inline-flex items-center justify-center gap-1.5 active:scale-[0.99] transition-transform"
            >
              <Trophy className="w-4 h-4" />
              Thử Chung kết
            </button>
          </div>

          <p className="text-[11.5px] text-ink-muted leading-snug">
            Tự động tắt popup trên 2 máy trọng tài (Sân 7 / Sân 8). Trên iPhone Safari không hỗ trợ rung web nên sẽ tự dùng hiệu ứng rung màn hình + âm thanh.
          </p>
        </section>

        {/* 1. General Settings + 2. Court Locks side-by-side on desktop */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="bg-surface border border-border rounded-card p-4 flex flex-col gap-3">
            <h2 className="text-[15.5px] font-extrabold text-ink">
              Cấu hình giờ &amp; mã sân
            </h2>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label
                  htmlFor="admin-start-time"
                  className="block text-[11px] font-bold text-ink-muted mb-1"
                >
                  Giờ bắt đầu
                </label>
                <input
                  id="admin-start-time"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full min-h-[42px] px-2.5 py-2 rounded-chip border border-border bg-surface-subtle text-[13px] font-extrabold"
                />
              </div>
              <div>
                <label
                  htmlFor="admin-code-1"
                  className="block text-[11px] font-bold text-ink-muted mb-1"
                >
                  Mã {db.courts['1'].name}
                </label>
                <input
                  id="admin-code-1"
                  type="text"
                  value={code1}
                  onChange={(e) => setCode1(e.target.value)}
                  className="w-full min-h-[42px] px-2.5 py-2 rounded-chip border border-border bg-surface-subtle text-[13px] font-extrabold tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="admin-code-2"
                  className="block text-[11px] font-bold text-ink-muted mb-1"
                >
                  Mã {db.courts['2'].name}
                </label>
                <input
                  id="admin-code-2"
                  type="text"
                  value={code2}
                  onChange={(e) => setCode2(e.target.value)}
                  className="w-full min-h-[42px] px-2.5 py-2 rounded-chip border border-border bg-surface-subtle text-[13px] font-extrabold tabular-nums"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                await updateTournamentSettings({
                  startTime,
                  court1Code: code1.trim() || '4108',
                  court2Code: code2.trim() || '7295',
                });
                showToast('Đã lưu giờ & mã sân');
              }}
              className="w-full min-h-[44px] mt-auto py-2.5 rounded-control bg-navy-950 text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              Lưu cấu hình
            </button>
          </section>

          <section className="bg-surface border border-border rounded-card p-4 flex flex-col gap-3">
            <h2 className="text-[15.5px] font-extrabold text-ink">
              Quản lý khóa máy 2 sân
            </h2>
            {(['1', '2'] as CourtId[]).map((cid) => {
              const c = db.courts[cid];
              return (
                <div
                  key={cid}
                  className="rounded-control bg-surface-subtle border border-border p-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-extrabold text-ink">
                      {c.name} · <span className="text-ink-muted">{COURT_STATE_LABEL[c.screenState]}</span>
                    </span>
                    <span className="text-[11px] font-bold text-ink-muted truncate">
                      {c.activeDeviceId
                        ? `Giữ bởi: ${c.activeDeviceLabel || c.activeDeviceId.slice(0, 8)}`
                        : 'Chưa có máy giữ'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!c.activeDeviceId}
                      onClick={async () => {
                        await forceUnlockCourt(cid);
                        showToast(`Đã gỡ khóa ${c.name}`);
                      }}
                      className="min-h-[40px] py-2 px-2.5 rounded-chip bg-surface border border-border text-[12px] font-extrabold text-ink inline-flex items-center justify-center gap-1 disabled:opacity-40"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      Gỡ khóa máy
                    </button>
                    <button
                      type="button"
                      disabled={c.screenState !== 'waiting'}
                      onClick={async () => {
                        await skipCourtWaiting(cid);
                        showToast(`Đã bỏ qua chờ trên ${c.name}`);
                      }}
                      className="min-h-[40px] py-2 px-2.5 rounded-chip bg-handoff-bg text-handoff-ink text-[12px] font-extrabold inline-flex items-center justify-center gap-1 disabled:opacity-40"
                    >
                      <FastForward className="w-3.5 h-3.5" />
                      Bỏ qua chờ
                    </button>
                  </div>
                </div>
              );
            })}
          </section>
        </div>

        {/* 3. Collapsible Manual Group Standings Override */}
        <section className="bg-surface border border-border rounded-card overflow-hidden">
          <button
            type="button"
            onClick={() => setShowManualTieSection((prev) => !prev)}
            aria-expanded={manualTieExpanded}
            className="w-full min-h-[56px] p-4 flex items-center justify-between gap-2 text-left"
          >
            <div>
              <h2 className="text-[15px] font-extrabold text-ink flex items-center gap-2">
                <span>Chốt thứ hạng vòng bảng (khi hòa sạch)</span>
                {hasAnyUnresolvedTie && (
                  <span className="px-2 py-0.5 rounded-chip bg-danger-bg text-danger text-[10.5px] font-extrabold">
                    Cần chốt tay
                  </span>
                )}
              </h2>
              <p className="text-[11.5px] text-ink-muted mt-0.5">
                Chỉ cần dùng khi các cặp bằng nhau mọi chỉ số. Bình thường hệ thống tự xếp hạng.
              </p>
            </div>
            {manualTieExpanded ? (
              <ChevronUp className="w-4 h-4 text-ink-muted shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" />
            )}
          </button>

          {manualTieExpanded && (
            <div className="px-4 pb-4 pt-1 grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-border-subtle">
              {(['A', 'B'] as GroupId[]).map((grp) => {
                const st = grp === 'A' ? standingA : standingB;
                const groupPairs = Object.values(db.pairs).filter((p) => p.group === grp);
                const currentOrder =
                  db.tournament.manualGroupOrder?.[grp] ?? st.rows.map((r) => r.pairId);

                return (
                  <div
                    key={grp}
                    className="rounded-control bg-surface-subtle border border-border p-3 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-extrabold text-ink">
                        Bảng {grp}{' '}
                        {st.hasUnresolvedTie && (
                          <span className="text-danger">· CẦN CHỐT TAY!</span>
                        )}
                      </span>
                      {db.tournament.manualGroupOrder?.[grp] && (
                        <button
                          type="button"
                          onClick={async () => {
                            await setManualGroupOrder(grp, null);
                            showToast(`Đã về xếp hạng tự động Bảng ${grp}`);
                          }}
                          className="text-[11.5px] font-extrabold text-ink-muted underline"
                        >
                          Dùng tự động
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {groupPairs.map((_, pos) => (
                        <div key={pos}>
                          <label
                            htmlFor={`manual-${grp}-${pos}`}
                            className="block text-[11px] font-bold text-ink-muted mb-1"
                          >
                            Hạng {pos + 1}
                          </label>
                          <select
                            id={`manual-${grp}-${pos}`}
                            value={currentOrder[pos] ?? ''}
                            onChange={async (e) => {
                              const chosen = e.target.value;
                              const next = [...currentOrder];
                              const oldIdx = next.indexOf(chosen);
                              if (oldIdx !== -1) {
                                next[oldIdx] = next[pos];
                              }
                              next[pos] = chosen;
                              await setManualGroupOrder(grp, next);
                              showToast(`Đã chốt thứ hạng Bảng ${grp}`);
                            }}
                            className="w-full min-h-[40px] px-2 py-1.5 rounded-chip border border-border bg-surface text-[12px] font-bold text-ink"
                          >
                            {groupPairs.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.id} ({p.players[0].split(' ').pop()} – {p.players[1].split(' ').pop()})
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 4. Collapsible Quick Match Editor (17 Matches) */}
        <section className="bg-surface border border-border rounded-card overflow-hidden">
          <button
            type="button"
            onClick={() => setShowMatchesSection((prev) => !prev)}
            aria-expanded={showMatchesSection}
            className="w-full min-h-[56px] p-4 flex items-center justify-between gap-2 text-left"
          >
            <div>
              <h2 className="text-[15px] font-extrabold text-ink">
                Can thiệp nhanh 17 trận đấu
              </h2>
              <p className="text-[11.5px] text-ink-muted mt-0.5">
                Chỉnh sửa điểm số, đổi cặp hoặc chốt thắng nhanh khi cần
              </p>
            </div>
            {showMatchesSection ? (
              <ChevronUp className="w-4 h-4 text-ink-muted shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" />
            )}
          </button>

          {showMatchesSection && (
            <div className="px-4 pb-4 pt-2 border-t border-border-subtle flex flex-col gap-2">
              {Object.values(db.matches)
                .sort((a, b) => a.round - b.round || a.court - b.court)
                .map((m) => {
                  const isOpen = expandedMatchId === m.id;
                  const resA = resolvePair(m.pairASource, db);
                  const resB = resolvePair(m.pairBSource, db);
                  const cSet = m.sets[m.currentSetIndex] ?? m.sets[0];

                  return (
                    <div
                      key={m.id}
                      className="rounded-control border border-border overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedMatchId(isOpen ? null : m.id)}
                        className="w-full min-h-[48px] px-3 py-2.5 bg-surface-subtle flex items-center justify-between gap-2 text-left"
                      >
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-extrabold text-ink truncate">
                            Trận {m.id.slice(1)} · {m.label}
                          </div>
                          <div className="text-[11.5px] text-ink-muted truncate">
                            {resA.displayName} gặp {resB.displayName} ·{' '}
                            <strong>
                              {cSet.a}–{cSet.b}
                            </strong>{' '}
                            ({MATCH_STATUS_LABEL[m.status]})
                          </div>
                        </div>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-ink-muted shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" />
                        )}
                      </button>

                      {isOpen && (
                        <div className="p-3 bg-surface border-t border-border-subtle flex flex-col gap-2.5 text-[12px]">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label
                                htmlFor={`score-a-${m.id}`}
                                className="block text-[11px] font-bold text-ink-muted mb-1"
                              >
                                Điểm Cặp A (Ván {m.currentSetIndex + 1})
                              </label>
                              <input
                                id={`score-a-${m.id}`}
                                type="number"
                                min={0}
                                max={99}
                                value={cSet.a}
                                onChange={async (e) => {
                                  const val = Math.max(0, Number.parseInt(e.target.value || '0', 10));
                                  const sets = [...m.sets];
                                  sets[m.currentSetIndex] = { ...cSet, a: val };
                                  await adminUpdateMatch(m.id, { sets });
                                }}
                                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-chip border border-border font-extrabold tabular-nums"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`score-b-${m.id}`}
                                className="block text-[11px] font-bold text-ink-muted mb-1"
                              >
                                Điểm Cặp B (Ván {m.currentSetIndex + 1})
                              </label>
                              <input
                                id={`score-b-${m.id}`}
                                type="number"
                                min={0}
                                max={99}
                                value={cSet.b}
                                onChange={async (e) => {
                                  const val = Math.max(0, Number.parseInt(e.target.value || '0', 10));
                                  const sets = [...m.sets];
                                  sets[m.currentSetIndex] = { ...cSet, b: val };
                                  await adminUpdateMatch(m.id, { sets });
                                }}
                                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-chip border border-border font-extrabold tabular-nums"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label
                                htmlFor={`src-a-${m.id}`}
                                className="block text-[11px] font-bold text-ink-muted mb-1"
                              >
                                Nguồn Cặp A
                              </label>
                              <input
                                id={`src-a-${m.id}`}
                                type="text"
                                value={m.pairASource}
                                onChange={async (e) => {
                                  await adminUpdateMatch(m.id, { pairASource: e.target.value });
                                }}
                                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-chip border border-border font-bold text-[12px]"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor={`src-b-${m.id}`}
                                className="block text-[11px] font-bold text-ink-muted mb-1"
                              >
                                Nguồn Cặp B
                              </label>
                              <input
                                id={`src-b-${m.id}`}
                                type="text"
                                value={m.pairBSource}
                                onChange={async (e) => {
                                  await adminUpdateMatch(m.id, { pairBSource: e.target.value });
                                }}
                                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-chip border border-border font-bold text-[12px]"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {(['upcoming', 'in_progress', 'finished'] as MatchStatus[]).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={async () => {
                                  await adminUpdateMatch(m.id, { status: st });
                                  showToast(`Đã đổi Trận ${m.id.slice(1)} → ${MATCH_STATUS_LABEL[st]}`);
                                }}
                                className={`min-h-[38px] px-3 py-1.5 rounded-chip text-[11.5px] font-bold border ${
                                  m.status === st
                                    ? 'bg-navy-950 text-white border-navy-950'
                                    : 'bg-surface-subtle text-ink-muted border-border'
                                }`}
                              >
                                {MATCH_STATUS_LABEL[st]}
                              </button>
                            ))}

                            {(['A', 'B'] as Side[]).map((wSide) => (
                              <button
                                key={wSide}
                                type="button"
                                onClick={async () => {
                                  await finishMatch(String(m.court) as CourtId, m.id, wSide);
                                  showToast(`Đã chốt Trận ${m.id.slice(1)}: Cặp ${wSide} thắng`);
                                }}
                                className="min-h-[38px] px-3 py-1.5 rounded-chip bg-live-mint text-live-ink text-[11.5px] font-extrabold"
                              >
                                Chốt thắng Cặp {wSide}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </section>

        {/* 5. Danger Zone: 2-Step Reset + Security Reminder */}
        <section className="bg-danger-bg border border-danger/30 rounded-card p-4 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-danger font-extrabold text-[15px]">
            <ShieldAlert className="w-5 h-5" />
            <span>Vùng nguy hiểm &amp; Bảo mật sau giải</span>
          </div>

          <div className="bg-surface/85 rounded-control p-3 text-[12px] text-ink leading-relaxed flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-handoff shrink-0 mt-0.5" />
            <span>
              <strong>Nhắc chủ giải:</strong> Sau khi kết thúc giải ngày 20.12.2026, hãy vào Firebase Console → Realtime Database → Rules đổi <code>&quot;.write&quot;: false</code> để khóa dữ liệu lưu kỷ niệm.
            </span>
          </div>

          {resetStep === 0 ? (
            <button
              type="button"
              onClick={() => setResetStep(1)}
              className="w-full min-h-[46px] py-3 rounded-control bg-danger text-white text-[13.5px] font-extrabold inline-flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Đặt lại toàn bộ giải về 0–0
            </button>
          ) : (
            <div className="bg-surface rounded-control p-3 flex flex-col gap-2.5">
              <label htmlFor="admin-reset-confirm" className="text-[12px] font-bold text-danger">
                Xác nhận bước 2: Gõ chữ <code>XOA</code> để xóa toàn bộ điểm thử nghiệm và đưa 17 trận về 0–0:
              </label>
              <input
                id="admin-reset-confirm"
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="Gõ XOA..."
                className="w-full min-h-[42px] px-3 py-2 rounded-chip border border-danger/40 text-[14px] font-extrabold uppercase"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetStep(0);
                    setResetConfirmText('');
                  }}
                  className="min-h-[44px] py-2 rounded-chip border border-border text-[12.5px] font-bold text-ink-muted"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={!['XOA', 'XÓA', 'RESET'].includes(resetConfirmText.trim().toUpperCase())}
                  onClick={async () => {
                    await resetTournament();
                    setResetStep(0);
                    setResetConfirmText('');
                    showToast('Đã đặt lại toàn bộ giải về 0–0!');
                  }}
                  className="min-h-[44px] py-2 rounded-chip bg-danger text-white text-[12.5px] font-extrabold disabled:opacity-40"
                >
                  Xác nhận đặt lại
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Quick Pair Reference */}
        <section className="bg-surface border border-border rounded-card p-3.5 text-[12px] text-ink-muted">
          <div className="font-extrabold text-ink mb-1.5">Danh sách mã cặp (tham khảo):</div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5">
            {Object.values(db.pairs).map((p) => (
              <div key={p.id}>
                <strong>{p.id}:</strong> {formatPairPlayers(p)}
              </div>
            ))}
          </div>
        </section>
      </div>

      <GroupDrawModal
        open={openDrawModal}
        onClose={() => setOpenDrawModal(false)}
        onSaved={() => showToast('Đã lưu chia bảng & cập nhật lịch!')}
      />

      <MatchWinnerModal
        payload={testPopupPayload}
        onClose={() => setTestPopupPayload(null)}
        forceSound
      />
    </div>
  );
};
