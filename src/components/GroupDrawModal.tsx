import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Check,
  Dices,
  Lock,
} from 'lucide-react';
import type { GroupId, Pair } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { applyGroupDraw } from '../lib/courtActions';
import { Flip, prefersReducedMotion } from '../lib/motion';
import { ModalSheet } from './ModalSheet';

const ADMIN_SESSION_KEY = 'fwb_admin_unlocked';

interface GroupDrawModalProps {
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

interface DraftPairItem {
  players: [string, string];
  group: GroupId;
}

export const GroupDrawModal: React.FC<GroupDrawModalProps> = ({ open, onClose, onSaved }) => {
  const { db } = useTournament();
  const expectedPin = String(import.meta.env.VITE_ADMIN_PIN || '202699');

  const [unlocked, setUnlocked] = useState(
    () => typeof window !== 'undefined' && window.sessionStorage.getItem(ADMIN_SESSION_KEY) === '1'
  );
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [items, setItems] = useState<DraftPairItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const listContainerRef = useRef<HTMLDivElement>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);

  useEffect(() => {
    if (open) {
      const isAlreadyUnlocked =
        typeof window !== 'undefined' &&
        window.sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
      setUnlocked(isAlreadyUnlocked);
      setPinError(null);
      setErrorMsg(null);
      const ordered = Object.values(db.pairs)
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((p) => ({
          players: [...p.players] as [string, string],
          group: p.group,
        }));
      setItems(ordered);
    }
  }, [open, db.pairs]);

  // Moment 3: GSAP Flip when pairs shuffle or swap between Group A & B
  useLayoutEffect(() => {
    if (!flipStateRef.current) return;
    const state = flipStateRef.current;
    flipStateRef.current = null;
    if (!prefersReducedMotion()) {
      Flip.from(state, {
        duration: 0.42,
        ease: 'power3.inOut',
        stagger: 0.025,
        scale: false,
      });
    }
  }, [items]);

  const anyMatchStarted = useMemo(
    () => Object.values(db.matches).some((m) => m.status !== 'upcoming'),
    [db.matches]
  );

  const groupA = items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => item.group === 'A');
  const groupB = items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => item.group === 'B');

  const isValidCount = groupA.length === 4 && groupB.length === 4;

  const captureFlipState = () => {
    if (listContainerRef.current && !prefersReducedMotion()) {
      flipStateRef.current = Flip.getState(
        listContainerRef.current.querySelectorAll('[data-flip-id]')
      );
    }
  };

  const handleUnlockPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === expectedPin) {
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
      setUnlocked(true);
      setPinError(null);
      setPinInput('');
    } else {
      setPinError('Mã PIN Ban Tổ Chức không đúng.');
    }
  };

  const handleRandomDraw = () => {
    captureFlipState();
    const isSharedPlayerItem = (it: DraftPairItem) =>
      items.some(
        (other) =>
          other !== it &&
          it.players.some((name) => other.players.includes(name))
      );
    const sharedItems = items.filter(isSharedPlayerItem);
    const regularItems = items.filter((it) => !isSharedPlayerItem(it));

    for (let i = regularItems.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [regularItems[i], regularItems[j]] = [regularItems[j], regularItems[i]];
    }

    if (sharedItems.length === 2) {
      const nextA = regularItems.slice(0, 4).map((it) => ({ ...it, group: 'A' as GroupId }));
      const bSingles = regularItems.slice(4, 6).map((it) => ({ ...it, group: 'B' as GroupId }));
      const nextB: DraftPairItem[] = [
        bSingles[0],
        { ...sharedItems[0], group: 'B' },
        bSingles[1],
        { ...sharedItems[1], group: 'B' },
      ];
      setItems([...nextA, ...nextB]);
      return;
    }

    const next = regularItems.map((it, idx) => ({
      ...it,
      group: (idx < 4 ? 'A' : 'B') as GroupId,
    }));
    setItems(next);
  };

  const toggleGroup = (globalIdx: number) => {
    captureFlipState();
    setItems((prev) => {
      const next = [...prev];
      const target = next[globalIdx];
      const newGroup: GroupId = target.group === 'A' ? 'B' : 'A';
      next.splice(globalIdx, 1);
      next.push({ ...target, group: newGroup });
      return next;
    });
  };

  const moveInGroup = (group: GroupId, posInGroup: number, dir: -1 | 1) => {
    const groupIndices = items
      .map((it, idx) => (it.group === group ? idx : -1))
      .filter((idx) => idx !== -1);
    const targetPos = posInGroup + dir;
    if (targetPos < 0 || targetPos >= groupIndices.length) return;
    captureFlipState();
    const idx1 = groupIndices[posInGroup];
    const idx2 = groupIndices[targetPos];
    setItems((prev) => {
      const next = [...prev];
      [next[idx1], next[idx2]] = [next[idx2], next[idx1]];
      return next;
    });
  };

  const handleSave = async () => {
    if (!isValidCount) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const nextPairs: Record<string, Pair> = {};
      groupA.forEach(({ item }, i) => {
        const id = `A${i + 1}`;
        nextPairs[id] = { id, group: 'A', players: item.players };
      });
      groupB.forEach(({ item }, i) => {
        const id = `B${i + 1}`;
        nextPairs[id] = { id, group: 'B', players: item.players };
      });
      await applyGroupDraw(nextPairs);
      onSaved?.();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể lưu chia bảng.');
    } finally {
      setSaving(false);
    }
  };

  const renderGroupSection = (
    title: string,
    targetCount: number,
    group: GroupId,
    list: { item: DraftPairItem; idx: number }[]
  ) => {
    const ok = list.length === targetCount;
    return (
      <div className="mb-3.5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[13px] font-extrabold text-ink">{title}</span>
          <span
            className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
              ok ? 'bg-live-mint text-live-ink' : 'bg-danger-bg text-danger'
            }`}
          >
            {list.length}/{targetCount} cặp
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {list.map(({ item, idx }, pos) => {
            const pairKey = `${item.players[0]}-${item.players[1]}`;
            return (
              <div
                key={pairKey}
                data-flip-id={pairKey}
                className="rounded-control bg-surface-subtle border border-border px-2.5 py-2 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-1.5 py-0.5 rounded-chip bg-navy-950 text-white text-[10.5px] font-extrabold shrink-0">
                    {group}
                    {pos + 1}
                  </span>
                  <span className="text-[12.5px] font-bold text-ink truncate">
                    {item.players[0]} – {item.players[1]}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={pos === 0}
                    onClick={() => moveInGroup(group, pos, -1)}
                    aria-label="Lên trên"
                    className="size-10 rounded-chip bg-surface border border-border flex items-center justify-center text-ink disabled:opacity-30"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={pos === list.length - 1}
                    onClick={() => moveInGroup(group, pos, 1)}
                    aria-label="Xuống dưới"
                    className="size-10 rounded-chip bg-surface border border-border flex items-center justify-center text-ink disabled:opacity-30"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleGroup(idx)}
                    className="h-10 px-2.5 rounded-chip bg-surface-tint text-ink text-[11px] font-extrabold inline-flex items-center gap-1"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    Sang {group === 'A' ? 'B' : 'A'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="Bốc thăm & Chia bảng Chủ Nhật"
      subtitle="4 cặp Bảng A (A1–A4) và 4 cặp Bảng B (B1–B4 · 2 cặp chung VĐV ở B2 & B4)"
    >
      {!unlocked ? (
        <form
          onSubmit={handleUnlockPin}
          className="bg-surface-subtle border border-border rounded-control p-3.5 flex flex-col gap-2.5"
        >
          <div className="flex items-center gap-2 text-[13px] font-extrabold text-ink">
            <Lock className="w-4 h-4 text-handoff" />
            <label htmlFor="group-draw-pin">
              Nhập mã PIN Ban Tổ Chức để bốc thăm / sửa bảng
            </label>
          </div>
          <input
            id="group-draw-pin"
            type="password"
            inputMode="numeric"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Nhập mã PIN..."
            className="w-full min-h-[44px] px-3 py-2.5 rounded-chip bg-surface border border-border text-[16px] font-extrabold tracking-[3px]"
          />
          {pinError && <div className="text-[12px] font-bold text-danger">{pinError}</div>}
          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-control bg-navy-950 text-white text-[13.5px] font-extrabold"
          >
            Mở khóa chỉnh bảng
          </button>
        </form>
      ) : (
        <div ref={listContainerRef}>
          {anyMatchStarted && (
            <div className="mb-3 rounded-control bg-handoff-bg border border-handoff/40 p-2.5 flex items-start gap-2 text-[12px] font-bold text-handoff-ink">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Lưu ý: Đã có trận bắt đầu/kết thúc. Nếu bốc thăm lại từ đầu, nên vào trang Ban Tổ Chức bấm &quot;Đặt lại toàn bộ giải về 0–0&quot; trước.
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleRandomDraw}
            className="w-full min-h-[44px] mb-3.5 py-2.5 px-3 rounded-control bg-surface-tint hover:bg-border text-ink text-[13px] font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Dices className="w-4 h-4" />
            Bốc thăm ngẫu nhiên (4 A · 4 B)
          </button>

          {renderGroupSection('Bảng A (4 cặp · Nhất & Nhì vào BK)', 4, 'A', groupA)}
          {renderGroupSection('Bảng B (4 cặp · 2 cặp chung VĐV ở B2 & B4)', 4, 'B', groupB)}

          {errorMsg && (
            <div
              role="alert"
              className="mb-2.5 rounded-chip bg-danger-bg text-danger px-3 py-2 text-[12px] font-bold"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            disabled={!isValidCount || saving}
            onClick={handleSave}
            className="w-full min-h-[48px] mt-1 py-3.5 rounded-control bg-navy-950 text-white text-[14px] font-extrabold inline-flex items-center justify-center gap-2 disabled:opacity-40"
          >
            <Check className="w-4 h-4" />
            {saving ? 'Đang cập nhật lịch đấu...' : 'Lưu chia bảng & Cập nhật lịch'}
          </button>
        </div>
      )}
    </ModalSheet>
  );
};
