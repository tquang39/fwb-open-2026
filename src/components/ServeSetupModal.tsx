import React, { useEffect, useState } from 'react';
import type { InitialServe, Pair, Side } from '../types/tournament';
import { ModalSheet } from './ModalSheet';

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

  const servingPair = serverTeam === 'A' ? pairA : pairB;
  const receivingPair = serverTeam === 'A' ? pairB : pairA;

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      title={`Chọn giao cầu đầu Ván 0${setNumber} (0–0)`}
      subtitle="Người giao đầu & người đỡ đầu đều đứng ở ô Phải (Chẵn)"
    >
      {/* Step 1: Serving team */}
      <div className="mb-3.5">
        <div className="text-[11.5px] font-bold text-ink-muted mb-1.5">
          1. Đội giao cầu trước
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(['A', 'B'] as Side[]).map((side) => {
            const pair = side === 'A' ? pairA : pairB;
            const active = serverTeam === side;
            return (
              <button
                key={side}
                type="button"
                onClick={() => setServerTeam(side)}
                className={`min-h-[54px] p-3 rounded-control border text-left transition-colors ${
                  active
                    ? 'bg-navy-950 border-navy-950 text-white'
                    : 'bg-surface-subtle border-border text-ink'
                }`}
              >
                <div className="text-[11px] font-bold opacity-80">Cặp {side}</div>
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
        <div className="text-[11.5px] font-bold text-ink-muted mb-1.5">
          2. Người giao đầu (Ô Phải · Cặp {serverTeam})
        </div>
        <div className="grid grid-cols-2 gap-2">
          {([0, 1] as const).map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setServerIdx(idx)}
              className={`min-h-[44px] py-2.5 px-3 rounded-control border text-[13px] font-extrabold transition-colors ${
                serverIdx === idx
                  ? 'bg-live border-live text-navy-950'
                  : 'bg-surface-subtle border-border text-ink'
              }`}
            >
              {servingPair?.players[idx] ?? `VĐV ${idx + 1}`}
            </button>
          ))}
        </div>
      </div>

      {/* Step 3: First receiver */}
      <div className="mb-4">
        <div className="text-[11.5px] font-bold text-ink-muted mb-1.5">
          3. Người đỡ đầu (Ô Phải · Cặp {serverTeam === 'A' ? 'B' : 'A'})
        </div>
        <div className="grid grid-cols-2 gap-2">
          {([0, 1] as const).map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setReceiverIdx(idx)}
              className={`min-h-[44px] py-2.5 px-3 rounded-control border text-[13px] font-extrabold transition-colors ${
                receiverIdx === idx
                  ? 'bg-navy-950 border-navy-950 text-white'
                  : 'bg-surface-subtle border-border text-ink'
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
        className="w-full min-h-[48px] py-3.5 rounded-control bg-navy-950 text-white font-extrabold text-[14.5px] active:scale-[0.99] transition-transform"
      >
        Vào chấm điểm ngay
      </button>
    </ModalSheet>
  );
};
