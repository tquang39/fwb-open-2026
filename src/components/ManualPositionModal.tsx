import React, { useEffect, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type { Pair, PositionOverride, Side } from '../types/tournament';
import type { ReplayedSetState } from '../lib/badminton';
import { ModalSheet } from './ModalSheet';

interface ManualPositionModalProps {
  open: boolean;
  pairA: Pair | null;
  pairB: Pair | null;
  replayed: ReplayedSetState | null;
  onClose: () => void;
  onSave: (override: PositionOverride) => void;
}

export const ManualPositionModal: React.FC<ManualPositionModalProps> = ({
  open,
  pairA,
  pairB,
  replayed,
  onClose,
  onSave,
}) => {
  const [posA, setPosA] = useState<[0 | 1, 0 | 1]>([0, 1]);
  const [posB, setPosB] = useState<[0 | 1, 0 | 1]>([0, 1]);
  const [servingSide, setServingSide] = useState<Side>('A');

  useEffect(() => {
    if (open && replayed) {
      setPosA([...replayed.positions.A] as [0 | 1, 0 | 1]);
      setPosB([...replayed.positions.B] as [0 | 1, 0 | 1]);
      setServingSide(replayed.servingSide);
    }
  }, [open, replayed]);

  if (!replayed) return null;

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title="Sửa vị trí tay (đứng sân)"
      subtitle="Điều chỉnh nếu trọng tài bấm nhầm người giao hoặc đứng ô"
    >
      {/* Serving Side */}
      <div className="mb-3">
        <div className="text-[11.5px] font-bold text-ink-muted mb-1.5">
          Đội đang giữ quyền giao cầu
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(['A', 'B'] as Side[]).map((side) => (
            <button
              key={side}
              type="button"
              onClick={() => setServingSide(side)}
              className={`min-h-[44px] py-2.5 rounded-control border text-[13px] font-extrabold ${
                servingSide === side
                  ? 'bg-live border-live text-navy-950'
                  : 'bg-surface-subtle border-border text-ink'
              }`}
            >
              Cặp {side}
            </button>
          ))}
        </div>
      </div>

      {/* Positions A & B */}
      <div className="flex flex-col gap-2.5 mb-4">
        {([
          { side: 'A' as Side, pair: pairA, pos: posA, setPos: setPosA },
          { side: 'B' as Side, pair: pairB, pos: posB, setPos: setPosB },
        ]).map(({ side, pair, pos, setPos }) => (
          <div
            key={side}
            className="rounded-control bg-surface-subtle border border-border p-3 flex items-center justify-between gap-2"
          >
            <div className="min-w-0 text-[12.5px]">
              <div className="text-[11px] font-extrabold text-ink-muted">Cặp {side}</div>
              <div className="mt-1 font-bold text-ink">
                Ô Phải (Chẵn): <span className="text-live-ink">{pair?.players[pos[0]]}</span>
              </div>
              <div className="font-bold text-ink">
                Ô Trái (Lẻ): <span className="text-ink-muted">{pair?.players[pos[1]]}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPos([pos[1], pos[0]])}
              className="shrink-0 min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-control bg-navy-950 text-white text-[12px] font-bold"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Đổi 2 người
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => {
          onSave({ A: posA, B: posB, servingSide });
          onClose();
        }}
        className="w-full min-h-[48px] py-3 rounded-control bg-navy-950 text-white font-extrabold text-[14px]"
      >
        Lưu vị trí hiện tại
      </button>
    </ModalSheet>
  );
};
