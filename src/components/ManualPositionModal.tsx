import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import type { Pair, PositionOverride, Side } from '../types/tournament';
import type { ReplayedSetState } from '../lib/badminton';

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

  if (!open || !replayed) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1F3A]/75 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[430px] bg-white rounded-t-[20px] p-4 pb-6 text-[#0B1F3A]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-[16px] font-black">Sửa vị trí tay (đứng sân)</h3>
            <p className="text-[12px] text-[#50647B]">
              Điều chỉnh nếu trọng tài bấm nhầm người giao/đứng ô
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="size-8 rounded-full bg-[#F0F4F8] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Serving Side */}
        <div className="mb-3">
          <div className="text-[11px] font-black uppercase tracking-[0.6px] text-[#50647B] mb-1.5">
            Đội đang giữ quyền giao cầu
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(['A', 'B'] as Side[]).map((side) => (
              <button
                key={side}
                type="button"
                onClick={() => setServingSide(side)}
                className={`py-2.5 rounded-[10px] border text-[13px] font-extrabold ${
                  servingSide === side
                    ? 'bg-[#22C55E] border-[#22C55E] text-[#0B1F3A]'
                    : 'bg-[#F8FAFC] border-[#DCE5EF] text-[#0B1F3A]'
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
              className="rounded-[11px] bg-[#F5F8FB] border border-[#DCE5EF] p-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0 text-[12.5px]">
                <div className="text-[10.5px] font-black text-[#50647B] uppercase">
                  Cặp {side}
                </div>
                <div className="mt-1 font-bold text-[#0B1F3A]">
                  Ô Phải (Chẵn): <span className="text-[#216646]">{pair?.players[pos[0]]}</span>
                </div>
                <div className="font-bold text-[#0B1F3A]">
                  Ô Trái (Lẻ): <span className="text-[#50647B]">{pair?.players[pos[1]]}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPos([pos[1], pos[0]])}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] bg-[#0B1F3A] text-white text-[12px] font-bold"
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
          className="w-full py-3 rounded-[12px] bg-[#0B1F3A] text-white font-black text-[14px]"
        >
          Lưu vị trí hiện tại
        </button>
      </div>
    </div>
  );
};
