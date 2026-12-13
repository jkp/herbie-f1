import { describe, it, expect } from 'vitest';
import { buildTrack } from '../../src/track';
import { CIRCUITS } from '../../src/circuits';
import { createRace, stepRace } from '../../src/race';
import { aiControls } from '../../src/ai';

// The whole 22-car field, player included, driven by the AI.
describe.each(CIRCUITS)('full race at $name', def => {
  it('every classified finisher completes 2 laps at a sane pace and stays on the circuit, unless spun off or in the pits for repairs', () => {
    const track = buildTrack(def);
    const race = createRace(track, { laps: 2, countdown: 0, player: 'VER' });
    const dt = 1 / 120;
    let offTrack = 0, samples = 0;
    while (race.racers.some(r => !r.finished && !r.out) && race.time < 600) {
      stepRace(race, dt, aiControls(race.player, race));
      for (const r of race.racers) if (!r.out && !r.finished && !r.car.spin && !r.inPitLane) { samples++; if (Math.abs(r.lateral) > track.width / 2 + 1) offTrack++; }
    }
    expect(race.racers.filter(r => r.finished).length).toBeGreaterThan(race.racers.length / 2);
    for (const r of race.racers.filter(r => !r.out)) {
      expect(r.finished, r.code).toBe(true);
      const avgKmh = track.length / r.bestLap * 3.6;
      expect(avgKmh, r.code).toBeGreaterThan(80); // Monaco traffic is slow: there's no overtaking yet
      expect(avgKmh, r.code).toBeLessThan(260);
    }
    expect(offTrack / samples).toBeLessThan(0.03);
  }, 60_000);
});

describe('strategy', () => {
  it.each([[3, 1], [10, 2]])('in a %i-lap race each surviving car makes %i compulsory stop(s) and finishes', (laps, stops) => {
    const track = buildTrack(CIRCUITS.find(c => c.id === 'redbullring')!);
    const race = createRace(track, { laps, countdown: 0, player: 'VER' });
    const used = new Set<string>();
    const repairVisits = new Set<string>();
    while (race.racers.some(r => !r.finished && !r.out) && race.time < 2400) {
      stepRace(race, 1 / 120, aiControls(race.player, race));
      for (const r of race.racers) {
        if (r.inPitLane) used.add(r.code);
        if (r.pitTimer > 0 && r.damage > 0) repairVisits.add(r.code + r.pits);
      }
    }
    expect(race.racers.filter(r => r.finished).length).toBeGreaterThan(19);
    for (const r of race.racers.filter(r => !r.out)) {
      expect(used.has(r.code), r.code).toBe(true);
      expect(r.finished, r.code).toBe(true);
      expect(r.pits, r.code).toBeGreaterThanOrEqual(stops);
      for (let visit = stops; visit < r.pits; visit++) expect(repairVisits.has(r.code + visit)).toBe(true);
    }
  }, 120_000);
});

describe('mistakes', () => {
  it('in the rain some drivers lose it and spin, but the field carries on to the flag', () => {
    const track = buildTrack(CIRCUITS.find(c => c.id === 'silverstone')!);
    const race = createRace(track, { laps: 3, countdown: 0, player: 'VER', weather: 2 });
    const spun = new Set<string>();
    while (race.racers.some(r => !r.finished && !r.out) && race.time < 1200) {
      stepRace(race, 1 / 120, aiControls(race.player, race));
      for (const r of race.racers) if (r.car.spin) spun.add(r.code);
    }
    expect(spun.size).toBeGreaterThan(0);
    expect(race.racers.filter(r => r.finished).length).toBeGreaterThan(15);
  }, 120_000);
});
