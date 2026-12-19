import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, BookOpen, Flame, Sparkles, TrendingUp, Users } from 'lucide-react';
import { PocketRulesModal } from '../components/PocketRulesModal';
import { GlassButton } from '../components/liquid-glass';
import { useTournament } from '../context/TournamentContext';
import { getPlayersFromPairs, MEDAL_STRUCTURE } from '../lib/seed';
import { computeFunStats } from '../lib/stats';
import { formatMatchTimeRange } from '../lib/time';
import { computeMatchRefPlan, computeRefCounts } from '../lib/tournament';

export const RulesPage: React.FC = () => {
  const { db } = useTournament();
  const navigate = useNavigate();
  const [openPocketRules, setOpenPocketRules] = useState(false);
  const tapTimesRef = useRef<number[]>([]);

  const funStats = computeFunStats(db);
  const refCounts = computeRefCounts(db.matches);
  const refPlan = computeMatchRefPlan(db);
  const refPool = db.tournament.refereePool ?? [];
  const playersList = getPlayersFromPairs(db.pairs);
  const displayedRefPlayers = playersList.filter(
    (p) => refPool.includes(p.name) || (refCounts[p.name] ?? 0) > 0
  );
  const nonRefCount = Math.max(0, playersList.length - refPool.length);
  const rounds = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  const handleFooterSecretTap = () => {
    const now = Date.now();
    tapTimesRef.current = [...tapTimesRef.current.filter((t) => now - t < 2500), now];
    if (tapTimesRef.current.length >= 5) {
      tapTimesRef.current = [];
      navigate('/admin');
    }
  };

  return (
    <div className="px-4 md:px-6 py-4 flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-[30px] font-extrabold text-ink leading-none">
            Luật &amp; Giải
          </h1>
          <p className="text-[12px] font-medium text-ink-muted mt-1">
            Thể thức, cơ cấu huy chương &amp; thống kê tự động
          </p>
        </div>
        <GlassButton
          size="md"
          material="tinted"
          icon={<BookOpen />}
          iconPosition="start"
          onClick={() => setOpenPocketRules(true)}
          className="rounded-control bg-navy-950 text-white font-extrabold"
        >
          Luật bỏ túi
        </GlassButton>
      </div>

      {/* Fun Stats */}
      <section className="bg-navy-950 text-white rounded-card p-3.5">
        <div className="flex items-center gap-2 mb-2.5">
          <Sparkles className="w-4 h-4 text-gold" />
          <h2 className="font-display text-[20px] font-extrabold leading-none">
            Thống kê vui (Tự động)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <div className="bg-navy-800 rounded-control p-3 flex items-start gap-2.5">
            <Flame className="w-4 h-4 text-handoff shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-ink-on-dark">
                Trận nghẹt thở nhất
              </div>
              {funStats.mostThrillingMatch ? (
                <div className="text-[12.5px] font-extrabold mt-0.5">
                  {funStats.mostThrillingMatch.pairNames} ({funStats.mostThrillingMatch.scoreText}) ·{' '}
                  <span className="text-live-dark-ink">
                    {funStats.mostThrillingMatch.tieCount} lần hòa
                  </span>
                </div>
              ) : (
                <div className="text-[12px] text-ink-on-dark mt-0.5">
                  Chờ trận đấu đầu tiên hoàn thành.
                </div>
              )}
            </div>
          </div>

          <div className="bg-navy-800 rounded-control p-3 flex items-start gap-2.5">
            <TrendingUp className="w-4 h-4 text-live shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-ink-on-dark">
                Chuỗi ghi điểm liên tiếp dài nhất
              </div>
              {funStats.longestStreak ? (
                <div className="text-[12.5px] font-extrabold mt-0.5">
                  {funStats.longestStreak.pairName}:{' '}
                  <span className="text-live-dark-ink">
                    {funStats.longestStreak.streak} điểm liên tiếp
                  </span>{' '}
                  ({funStats.longestStreak.matchLabel})
                </div>
              ) : (
                <div className="text-[12px] text-ink-on-dark mt-0.5">
                  Đang cập nhật từ lịch sử ghi điểm...
                </div>
              )}
            </div>
          </div>

          <div className="bg-navy-800 rounded-control p-3 flex items-start gap-2.5">
            <Users className="w-4 h-4 text-gold shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-ink-on-dark">
                Cặp ghi nhiều điểm nhất toàn giải
              </div>
              {funStats.topScoringPair ? (
                <div className="text-[12.5px] font-extrabold mt-0.5">
                  {funStats.topScoringPair.pairName}:{' '}
                  <span className="text-gold">
                    {funStats.topScoringPair.totalPoints} điểm
                  </span>{' '}
                  ({funStats.topScoringPair.matchesPlayed} trận)
                </div>
              ) : (
                <div className="text-[12px] text-ink-on-dark mt-0.5">
                  Chờ kết quả các trận đấu.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Format Summary */}
      <section className="bg-surface border border-border rounded-card p-3.5">
        <h2 className="font-display text-[20px] font-extrabold text-ink mb-2 leading-none">
          Thể thức &amp; Luật tính điểm (17 trận · 9 lượt)
        </h2>
        <ul className="text-[12.5px] text-ink-muted flex flex-col gap-1.5 leading-relaxed">
          <li>
            • <strong className="text-ink">8 cặp (Bảng A 4 cặp · Bảng B 4 cặp · 15 VĐV):</strong> Lưu đánh 2 cặp ở Bảng B (<strong className="text-ink">B2 &amp; B4</strong>), bỏ trận B2 gặp B4 để tránh tự gặp nhau. Lượt 6 Sân 7 nghỉ hồi sức (Bảng A xong từ Lượt 5) nên L1–L5 kín sân 100% và không cặp nào đánh 3 lượt liên tiếp.
          </li>
          <li>
            • <strong className="text-ink">Xếp hạng Bảng B:</strong> Vì số trận không đều (2–3 trận/cặp), xếp theo <strong className="text-ink">% thắng → Hiệu số điểm TB/trận → Điểm ghi TB/trận → Đối đầu</strong>. Nếu cả 2 cặp của Lưu cùng lọt Top 2, ưu tiên cặp có hạng cao hơn vào Bán kết.
          </li>
          <li>
            • <strong className="text-ink">Toàn bộ 17 trận (Vòng bảng, Bán kết, Phân hạng 5–8, Tranh 3–4 &amp; Chung kết):</strong> Đều đánh 1 ván chạm 21, cách 2 điểm để thắng và không giới hạn điểm tối đa.
          </li>
          <li>
            • <strong className="text-ink">Đổi bên sân:</strong> Khi có cặp đầu tiên chạm 11 điểm, hai đội đổi bên sân.
          </li>
        </ul>
      </section>

      {/* 8-Rank Medals Table */}
      <section className="bg-surface border border-border rounded-card overflow-hidden">
        <div className="bg-gold-bg border-b border-gold-border px-3.5 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2 font-extrabold text-[14.5px] text-ink">
            <Award className="w-4 h-4 text-gold-ink" />
            <span>Cơ cấu giải thưởng (8 hạng)</span>
          </div>
          <span className="text-[11px] font-extrabold text-gold-ink">2 Vàng · 2 Bạc · 12 Đồng</span>
        </div>

        <div className="divide-y divide-border-subtle">
          {MEDAL_STRUCTURE.map((tier) => (
            <div
              key={tier.rank}
              className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12.5px]"
            >
              <div className="min-w-0">
                <div className="font-extrabold text-ink">
                  Hạng {tier.rank} · {tier.title}
                </div>
                <div className="text-[11.5px] text-ink-muted">{tier.resultLabel}</div>
              </div>
              <span
                className={`shrink-0 px-2.5 py-0.5 rounded-chip text-[11px] font-extrabold ${
                  tier.medal === 'Vàng'
                    ? 'bg-gold text-navy-950'
                    : tier.medal === 'Bạc'
                    ? 'bg-surface-tint text-ink'
                    : 'bg-handoff-bg text-handoff-ink'
                }`}
              >
                2 {tier.medal}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* 9-Round Referee Assignment */}
      <section className="bg-surface border border-border rounded-card overflow-hidden">
        <div className="px-3.5 py-2.5 bg-surface-subtle border-b border-border">
          <h2 className="font-display text-[20px] font-extrabold text-ink leading-none">
            Lịch phân công Tổ trọng tài (9 lượt)
          </h2>
          <p className="text-[11.5px] font-medium text-ink-muted mt-1 leading-snug">
            {refPool.length} trọng tài cố định: <strong className="text-ink">{refPool.join(', ')}</strong> · {nonRefCount} VĐV còn lại không phải bắt.
          </p>
        </div>
        <div className="divide-y divide-border-subtle">
          {rounds.map((r) => {
            const ms = Object.values(db.matches)
              .filter((m) => m.round === r)
              .sort((a, b) => a.court - b.court);
            const first = ms[0];
            return (
              <div key={r} className="p-3 text-[12.5px]">
                <div className="flex items-center justify-between font-extrabold text-ink mb-1">
                  <span>Lượt 0{r}</span>
                  {first && (
                    <span className="text-[11.5px] font-bold text-ink-muted tabular-nums">
                      {formatMatchTimeRange(
                        db.tournament.startTime,
                        first.offsetStartMin,
                        first.offsetEndMin
                      )}
                    </span>
                  )}
                </div>
                {ms.map((m) => {
                  const display = m.actualMainRef ?? refPlan[m.id] ?? 'Tổ trọng tài (chờ chốt cặp)';
                  return (
                    <div key={m.id} className="text-ink-muted text-[12px] mt-0.5">
                      <strong className="text-ink">{db.courts[String(m.court) as '1' | '2'].name}:</strong> Trọng tài {display}
                    </div>
                  );
                })}
                {r === 6 && ms.length < 2 && (
                  <div className="text-ink-muted text-[11.5px] italic mt-0.5">
                    {db.courts['1'].name}: Nghỉ hồi sức Lượt 6 (Bảng A đã hoàn tất vòng bảng từ Lượt 5).
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Ref Count Summary */}
      <section className="bg-surface border border-border rounded-card p-3.5">
        <h2 className="font-display text-[20px] font-extrabold text-ink mb-2 leading-none">
          Số trận cầm máy (Tổ trọng tài)
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-[12px]">
          {displayedRefPlayers.map((p) => (
            <div
              key={p.name}
              className="flex items-center justify-between px-3 py-2 rounded-chip bg-surface-subtle"
            >
              <span className="font-bold text-ink truncate">{p.name}</span>
              <span className="font-extrabold text-live-ink tabular-nums">
                {refCounts[p.name] ?? 0} trận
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
          className="min-h-[44px] px-4 text-[11.5px] font-semibold text-ink-muted select-none"
        >
          FWB OPEN 2026 · Friends With Badminton · 20.12.2026
        </button>
        <p className="text-[11px] font-medium text-ink-muted/80 mt-0.5">
          Thiết kế &amp; phát triển bởi Quang Tùng
        </p>
      </footer>

      <PocketRulesModal open={openPocketRules} onClose={() => setOpenPocketRules(false)} />
    </div>
  );
};
