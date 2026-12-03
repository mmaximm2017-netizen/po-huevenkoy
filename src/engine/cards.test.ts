import { describe, it, expect } from 'vitest';
import { createDeck, shuffle, followsRank, beats, trumpFromLast, penaltyPoints } from './cards';
describe('cards', () => {
  it('creates 36 unique cards', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(36);
    expect(new Set(deck.map(c => c.suit + c.rank)).size).toBe(36);
  });
  it('shuffles without losing cards or mutating input', () => {
    const deck = createDeck(), original = [...deck];
    const shuffled = shuffle(deck, () => 0);
    expect(shuffled).not.toEqual(deck);
    expect(shuffled).toHaveLength(36);
    expect(shuffled).toEqual(expect.arrayContaining(deck));
    expect(deck).toEqual(original);
  });
  it('checks every rank pair regardless of suit', () => {
    for (const a of createDeck()) for (const b of createDeck())
      expect(followsRank(a,b)).toBe(a.rank === (b.rank === 14 ? 6 : b.rank + 1));
    expect(followsRank(createDeck()[0], undefined)).toBe(false);
  });
  it('isolates spades and respects trump hierarchy', () => {
    for (const trump of [null,'clubs','diamonds','hearts'] as const)
      for (const a of createDeck()) for (const b of createDeck()) {
        const expected = a.suit === b.suit ? a.rank > b.rank :
          a.suit !== 'spades' && b.suit !== 'spades' && a.suit === trump;
        expect(beats(a,b,trump)).toBe(expected);
      }
  });
  it('derives trump from final card', () => {
    for (const card of createDeck()) expect(trumpFromLast(card)).toBe(card.suit === 'spades' ? null : card.suit);
  });
  it('calculates penalties and rejects invalid counts', () => {
    expect(penaltyPoints(7,3)).toBe(14);
    expect(penaltyPoints(7,4)).toBe(21);
    expect(penaltyPoints(0,4)).toBe(0);
    expect(() => penaltyPoints(-1,3)).toThrow();
    expect(() => penaltyPoints(1.5,4)).toThrow();
  });
});
