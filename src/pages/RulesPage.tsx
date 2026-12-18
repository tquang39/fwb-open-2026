import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, BookOpen, Flame, Sparkles, TrendingUp, Users } from 'lucide-react';
import { PocketRulesModal } from '../components/PocketRulesModal';
import { useTournament } from '../context/TournamentContext';
import { ALL_PLAYERS, MEDAL_STRUCTURE } from '../lib/seed';
import { computeFunStats } from '../lib/stats';
import { formatMatchTimeRange } from '../lib/time';
import { computeRefCounts, resolvePair, suggestNextRef } from '../lib/tournament';

export const RulesPage: React.FC = () => {
  const { db } = useTournament();
  const navigate = useNavigate();
  const [openPocketRules, setOpenPocketRules] = useState(false);
  const tapTimesRef = useRef<number[]>([]);

  const funStats = computeFunStats(db);
  const refCounts = computeRefCounts(db.matches);
  const rounds = [1, 2, 3, 4, 5, 6];

  const handleFooterSecretTap = () => {
    const now = Date.now();
    tapTimesRef.current = [...tapTimesRef.current.filter((t) => now - t < 2500), now];
    if (tapTimesRef.current.length >= 5) {
      tapTimesRef.current = [];
      navigate('/admin');
    }
  };

  return (
    <div className="px-4 py-3.5 flex flex-col gap-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10.5px] font-bold tracking-[0.8px] text-[#50647B] uppercase">
            THỂ THỨC · HUY CHƯƠNG · THỐNG KÊ
          </div>
          <h1 className="text-[24px] font-black text-[#0B1F3A] mt-0.5">Luật &amp; Giải</h1>
        </div>
        <button
          type="button"
          onClick={() => setOpenPocketRules(true)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-[#0B1F3A] text-white text-[12px] font-extrabold shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5" />
          Luật bỏ túi
        </button>
      </div>

      {/* Fun Stats */}
      <section className="bg-[#0B1F3A] text-white rounded-[14px] p-3.5">
        <div className="flex items-center gap-2 mb-2.5">
          <Sparkles className="w-4 h-4 text-[#D4AF37]" />
          <h2 className="text-[14px] font-black uppercase tracking-[0.4px]">
            Thống kê vui (Tự động)
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-2">
          <div className="bg-[#152E4A] rounded-[10px] p-3 flex items-start gap-2.5">
            <Flame className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-[10.5px] font-bold text-[#C1D0E1] uppercase">
                Trận nghẹt thở nhất
              </div>
              {funStats.mostThrillingMatch ? (
                <div className="text-[12.5px] font-extrabold mt-0.5">
                  {funStats.mostThrillingMatch.pairNames} ({funStats.mostThrillingMatch.scoreText}) ·{' '}
                  <span className="text-[#9DF6BF]">
                    {funStats.mostThrillingMatch.tieCount} lần hòa
                  </span>
                </div>
              ) : (
                <div className="text-[12px] text-[#C1D0E1] mt-0.5">
                  Chờ trận đấu đầu tiên hoàn thành.
                </div>
              )}
            </div>
          </div>

          <div className="bg-[#152E4A] rounded-[10px] p-3 flex items-start gap-2.5">
            <TrendingUp className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-[10.5px] font-bold text-[#C1D0E1] uppercase">
                Chuỗi lên điểm dài nhất (Streak)
              </div>
              {funStats.longestStreak ? (
                <div className="text-[12.5px] font-extrabold mt-0.5">
                  {funStats.longestStreak.pairName}:{' '}
                  <span className="text-[#9DF6BF]">{funStats.longestStreak.streak} điểm liên tiếp</span>{' '}
                  ({funStats.longestStreak.matchLabel})
                </div>
              ) : (
                <div className="text-[12px] text-[#C1D0E1] mt-0.5">
                  Đang cập nhật từ lịch sử ghi điểm...
                </div>
              )}
            </div>
          </div>

          <div className="bg-[#152E4A] rounded-[10px] p-3 flex items-start gap-2.5">
            <Users className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-[10.5px] font-bold text-[#C1D0E1] uppercase">
                Cặp ghi nhiều điểm nhất toàn giải
              </div>
              {funStats.topScoringPair ? (
                <div className="text-[12.5px] font-extrabold mt-0.5">
                  {funStats.topScoringPair.pairName}:{' '}
                  <span className="text-[#D4AF37]">
                    {funStats.topScoringPair.totalPoints} điểm
                  </span>{' '}
                  ({funStats.topScoringPair.matchesPlayed} trận)
                </div>
              ) : (
                <div className="text-[12px] text-[#C1D0E1] mt-0.5">
                  Chờ kết quả các trận đấu.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Format Summary */}
      <section className="bg-white border border-[#DCE5EF] rounded-[13px] p-3.5">
        <h2 className="text-[15px] font-black text-[#0B1F3A] mb-2">
          Thể thức &amp; Luật tính điểm (11 trận)
        </h2>
        <ul className="text-[12.5px] text-[#50647B] flex flex-col gap-1.5 leading-relaxed">
          <li>
            • <strong className="text-[#0B1F3A]">6 cặp (2 bảng A/B):</strong> Vòng tròn 1 lượt (6 trận), mỗi cặp đánh tối thiểu 3 trận, vào BK đánh 4 trận.
          </li>
          <li>
            • <strong className="text-[#0B1F3A]">Vòng bảng, Bán kết, Tranh 5–6:</strong> 1 set chạm 21 (cách 2, tối đa 23; chạm 11 đổi sân).
          </li>
          <li>
            • <strong className="text-[#0B1F3A]">Chung kết &amp; Tranh 3–4:</strong> BO3 chạm 15 (cách 2, tối đa 17; chạm 8 đổi sân ở set 3).
          </li>
          <li>
            • <strong className="text-[#0B1F3A]">Chế độ chữa cháy:</strong> Nếu trễ giờ, <code>/admin</code> hạ Chung kết &amp; Tranh 3–4 về 1 set chạm 21 (max 25).
          </li>
        </ul>
      </section>

      {/* 12 Medals Table */}
      <section className="bg-white border border-[#DCE5EF] rounded-[13px] overflow-hidden">
        <div className="bg-[#FFFAE9] border-b border-[#F6DF8D] px-3.5 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2 font-black text-[14px] text-[#0B1F3A]">
            <Award className="w-4 h-4 text-[#9B710C]" />
            <span>Cơ cấu 12 huy chương</span>
          </div>
          <span className="text-[10.5px] font-black text-[#493500]">2V · 2B · 8Đ</span>
        </div>

        <div className="divide-y divide-[#E8EFF6]">
          {MEDAL_STRUCTURE.map((tier) => (
            <div
              key={tier.rank}
              className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12px]"
            >
              <div className="min-w-0">
                <div className="font-extrabold text-[#0B1F3A]">
                  Hạng {tier.rank} · {tier.title}
                </div>
                <div className="text-[11px] text-[#50647B]">{tier.resultLabel}</div>
              </div>
              <span
                className={`shrink-0 px-2 py-0.5 rounded text-[11px] font-black ${
                  tier.medal === 'Vàng'
                    ? 'bg-[#D4AF37] text-[#0B1F3A]'
                    : tier.medal === 'Bạc'
                    ? 'bg-[#DCE7F5] text-[#0B1F3A]'
                    : 'bg-[#FFEDCC] text-[#714100]'
                }`}
              >
                2 {tier.medal}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 6-Round Referee Rotation */}
      <section className="bg-white border border-[#DCE5EF] rounded-[13px] overflow-hidden">
        <div className="px-3.5 py-2.5 bg-[#F5F8FB] border-b border-[#DCE5EF]">
          <h2 className="text-[14px] font-black text-[#0B1F3A]">
            Bảng xoay tua trọng tài 6 lượt
          </h2>
        </div>
        <div className="divide-y divide-[#E8EFF6]">
          {rounds.map((r) => {
            const ms = Object.values(db.matches)
              .filter((m) => m.round === r)
              .sort((a, b) => a.court - b.court);
            const first = ms[0];
            return (
              <div key={r} className="p-3 text-[12px]">
                <div className="flex items-center justify-between font-black text-[#0B1F3A] mb-1">
                  <span>Lượt 0{r}</span>
                  {first && (
                    <span className="text-[11px] font-bold text-[#50647B] tabular-nums">
                      {formatMatchTimeRange(
                        db.tournament.startTime,
                        first.offsetStartMin,
                        first.offsetEndMin
                      )}
                    </span>
                  )}
                </div>
                {ms.map((m) => {
                  const refRes = resolvePair(m.refPairSource, db);
                  const sug = suggestNextRef(m, db);
                  const display = m.actualMainRef
                    ? `${m.actualMainRef} (Chính) · ${m.actualAssistantRef ?? ''}`
                    : sug.mainRef
                    ? `${sug.mainRef} (Chính) · ${sug.assistantRef ?? ''}`
                    : refRes.placeholder;
                  return (
                    <div key={m.id} className="text-[#50647B] text-[11.5px] mt-0.5">
                      <strong className="text-[#0B1F3A]">Sân {m.court}:</strong> Tài {display}
                    </div>
                  );
                })}
                {r === 5 && (
                  <div className="text-[#50647B] text-[11.5px] italic mt-0.5">
                    Sân 2: Nghỉ lượt 5 — Chờ kết quả Tranh 5–6
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Ref Count Summary */}
      <section className="bg-white border border-[#DCE5EF] rounded-[13px] p-3.5">
        <h2 className="text-[14px] font-black text-[#0B1F3A] mb-2">
          Số lần cầm máy trọng tài chính
        </h2>
        <div className="grid grid-cols-2 gap-1.5 text-[11.5px]">
          {ALL_PLAYERS.map((p) => (
            <div
              key={p.name}
              className="flex items-center justify-between px-2.5 py-1.5 rounded-[8px] bg-[#F5F8FB]"
            >
              <span className="font-bold text-[#0B1F3A] truncate">{p.name}</span>
              <span className="font-black text-[#216646] tabular-nums">
                {refCounts[p.name] ?? 0}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Subtle footer (5-tap to /admin) */}
      <footer className="py-3 text-center">
        <button
          type="button"
          onClick={handleFooterSecretTap}
          className="text-[11px] font-semibold text-[#69819C] select-none"
        >
          FWB OPEN 2026 · Friends With Badminton · 20.12.2026
        </button>
      </footer>

      <PocketRulesModal open={openPocketRules} onClose={() => setOpenPocketRules(false)} />
    </div>
  );
};
