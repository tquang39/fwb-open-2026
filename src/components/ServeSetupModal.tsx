import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { InitialServe, Pair, Side } from '../types/tournament';

interface ServeSetupModalProps {
  open: boolean;
  setNumber: number;
  pairA: Pair | null;
  pairB: Pair | null;
  defaultServerTeam?: Side;
  onClose: () => void;
  onConfirm: (initialServe: InitialServe) => void;
}

export const ServeSetupModal: React.FC<ServeSetupModalProps> = ({
  open,
  setNumber,
  pairA,
  pairB,
  defaultServerTeam = 'A',
  onClose,
  onConfirm,
}) => {
  const [serverTeam, setServerTeam] = useState<Side>(defaultServerTeam);
  const [serverIdx, setServerIdx] = useState<0 | 1>(0);
  const [receiverIdx, setReceiverIdx] = useState<0 | 1>(0);

  useEffect(() => {
    if (open) {
      setServerTeam(defaultServerTeam);
      setServerIdx(0);
      setReceiverIdx(0);
    }
  }, [open, defaultServerTeam]);

  if (!open) return null;

  const servingPair = serverTeam === 'A' ? pairA : pairB;
  const receivingPair = serverTeam === 'A' ? pairB : pairA;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1F3A]/75 backdrop-blur-[2px] flex items-end justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[430px] bg-white rounded-t-[20px] p-4 pb-6 text-[#0B1F3A] max-h-[88vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-[16px] font-black">
              Chọn giao cầu đầu Ván 0{setNumber} (0–0)
            </h3>
            <p className="text-[12px] text-[#50647B]">
              Người giao đầu &amp; người đỡ đầu đều đứng ở ô Phải (Chẵn)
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

        {/* Step 1: Serving team */}
        <div className="mb-3.5">
          <label className="block text-[11px] font-black uppercase tracking-[0.6px] text-[#50647B] mb-1.5">
            1. Đội giao cầu trước
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(['A', 'B'] as Side[]).map((side) => {
              const pair = side === 'A' ? pairA : pairB;
              const active = serverTeam === side;
              return (
                <button
                  key={side}
                  type="button"
                  onClick={() => setServerTeam(side)}
                  className={`p-3 rounded-[11px] border text-left transition-colors ${
                    active
                      ? 'bg-[#0B1F3A] border-[#0B1F3A] text-white'
                      : 'bg-[#F8FAFC] border-[#DCE5EF] text-[#0B1F3A]'
                  }`}
                >
                  <div className="text-[10px] font-bold uppercase opacity-75">Cặp {side}</div>
                  <div className="text-[13px] font-extrabold mt-0.5 leading-snug">
                    {pair ? `${pair.players[0]} – ${pair.players[1]}` : `Đội ${side}`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: First server */}
        <div className="mb-3.5">
          <label className="block text-[11px] font-black uppercase tracking-[0.6px] text-[#50647B] mb-1.5">
            2. Người giao đầu (Ô Phải · Cặp {serverTeam})
          </label>
          <div className="grid grid-cols-2 gap-2">
            {([0, 1] as const).map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setServerIdx(idx)}
                className={`py-2.5 px-3 rounded-[10px] border text-[13px] font-extrabold transition-colors ${
                  serverIdx === idx
                    ? 'bg-[#22C55E] border-[#22C55E] text-[#0B1F3A]'
                    : 'bg-[#F8FAFC] border-[#DCE5EF] text-[#0B1F3A]'
                }`}
              >
                {servingPair?.players[idx] ?? `VĐV ${idx + 1}`}
              </button>
            ))}
          </div>
        </div>

        {/* Step 3: First receiver */}
        <div className="mb-4">
          <label className="block text-[11px] font-black uppercase tracking-[0.6px] text-[#50647B] mb-1.5">
            3. Người đỡ đầu (Ô Phải · Cặp {serverTeam === 'A' ? 'B' : 'A'})
          </label>
          <div className="grid grid-cols-2 gap-2">
            {([0, 1] as const).map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setReceiverIdx(idx)}
                className={`py-2.5 px-3 rounded-[10px] border text-[13px] font-extrabold transition-colors ${
                  receiverIdx === idx
                    ? 'bg-[#0B1F3A] border-[#0B1F3A] text-white'
                    : 'bg-[#F8FAFC] border-[#DCE5EF] text-[#0B1F3A]'
                }`}
              >
                {receivingPair?.players[idx] ?? `VĐV ${idx + 1}`}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onConfirm({
              firstServerTeam: serverTeam,
              firstServerIdx: serverIdx,
              firstReceiverIdx: receiverIdx,
            })
          }
          className="w-full py-3.5 rounded-[12px] bg-[#0B1F3A] text-white font-black text-[14.5px] active:scale-[0.99] transition-transform"
        >
          Vào chấm điểm ngay
        </button>
      </div>
    </div>
  );
};
