import { describe, expect, it } from 'vitest';
import {
  buildCelebrationPayload,
  diffFinishedMatches,
  getMatchCelebrationMeta,
} from '../celebration';
import { createFreshSeedData } from '../seed';
import type { MatchStatus } from '../../types/tournament';

describe('match winner celebration helpers', () => {
  it('returns accurate celebration metadata by match stage', () => {
    expect(getMatchCelebrationMeta('group_a')).toEqual({
      badgeText: 'CHIẾN THẮNG',
      intensity: 'normal',
    });
    expect(getMatchCelebrationMeta('play_in_567')).toEqual({
      badgeText: 'VÀO TRANH HẠNG 5',
      intensity: 'normal',
    });
    expect(getMatchCelebrationMeta('semi_1')).toEqual({
      badgeText: 'VÀO CHUNG KẾT',
      intensity: 'major',
    });
    expect(getMatchCelebrationMeta('placement_56')).toEqual({
      badgeText: 'VÔ ĐỊCH CÚP PHONG CÁCH',
      intensity: 'major',
    });
    expect(getMatchCelebrationMeta('placement_34')).toEqual({
      badgeText: 'GIÀNH HẠNG BA · HCĐ',
      intensity: 'major',
    });
    expect(getMatchCelebrationMeta('final')).toEqual({
      badgeText: 'VÔ ĐỊCH FWB OPEN 2026',
      intensity: 'championship',
    });
  });

  it('builds CelebrationPayload with resolved names, score, court, and personalization', () => {
    const db = createFreshSeedData();
    const m1 = db.matches['m1'];
    m1.status = 'finished';
    m1.winnerSide = 'A';
    m1.sets = [{ a: 21, b: 16, pointHistory: [], initialServe: null }];

    const forWinner = buildCelebrationPayload(m1, db, 'Vân');
    expect(forWinner).not.toBeNull();
    expect(forWinner?.courtName).toBe('Sân 7');
    expect(forWinner?.winnerName).toBe('Vân – Hiếu');
    expect(forWinner?.loserName).toBe('Oanh – Thắng');
    expect(forWinner?.winnerScore).toBe(21);
    expect(forWinner?.loserScore).toBe(16);
    expect(forWinner?.isUserWinner).toBe(true);
    expect(forWinner?.myPlayerName).toBe('Vân');
    expect(forWinner?.intensity).toBe('normal');

    const forLoser = buildCelebrationPayload(m1, db, 'Oanh');
    expect(forLoser?.isUserWinner).toBe(false);
    expect(forLoser?.myPlayerName).toBeNull();

    // Match without winnerSide returns null
    const m2 = db.matches['m2'];
    expect(buildCelebrationPayload(m2, db, 'Vân')).toBeNull();
  });

  it('diffs newly finished matches without re-triggering old ones and clears reset matches', () => {
    const db = createFreshSeedData();

    // Pre-existing finished match m1 at initial load
    db.matches['m1'].status = 'finished';
    db.matches['m1'].winnerSide = 'A';
    db.matches['m1'].sets = [{ a: 21, b: 14, pointHistory: [], initialServe: null }];

    const prevStatuses: Record<string, MatchStatus> = {};
    for (const m of Object.values(db.matches)) {
      prevStatuses[m.id] = m.status;
    }
    const seenFinished = new Set<string>(['m1']);

    // No changes yet -> empty newlyFinished
    const step0 = diffFinishedMatches(db.matches, prevStatuses, seenFinished);
    expect(step0.newlyFinished).toHaveLength(0);

    // Simultaneous finish on Court 2 (m2) earlier and Court 1 (m3) slightly later
    db.matches['m2'].status = 'finished';
    db.matches['m2'].winnerSide = 'B';
    db.matches['m2'].updatedAt = 1000;

    db.matches['m3'].status = 'finished';
    db.matches['m3'].winnerSide = 'A';
    db.matches['m3'].updatedAt = 1500;

    const step1 = diffFinishedMatches(
      db.matches,
      step0.nextStatuses,
      step0.nextSeenFinished
    );
    expect(step1.newlyFinished.map((m) => m.id)).toEqual(['m2', 'm3']);
    expect(step1.nextSeenFinished.has('m1')).toBe(true);
    expect(step1.nextSeenFinished.has('m2')).toBe(true);
    expect(step1.nextSeenFinished.has('m3')).toBe(true);

    // Subsequent unrelated update (e.g. m4 score changes) must not re-trigger m1, m2, m3
    db.matches['m4'].status = 'in_progress';
    const step2 = diffFinishedMatches(
      db.matches,
      step1.nextStatuses,
      step1.nextSeenFinished
    );
    expect(step2.newlyFinished).toHaveLength(0);

    // Resetting m1 back to 'upcoming' clears m1 from seenFinished so a later finish triggers
    db.matches['m1'].status = 'upcoming';
    db.matches['m1'].winnerSide = null;
    const step3 = diffFinishedMatches(
      db.matches,
      step2.nextStatuses,
      step2.nextSeenFinished
    );
    expect(step3.newlyFinished).toHaveLength(0);
    expect(step3.nextSeenFinished.has('m1')).toBe(false);

    db.matches['m1'].status = 'finished';
    db.matches['m1'].winnerSide = 'B';
    const step4 = diffFinishedMatches(
      db.matches,
      step3.nextStatuses,
      step3.nextSeenFinished
    );
    expect(step4.newlyFinished.map((m) => m.id)).toEqual(['m1']);
  });
});
