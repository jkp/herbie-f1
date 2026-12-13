import { describe, expect, it } from 'vitest';
import { layOutStand } from '../../src/grandstand';

describe('grandstand seating', () => {
  it('keeps a continuous walking aisle between each block, including empty seats', () => {
    const { seats, aisles } = layOutStand(Math.random);
    expect(aisles.length).toBeGreaterThan(1);
    for (const x of aisles) {
      expect(seats.every(seat => Math.abs(seat.x - x) > 0.9)).toBe(true);
      expect(seats.some(seat => seat.x < x)).toBe(true);
      expect(seats.some(seat => seat.x > x)).toBe(true);
    }
  });

  it('has ascending rows with occupied and empty seats and different spectator poses', () => {
    const { seats } = layOutStand(Math.random);
    const front = seats[0], back = seats.at(-1)!;
    expect(back.y).toBeGreaterThan(front.y);
    expect(back.z).toBeLessThan(front.z);
    expect(seats.some(s => !s.fan)).toBe(true);
    expect(new Set(seats.flatMap(s => s.fan ? [s.fan.pose] : [])).size).toBeGreaterThan(2);
  });
});
