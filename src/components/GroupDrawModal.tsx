import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Check,
  Dices,
  Lock,
  X,
} from 'lucide-react';
import type { GroupId, Pair } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { applyGroupDraw } from '../lib/courtActions';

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

  const isValidCount = groupA.length === 4 && groupB.length === 3;

  if (!open) return null;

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
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const next = shuffled.map((it, idx) => ({
      ...it,
      group: (idx < 4 ? 'A' : 'B') as GroupId,
    }));
    setItems(next);
  };

  const toggleGroup = (globalIdx: number) => {
    setItems((prev) => {
      const next = [...prev];
      const target = next[globalIdx];
      const newGroup: GroupId = target.group === 'A' ? 'B' : 'A';
      // Move toggled item to the end of the array so it lands nicely in order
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
      <div className="mb-3">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[12.5px] font-black text-[#0B1F3A]">{title}</span>
          <span
            className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
              ok ? 'bg-[#D7F8E4] text-[#14452F]' : 'bg-[#FBE9E8] text-[#8F2826]'
            }`}
          >
            {list.length}/{targetCount} cặp
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          {list.map(({ item, idx }, pos) => (
            <div
              key={`${item.players[0]}-${item.players[1]}`}
              className="rounded-[10px] bg-[#F5F8FB] border border-[#DCE5EF] px-2.5 py-2 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-1.5 py-0.5 rounded bg-[#0B1F3A] text-white text-[10px] font-black shrink-0">
                  {group}
                  {pos + 1}
                </span>
                <span className="text-[12.5px] font-extrabold text-[#0B1F3A] truncate">
                  {item.players[0]} – {item.players[1]}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={pos === 0}
                  onClick={() => moveInGroup(group, pos, -1)}
                  aria-label="Lên trên"
                  className="size-7 rounded-[7px] bg-white border border-[#DCE5EF] flex items-center justify-center text-[#0B1F3A] disabled:opacity-30"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={pos === list.length - 1}
                  onClick={() => moveInGroup(group, pos, 1)}
                  aria-label="Xuống dưới"
                  className="size-7 rounded-[7px] bg-white border border-[#DCE5EF] flex items-center justify-center text-[#0B1F3A] disabled:opacity-30"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleGroup(idx)}
                  className="px-2 h-7 rounded-[7px] bg-[#E9F0F8] text-[#0B1F3A] text-[10.5px] font-extrabold inline-flex items-center gap-1"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  Sang {group === 'A' ? 'B' : 'A'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1F3A]/75 backdrop-blur-[2px] flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[430px] bg-white rounded-t-[20px] sm:rounded-[20px] p-4 pb-6 text-[#0B1F3A] max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <h3 className="text-[17px] font-black">Bốc thăm &amp; Chia bảng Chủ Nhật</h3>
            <p className="text-[12px] text-[#50647B]">
              Chọn đúng 4 cặp Bảng A (A1–A4) và 3 cặp Bảng B (B1–B3)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="size-8 rounded-full bg-[#F0F4F8] flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!unlocked ? (
          <form onSubmit={handleUnlockPin} className="bg-[#F5F8FB] border border-[#DCE5EF] rounded-[13px] p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center gap-2 text-[13px] font-black text-[#0B1F3A]">
              <Lock className="w-4 h-4 text-[#F59E0B]" />
              <span>Nhập mã PIN Ban Tổ Chức để bốc thăm / sửa bảng</span>
            </div>
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Nhập mã PIN..."
              className="w-full px-3 py-2.5 rounded-[9px] bg-white border border-[#DCE5EF] text-[16px] font-black tracking-[3px]"
            />
            {pinError && <div className="text-[12px] font-bold text-[#8F2826]">{pinError}</div>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-[10px] bg-[#0B1F3A] text-white text-[13px] font-black"
            >
              Mở khóa chỉnh bảng
            </button>
          </form>
        ) : (
          <>
            {anyMatchStarted && (
              <div className="mb-3 rounded-[10px] bg-[#FFEDCC] border border-[#F59E0B]/40 p-2.5 flex items-start gap-2 text-[11.5px] font-bold text-[#714100]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Lưu ý: Đã có trận bắt đầu/kết thúc. Nếu bốc thăm lại từ đầu, nên vào trang Ban Tổ Chức bấm &quot;Đặt lại toàn bộ giải về 0–0&quot; trước.
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleRandomDraw}
              className="w-full mb-3.5 py-2.5 px-3 rounded-[11px] bg-[#E9F0F8] hover:bg-[#DCE7F5] text-[#0B1F3A] text-[13px] font-black inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Dices className="w-4 h-4" />
              Bốc thăm ngẫu nhiên (4 A · 3 B)
            </button>

            {renderGroupSection('Bảng A (4 cặp · Nhất & Nhì vào BK)', 4, 'A', groupA)}
            {renderGroupSection('Bảng B (3 cặp · Nhất & Nhì vào BK)', 3, 'B', groupB)}

            {errorMsg && (
              <div className="mb-2.5 rounded-[9px] bg-[#FBE9E8] text-[#8F2826] px-3 py-2 text-[12px] font-bold">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              disabled={!isValidCount || saving}
              onClick={handleSave}
              className="w-full mt-1 py-3.5 rounded-[12px] bg-[#0B1F3A] text-white text-[14px] font-black inline-flex items-center justify-center gap-2 disabled:opacity-40"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Đang cập nhật lịch đấu...' : 'Lưu chia bảng & Cập nhật lịch'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
