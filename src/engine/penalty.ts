import type { Card } from './cards';
import type { PhaseOne } from './phase-one';
import { activeCount, activePlayers, nextActive, type PhaseTwo } from './phase-two';

export type Penalty = { offender: number; awaiting: number[]; correct: boolean; accuser?:number; accused?:number; reason?:string; gift?:{actor:number;card:Card} };
export type PenaltyState =
 | { phase: 1; state: PhaseOne; penalty: Penalty }
 | { phase: 2; state: PhaseTwo; penalty: Penalty };

function checkAccuser(accuser: number, actor: number, count: number) {
 if (!Number.isInteger(accuser) || accuser < 0 || accuser >= count || accuser === actor)
  throw Error('Accusation unavailable');
}
export function challengeOne(previous: PhaseOne, accuser: number): PenaltyState {
 const s = structuredClone(previous), last = s.last;
 if (!last) throw Error('No challengeable action');
 checkAccuser(accuser,last.actor,s.stacks.length);
 const offender = last.violation ? last.actor : accuser;
 if (s.held) { s.stacks[offender].push(s.held.card); s.held = null; }
 else if (last.violation && last.kind === 'place') {
  const card = s.stacks[last.target!].pop();
  if (!card || card.rank !== last.card.rank || card.suit !== last.card.suit) throw Error('Invalid card state');
  s.stacks[offender].push(card);
 }
 s.last = null;
 s.turn = (offender + 1) % s.stacks.length;
 if (!s.deck.length && s.finalCard) s.finalRecipient = s.turn;
 return {phase:1,state:s,penalty:{offender,accuser,accused:last.actor,reason:!last.violation?'Нарушения не было':last.kind==='draw'?'Взял карту из колоды, хотя мог переложить свою':last.kind==='takeOwn'?'Взял свою карту без подходящей стопки':'Положил карту не по правилам',correct:last.violation,awaiting:s.stacks.flatMap((h,i)=>i!==offender&&h.length?[i]:[])}};
}
export function challengeTwo(previous: PhaseTwo, accuser: number): PenaltyState {
 const s = structuredClone(previous), last = s.finalTakePrevious??s.last;
 if (!last) throw Error('No challengeable action');
 checkAccuser(accuser,last.actor,s.hands.length);
 if (!activePlayers(s).includes(accuser)) throw Error('Eliminated player');
 const offender = last.violation ? last.actor : accuser;
 if(s.finalTakePrevious&&last.violation){const hand=s.hands[accuser];const index=hand.findIndex(c=>c.rank===last.card.rank&&c.suit===last.card.suit);if(index>=0)s.hands[offender].push(...hand.splice(index,1));s.active=[...new Set([...activePlayers(s),offender])];}
 delete s.finalTakePrevious;delete s.exitedOnTake;
 s.hands[offender].push(...s.table);
 s.table = []; s.tableOwners=[]; s.pendingDiscard = false; s.pendingDefeat = null; s.pendingDraw=false; s.last = null;
 return {phase:2,state:s,penalty:{offender,accuser,accused:last.actor,reason:!last.violation?'Нарушения не было':last.kind==='take'?'Взял нижнюю карту, хотя мог побить верхнюю':'Не побил верхнюю карту по правилам',correct:last.violation,awaiting:s.hands.flatMap((h,i)=>i!==offender&&h.length&&activePlayers(s).includes(i)?[i]:[])}};
}
export function respondPenalty(previous: PenaltyState, actor: number, index: number | null): PenaltyState {
 const p = structuredClone(previous);
 if (!p.penalty.awaiting.includes(actor)) throw Error('Response unavailable');
 const hands = p.phase === 1 ? p.state.stacks : p.state.hands;
 delete p.penalty.gift;
 if (index !== null) {
  if (!Number.isInteger(index)||index<0||index>=hands[actor].length) throw Error('Invalid card');
  const [card]: Card[] = hands[actor].splice(index,1);
  p.penalty.gift={actor,card};
  if(p.phase===1) hands[p.penalty.offender].unshift(card);
  else hands[p.penalty.offender].push(card);
 }
 p.penalty.awaiting = p.penalty.awaiting.filter(i=>i!==actor);
 return p;
}
export function finishPenalty(previous: PenaltyState): PhaseOne | PhaseTwo {
 if(previous.penalty.awaiting.length) throw Error('Penalty incomplete');
 const p=structuredClone(previous);
 if(p.phase===1) return p.state;
 const s=p.state;
 s.active=activePlayers(s).filter(i=>s.hands[i].length);
 s.threshold=activeCount(s);
 if(s.threshold===1) {
  s.pendingDefeat=s.hands.findIndex(h=>h.length);
  s.turn=s.pendingDefeat;
 } else s.turn=nextActive(s,p.penalty.offender);
 return s;
}
