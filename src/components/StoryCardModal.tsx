import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2, Share2 } from 'lucide-react';
import { useTournament } from '../context/TournamentContext';
import { getPlayersFromPairs } from '../lib/seed';
import { renderStoryCardToCanvas, type StoryCardMode } from '../lib/storyCard';
import { formatPairPlayers } from '../lib/tournament';
import { GlassButton, GlassTabs } from './liquid-glass';
import { ModalSheet } from './ModalSheet';

export interface StoryCardModalProps {
  open: boolean;
  onClose: () => void;
  initialMode?: StoryCardMode;
  initialPlayerName?: string | null;
  initialPairId?: string | null;
}

function slugifyFileName(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const StoryCardModal: React.FC<StoryCardModalProps> = ({
  open,
  onClose,
  initialMode = 'podium',
  initialPlayerName = null,
  initialPairId = null,
}) => {
  const { db, myPlayer } = useTournament();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const pairsList = useMemo(
    () => Object.values(db.pairs).sort((a, b) => a.id.localeCompare(b.id)),
    [db.pairs]
  );
  const playersList = useMemo(() => getPlayersFromPairs(db.pairs), [db.pairs]);

  const myPlayerEntry = useMemo(() => {
    const target = initialPlayerName ?? myPlayer;
    return target ? playersList.find((p) => p.name === target) ?? null : null;
  }, [initialPlayerName, myPlayer, playersList]);

  const [mode, setMode] = useState<StoryCardMode>(initialMode);
  const [selectedPairId, setSelectedPairId] = useState<string>(
    initialPairId ?? myPlayerEntry?.pairId ?? pairsList[0]?.id ?? 'A1'
  );
  const [selectedPlayerName, setSelectedPlayerName] = useState<string>(
    initialPlayerName ?? myPlayerEntry?.name ?? playersList[0]?.name ?? 'Tùng'
  );
  const [rendering, setRendering] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    if (initialPairId && db.pairs[initialPairId]) {
      setSelectedPairId(initialPairId);
    } else if (myPlayerEntry?.pairId) {
      setSelectedPairId(myPlayerEntry.pairId);
    }
    if (initialPlayerName) {
      setSelectedPlayerName(initialPlayerName);
    } else if (myPlayerEntry?.name) {
      setSelectedPlayerName(myPlayerEntry.name);
    }
    setActionMsg(null);
  }, [open, initialMode, initialPairId, initialPlayerName, myPlayerEntry, db.pairs]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    let cancelled = false;
    setRendering(true);

    renderStoryCardToCanvas(canvasRef.current, {
      mode,
      db,
      pairId: selectedPairId,
      playerName: selectedPlayerName,
    })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, mode, db, selectedPairId, selectedPlayerName]);

  const exportFileName = useMemo(() => {
    if (mode === 'podium') return 'fwb-open-2026-buc-trao-giai.png';
    if (mode === 'pair') {
      const p = db.pairs[selectedPairId];
      const slug = p ? slugifyFileName(formatPairPlayers(p)) : selectedPairId.toLowerCase();
      return `fwb-open-2026-${slug}.png`;
    }
    return `fwb-open-2026-${slugifyFileName(selectedPlayerName)}.png`;
  }, [mode, db.pairs, selectedPairId, selectedPlayerName]);

  const triggerDownload = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setActionMsg('Đã lưu ảnh PNG 1080×1920!');
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (blob) triggerDownload(blob);
    }, 'image/png');
  };

  const canShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleShare = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        const file = new File([blob], exportFileName, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: 'FWB OPEN 2026',
            text: 'Ảnh kỷ niệm FWB OPEN 2026 — Đập nhau cuối năm!',
          });
          return;
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
      triggerDownload(blob);
    }, 'image/png');
  };

  return (
    <ModalSheet
      open={open}
      onClose={onClose}
      dark
      maxWidthClass="max-w-[520px]"
      eyebrow={db.tournament.title}
      title="Xuất ảnh kỷ niệm 9:16"
      subtitle="Chuẩn Story Facebook / Instagram (1080 × 1920)"
    >
      {/* Template Switcher */}
      <div className="flex justify-center mb-3">
        <GlassTabs<StoryCardMode>
          aria-label="Chọn mẫu ảnh kỷ niệm"
          size="sm"
          tone="dark"
          value={mode}
          onValueChange={setMode}
          highlightClassName="bg-navy-700"
          className="bg-white/10"
          options={[
            { value: 'podium', label: 'Bục giải' },
            { value: 'pair', label: 'Cặp đôi' },
            { value: 'solo', label: 'Cá nhân' },
          ]}
        />
      </div>

      {/* Pair / Player Picker */}
      {mode === 'pair' && (
        <div className="mb-3">
          <label
            htmlFor="story-pair-select"
            className="block text-[11px] font-bold text-ink-on-dark mb-1"
          >
            Chọn cặp đấu
          </label>
          <select
            id="story-pair-select"
            value={selectedPairId}
            onChange={(e) => setSelectedPairId(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-control bg-navy-800 border border-navy-600 text-[13px] font-bold text-white"
          >
            {pairsList.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} (Bảng {p.group}) · {formatPairPlayers(p)}
              </option>
            ))}
          </select>
        </div>
      )}

      {mode === 'solo' && (
        <div className="mb-3">
          <label
            htmlFor="story-player-select"
            className="block text-[11px] font-bold text-ink-on-dark mb-1"
          >
            Chọn VĐV
          </label>
          <select
            id="story-player-select"
            value={selectedPlayerName}
            onChange={(e) => setSelectedPlayerName(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 rounded-control bg-navy-800 border border-navy-600 text-[13px] font-bold text-white"
          >
            {playersList.map((p) => (
              <option key={p.name} value={p.name}>
                {p.name} ({p.pairId} · với {p.partner})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Live 9:16 Canvas Preview */}
      <div className="relative w-[248px] sm:w-[276px] mx-auto rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-navy-950">
        <canvas
          ref={canvasRef}
          width={1080}
          height={1920}
          className="w-full h-auto block"
        />
        {rendering && (
          <div className="absolute inset-0 bg-navy-950/65 flex flex-col items-center justify-center gap-2 text-[12px] font-bold text-white">
            <Loader2 className="w-5 h-5 animate-spin text-gold" />
            <span>Đang ghép ảnh...</span>
          </div>
        )}
      </div>

      {actionMsg && (
        <div
          role="status"
          aria-live="polite"
          className="mt-3 text-center text-[12px] font-extrabold text-live-dark-ink"
        >
          {actionMsg}
        </div>
      )}

      {/* Action Buttons */}
      <div className="mt-4 flex items-center gap-2.5">
        <GlassButton
          size="md"
          material="tinted"
          disabled={rendering}
          icon={<Download />}
          iconPosition="start"
          onClick={handleDownload}
          className="flex-1 rounded-control bg-gold text-navy-950 font-extrabold"
        >
          Tải ảnh PNG
        </GlassButton>

        {canShare && (
          <GlassButton
            size="md"
            material="clear"
            tint={0.28}
            disabled={rendering}
            icon={<Share2 />}
            iconPosition="start"
            onClick={handleShare}
            className="rounded-control border border-white/20 bg-white/10 text-white font-extrabold"
          >
            Chia sẻ
          </GlassButton>
        )}
      </div>
    </ModalSheet>
  );
};
