import { createDeck, shuffle, followsRank, type Card } from './cards';

export type Held = { card: Card; source: 'own' | 'deck' };
export type PhaseOne = {
  stacks: Card[][]; deck: Card[]; turn: number; held: Held | null;
  last: { actor: number; kind: 'takeOwn' | 'draw' | 'place'; violation: boolean; card: Card; target?: number } | null;
  finalCard: Card | null; finalRecipient: number | null;
};
export type Action = { kind: 'takeOwn' | 'draw' } | { kind: 'place'; target: number };
export function startPhaseOne(count: 3 | 4, starter: number, random = Math.random): PhaseOne {
  if (![3,4].includes(count) || !Number.isInteger(starter) || starter < 0 || starter >= count) throw Error('Invalid roster');
  const deck = shuffle(createDeck(), random);
  return { stacks: Array.from({length: count}, () => [deck.pop()!]), deck, turn: starter,
    held: null, last: null, finalCard: null, finalRecipient: null };
}
export function ownTargets(state: PhaseOne): number[] {
  if (state.last?.kind === 'place' && state.last.actor === state.turn && state.last.target === state.turn) return [];
  const card = state.stacks[state.turn].at(-1);
  return card ? state.stacks.flatMap((s,i) => i !== state.turn && followsRank(card,s.at(-1)) ? [i] : []) : [];
}
export function applyPhaseOne(state: PhaseOne, actor: number, action: Action): PhaseOne {
  if (actor !== state.turn || state.finalRecipient !== null) throw Error('Action unavailable');
  const s: PhaseOne = structuredClone(state);
  if (action.kind === 'takeOwn' || action.kind === 'draw') {
    if (s.held) throw Error('Card already held');
    if (action.kind === 'takeOwn' && !s.stacks.some((h,i)=>i!==actor&&h.length)) throw Error('No destination available');
    const targets = ownTargets(s);
    const card = action.kind === 'takeOwn' ? s.stacks[actor].pop() : s.deck.pop();
    if (!card) throw Error('No card available');
    s.held = {card, source: action.kind === 'takeOwn' ? 'own' : 'deck'};
    s.last = {actor, kind: action.kind, card, violation: action.kind === 'takeOwn' ? targets.length === 0 : targets.length > 0};
    if (action.kind === 'draw' && s.deck.length === 0) s.finalCard = card;
    return s;
  }
  if (action.kind !== 'place' || !s.held) throw Error('No held card');
  const {target} = action;
  if (!Number.isInteger(target) || target < 0 || target >= s.stacks.length) throw Error('Invalid target');
  const {card,source} = s.held;
  if (source === 'own' && target === actor) throw Error('Cannot return own card');
  if (target !== actor && !s.stacks[target].length) throw Error('Empty opponent stack');
  const suitable = s.stacks.some(stack => followsRank(card,stack.at(-1)));
  const matches = followsRank(card,s.stacks[target].at(-1));
  const fallback = source === 'deck' && target === actor && !suitable;
  s.stacks[target].push(card);
  s.held = null;
  s.last = {actor,kind:'place',card,target,violation: !matches && !fallback};
  if (source === 'deck' && s.deck.length === 0) s.finalRecipient = target;
  else if (target === actor && !matches) s.turn = (actor + 1) % s.stacks.length;
  return s;
}
