export const RANKS = [6, 7, 8, 9, 10, 11, 12, 13, 14] as const;
export const SUITS = ['clubs', 'diamonds', 'hearts', 'spades'] as const;
export type Rank = typeof RANKS[number];
export type Suit = typeof SUITS[number];
export type Card = Readonly<{ rank: Rank; suit: Suit }>;
export type Trump = Exclude<Suit, 'spades'> | null;

export function createDeck(): Card[] {
  return SUITS.flatMap(suit => RANKS.map(rank => ({rank, suit})));
}

export function shuffle(deck: readonly Card[], random: () => number = Math.random): Card[] {
  const result = [...deck];
  for (let i = result.length - 1; i > 0; i--) {
    const value = random();
    if (!(value >= 0 && value < 1)) throw new RangeError('Invalid random value');
    const j = Math.floor(value * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function followsRank(card: Card, top: Card | undefined): boolean {
  return top !== undefined && card.rank === (top.rank === 14 ? 6 : top.rank + 1);
}

export function trumpFromLast(card: Card): Trump {
  return card.suit === 'spades' ? null : card.suit;
}

export function beats(card: Card, top: Card, trump: Trump): boolean {
  if (card.suit === 'spades' || top.suit === 'spades') {
    return card.suit === top.suit && card.rank > top.rank;
  }
  if (card.suit === top.suit) return card.rank > top.rank;
  return trump !== null && card.suit === trump && top.suit !== trump;
}

export function penaltyPoints(remaining: number, participants: 3 | 4): number {
  if (!Number.isInteger(remaining) || remaining < 0 || remaining > 36 ||
      (participants !== 3 && participants !== 4)) throw new RangeError('Invalid result');
  return remaining * (participants - 1);
}
