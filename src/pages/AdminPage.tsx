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
  Unlock,
  Users,
} from 'lucide-react';
import type { CourtId, CourtScreenState, GroupId, MatchStatus, Side } from '../types/tournament';
import { GroupDrawModal } from '../components/GroupDrawModal';
import { useTournament } from '../context/TournamentContext';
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
  const [openDrawModal, setOpenDrawModal] = useState(false);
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
      <div className="min-h-dvh bg-[#0B1F3A] text-white flex flex-col items-center justify-center p-5">
        <div className="w-full max-w-[360px] bg-[#102A4C] border border-[#1C3B5F] rounded-[16px] p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-black tracking-[0.8px] text-[#D4AF37] uppercase">
              FWB OPEN 2026 · BAN TỔ CHỨC
            </span>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="text-[12px] font-bold text-[#C1D0E1] inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Về trang chủ
            </button>
          </div>
          <h1 className="text-[20px] font-black mb-1">Đăng nhập Ban Tổ Chức</h1>
          <p className="text-[12px] text-[#C1D0E1] mb-4">
            Nhập mã PIN điều hành giải của Ban Tổ Chức để tiếp tục.
          </p>
          <form onSubmit={handleUnlockPin} className="flex flex-col gap-3">
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Nhập mã PIN..."
              className="w-full px-3.5 py-3 rounded-[10px] bg-[#0B1F3A] border border-[#354E6B] text-[18px] font-black tracking-[4px] text-white focus:outline-none focus:border-[#D4AF37]"
            />
            {pinError && (
              <div className="text-[12px] font-bold text-[#FBE9E8]">{pinError}</div>
            )}
            <button
              type="submit"
              className="w-full py-3 rounded-[10px] bg-[#D4AF37] text-[#0B1F3A] font-black text-[14px]"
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

  return (
    <div className="min-h-dvh bg-[#F0F4F8] pb-10">
      {/* Admin Topbar */}
      <div className="sticky top-0 z-30 h-[60px] bg-[#0B1F3A] text-white px-4 flex items-center justify-between shadow-sm">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-[#DCE7F5]"
        >
          <ArrowLeft className="w-4 h-4" />
          Về trang chủ
        </button>
        <span className="text-[14px] font-black text-[#D4AF37]">ĐIỀU HÀNH GIẢI</span>
        <button
          type="button"
          onClick={() => {
            window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
            setUnlocked(false);
          }}
          className="text-[11px] font-bold text-[#C1D0E1] inline-flex items-center gap-1"
        >
          <Lock className="w-3.5 h-3.5" />
          Khóa
        </button>
      </div>

      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#0B1F3A] text-[#9DF6BF] border border-[#22C55E] px-4 py-2 rounded-full text-[12px] font-extrabold shadow-lg">
          {toast}
        </div>
      )}

      <div className="max-w-[430px] mx-auto px-4 py-4 flex flex-col gap-4">
        {/* 0. Sunday Group Draw */}
        <section className="bg-[#0B1F3A] text-white rounded-[14px] p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-[10.5px] font-black tracking-[0.7px] text-[#D4AF37] uppercase">
              BỐC THĂM HÔM CHỦ NHẬT
            </div>
            <div className="text-[14.5px] font-black mt-0.5">
              Chia lại Bảng A (4) &amp; Bảng B (3)
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpenDrawModal(true)}
            className="shrink-0 px-3 py-2 rounded-[10px] bg-[#D4AF37] text-[#0B1F3A] text-[12.5px] font-black inline-flex items-center gap-1.5"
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
            <section className="bg-white border border-[#DCE5EF] rounded-[14px] p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[15px] font-black text-[#0B1F3A] flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[#0B1F3A]" />
                    Tổ trọng tài cố định
                  </h2>
                  <p className="text-[11.5px] text-[#50647B] mt-0.5">
                    Chọn 1 người/cặp (tối ưu 6 người ở 6 cặp). Những người còn lại không phải bắt.
                  </p>
                </div>
                <span className="shrink-0 px-2 py-0.5 rounded-full bg-[#E9F0F8] text-[#0B1F3A] text-[11px] font-black">
                  {draftRefPool.length} người ({refValidation.distinctPairCount}/7 cặp)
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                {sortedPairs.map((pair) => (
                  <div
                    key={pair.id}
                    className="rounded-[10px] bg-[#F8FAFC] border border-[#DCE5EF] p-2 flex items-center gap-2"
                  >
                    <span className="px-1.5 py-0.5 rounded bg-[#0B1F3A] text-white text-[10px] font-black shrink-0">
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
                            className={`px-2 py-1.5 rounded-[8px] border text-[11.5px] font-extrabold inline-flex items-center justify-between gap-1 transition-colors ${
                              selected
                                ? 'bg-[#0B1F3A] border-[#0B1F3A] text-white'
                                : 'bg-white border-[#DCE5EF] text-[#50647B]'
                            }`}
                          >
                            <span className="truncate">{playerName}</span>
                            {selected && <Check className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div
                className={`rounded-[10px] px-3 py-2 text-[11.5px] font-bold ${
                  refValidation.status === 'optimal'
                    ? 'bg-[#D7F8E4] text-[#14452F]'
                    : refValidation.status === 'warning'
                    ? 'bg-[#FFEDCC] text-[#714100]'
                    : 'bg-[#FBE9E8] text-[#8F2826]'
                }`}
              >
                {refValidation.message}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDraftRefPool([...DEFAULT_REFEREE_POOL])}
                  className="py-2.5 px-3 rounded-[10px] bg-[#E9F0F8] text-[#0B1F3A] text-[12.5px] font-extrabold"
                >
                  Mặc định (6 người)
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await updateRefereePool(draftRefPool);
                    showToast('Đã lưu tổ trọng tài & cập nhật lịch!');
                  }}
                  className="py-2.5 px-3 rounded-[10px] bg-[#0B1F3A] text-white text-[12.5px] font-black inline-flex items-center justify-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  Lưu tổ trọng tài
                </button>
              </div>
            </section>
          );
        })()}

        {/* 1. General Settings & Late Mode */}
        <section className="bg-white border border-[#DCE5EF] rounded-[14px] p-4 flex flex-col gap-3">
          <h2 className="text-[15px] font-black text-[#0B1F3A]">
            Cấu hình giờ &amp; mã sân
          </h2>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10.5px] font-bold text-[#50647B] mb-1">
                Giờ bắt đầu
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-2.5 py-2 rounded-[8px] border border-[#DCE5EF] bg-[#F8FAFC] text-[13px] font-extrabold"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-bold text-[#50647B] mb-1">
                Mã {db.courts['1'].name}
              </label>
              <input
                type="text"
                value={code1}
                onChange={(e) => setCode1(e.target.value)}
                className="w-full px-2.5 py-2 rounded-[8px] border border-[#DCE5EF] bg-[#F8FAFC] text-[13px] font-extrabold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-bold text-[#50647B] mb-1">
                Mã {db.courts['2'].name}
              </label>
              <input
                type="text"
                value={code2}
                onChange={(e) => setCode2(e.target.value)}
                className="w-full px-2.5 py-2 rounded-[8px] border border-[#DCE5EF] bg-[#F8FAFC] text-[13px] font-extrabold tabular-nums"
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
            className="w-full py-2.5 rounded-[10px] bg-[#0B1F3A] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-1.5"
          >
            <Save className="w-4 h-4" />
            Lưu cấu hình
          </button>
        </section>

        {/* 2. Court Locks & Skip Waiting */}
        <section className="bg-white border border-[#DCE5EF] rounded-[14px] p-4 flex flex-col gap-3">
          <h2 className="text-[15px] font-black text-[#0B1F3A]">
            Quản lý khóa máy 2 sân
          </h2>
          {(['1', '2'] as CourtId[]).map((cid) => {
            const c = db.courts[cid];
            return (
              <div
                key={cid}
                className="rounded-[11px] bg-[#F5F8FB] border border-[#DCE5EF] p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13.5px] font-black text-[#0B1F3A]">
                    {c.name} · <span className="text-[#50647B]">{COURT_STATE_LABEL[c.screenState]}</span>
                  </span>
                  <span className="text-[11px] font-bold text-[#50647B]">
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
                    className="py-2 px-2.5 rounded-[8px] bg-white border border-[#DCE5EF] text-[12px] font-extrabold text-[#0B1F3A] inline-flex items-center justify-center gap-1 disabled:opacity-40"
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
                    className="py-2 px-2.5 rounded-[8px] bg-[#FFEDCC] text-[#714100] text-[12px] font-extrabold inline-flex items-center justify-center gap-1 disabled:opacity-40"
                  >
                    <FastForward className="w-3.5 h-3.5" />
                    Bỏ qua chờ
                  </button>
                </div>
              </div>
            );
          })}
        </section>

        {/* 3. Manual Group Standings Override */}
        <section className="bg-white border border-[#DCE5EF] rounded-[14px] p-4 flex flex-col gap-3">
          <h2 className="text-[15px] font-black text-[#0B1F3A]">
            Chốt thứ hạng vòng bảng (khi hòa sạch)
          </h2>
          <p className="text-[11.5px] text-[#50647B] -mt-1.5">
            Chỉ cần dùng khi các cặp bằng nhau mọi chỉ số. Bình thường hệ thống tự xếp hạng.
          </p>
          {(['A', 'B'] as GroupId[]).map((grp) => {
            const st = grp === 'A' ? standingA : standingB;
            const groupPairs = Object.values(db.pairs).filter((p) => p.group === grp);
            const currentOrder =
              db.tournament.manualGroupOrder?.[grp] ?? st.rows.map((r) => r.pairId);

            return (
              <div
                key={grp}
                className="rounded-[11px] bg-[#F5F8FB] border border-[#DCE5EF] p-3 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-black text-[#0B1F3A]">
                    Bảng {grp}{' '}
                    {st.hasUnresolvedTie && (
                      <span className="text-[#8F2826]">· CẦN CHỐT TAY!</span>
                    )}
                  </span>
                  {db.tournament.manualGroupOrder?.[grp] && (
                    <button
                      type="button"
                      onClick={async () => {
                        await setManualGroupOrder(grp, null);
                        showToast(`Đã về xếp hạng tự động Bảng ${grp}`);
                      }}
                      className="text-[11px] font-extrabold text-[#50647B] underline"
                    >
                      Dùng tự động
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {groupPairs.map((_, pos) => (
                    <div key={pos}>
                      <label className="block text-[10px] font-bold text-[#50647B] mb-0.5">
                        Hạng {pos + 1}
                      </label>
                      <select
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
                        className="w-full px-1.5 py-1.5 rounded-[7px] border border-[#DCE5EF] bg-white text-[11.5px] font-bold text-[#0B1F3A]"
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
        </section>

        {/* 4. Quick Match Editor (15 Matches) */}
        <section className="bg-white border border-[#DCE5EF] rounded-[14px] p-4 flex flex-col gap-2.5">
          <h2 className="text-[15px] font-black text-[#0B1F3A]">
            Can thiệp nhanh 15 trận đấu
          </h2>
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
                  className="rounded-[10px] border border-[#DCE5EF] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedMatchId(isOpen ? null : m.id)}
                    className="w-full px-3 py-2.5 bg-[#F8FAFC] flex items-center justify-between gap-2 text-left"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-black text-[#0B1F3A] truncate">
                        Trận {m.id.slice(1)} · {m.label}
                      </div>
                      <div className="text-[11px] text-[#50647B] truncate">
                        {resA.displayName} gặp {resB.displayName} ·{' '}
                        <strong>
                          {cSet.a}–{cSet.b}
                        </strong>{' '}
                        ({MATCH_STATUS_LABEL[m.status]})
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#50647B] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#50647B] shrink-0" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="p-3 bg-white border-t border-[#E8EFF6] flex flex-col gap-2.5 text-[12px]">
                      {/* Score adjustment for current set */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10.5px] font-bold text-[#50647B] mb-1">
                            Điểm Cặp A (Ván {m.currentSetIndex + 1})
                          </label>
                          <input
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
                            className="w-full px-2.5 py-1.5 rounded-[7px] border border-[#DCE5EF] font-black tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] font-bold text-[#50647B] mb-1">
                            Điểm Cặp B (Ván {m.currentSetIndex + 1})
                          </label>
                          <input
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
                            className="w-full px-2.5 py-1.5 rounded-[7px] border border-[#DCE5EF] font-black tabular-nums"
                          />
                        </div>
                      </div>

                      {/* Swap group pairs if needed */}
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10.5px] font-bold text-[#50647B] mb-1">
                            Nguồn Cặp A
                          </label>
                          <input
                            type="text"
                            value={m.pairASource}
                            onChange={async (e) => {
                              await adminUpdateMatch(m.id, { pairASource: e.target.value });
                            }}
                            className="w-full px-2 py-1.5 rounded-[7px] border border-[#DCE5EF] font-bold text-[11.5px]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] font-bold text-[#50647B] mb-1">
                            Nguồn Cặp B
                          </label>
                          <input
                            type="text"
                            value={m.pairBSource}
                            onChange={async (e) => {
                              await adminUpdateMatch(m.id, { pairBSource: e.target.value });
                            }}
                            className="w-full px-2 py-1.5 rounded-[7px] border border-[#DCE5EF] font-bold text-[11.5px]"
                          />
                        </div>
                      </div>

                      {/* Status + Force Finish */}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(['upcoming', 'in_progress', 'finished'] as MatchStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={async () => {
                              await adminUpdateMatch(m.id, { status: st });
                              showToast(`Đã đổi Trận ${m.id.slice(1)} → ${MATCH_STATUS_LABEL[st]}`);
                            }}
                            className={`px-2.5 py-1.5 rounded-[7px] text-[11px] font-bold border ${
                              m.status === st
                                ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                                : 'bg-[#F8FAFC] text-[#50647B] border-[#DCE5EF]'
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
                            className="px-2.5 py-1.5 rounded-[7px] bg-[#D7F8E4] text-[#14452F] text-[11px] font-extrabold"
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
        </section>

        {/* 5. Danger Zone: 2-Step Reset + Security Reminder */}
        <section className="bg-[#FBE9E8] border border-[#8F2826]/30 rounded-[14px] p-4 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-[#8F2826] font-black text-[15px]">
            <ShieldAlert className="w-5 h-5" />
            <span>Vùng nguy hiểm &amp; Bảo mật sau giải</span>
          </div>

          <div className="bg-white/80 rounded-[10px] p-3 text-[12px] text-[#0B1F3A] leading-relaxed flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
            <span>
              <strong>Nhắc chủ giải:</strong> Sau khi kết thúc giải ngày 20.12.2026, hãy vào Firebase Console → Realtime Database → Rules đổi <code>&quot;.write&quot;: false</code> để khóa dữ liệu lưu kỷ niệm.
            </span>
          </div>

          {resetStep === 0 ? (
            <button
              type="button"
              onClick={() => setResetStep(1)}
              className="w-full py-3 rounded-[10px] bg-[#8F2826] text-white text-[13.5px] font-black inline-flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Đặt lại toàn bộ giải về 0–0
            </button>
          ) : (
            <div className="bg-white rounded-[11px] p-3 flex flex-col gap-2.5">
              <p className="text-[12px] font-bold text-[#8F2826]">
                Xác nhận bước 2: Gõ chữ <code>XOA</code> để xóa toàn bộ điểm thử nghiệm và đưa 15 trận về 0–0:
              </p>
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="Gõ XOA..."
                className="w-full px-3 py-2 rounded-[8px] border border-[#8F2826]/40 text-[14px] font-black uppercase"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetStep(0);
                    setResetConfirmText('');
                  }}
                  className="py-2 rounded-[8px] border border-[#DCE5EF] text-[12.5px] font-bold text-[#50647B]"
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
                  className="py-2 rounded-[8px] bg-[#8F2826] text-white text-[12.5px] font-black disabled:opacity-40"
                >
                  Xác nhận đặt lại
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Quick Pair Reference */}
        <section className="bg-white border border-[#DCE5EF] rounded-[14px] p-3.5 text-[11.5px] text-[#50647B]">
          <div className="font-black text-[#0B1F3A] mb-1.5">Danh sách mã cặp (tham khảo):</div>
          <div className="grid grid-cols-2 gap-1">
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
    </div>
  );
};
