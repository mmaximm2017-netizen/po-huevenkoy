import { followsRank, beats, trumpFromLast, type Card, type Trump } from './cards';
import type { PhaseOne } from './phase-one';
export type PhaseTwo = {
 hands: Card[][]; table: Card[]; discarded: Card[]; turn: number; trump: Trump;
 threshold: number; pendingDiscard: boolean; pendingDefeat: number | null;
 last: { actor: number; kind: 'play' | 'take'; card: Card; violation: boolean } | null;
};
export type PhaseTwoAction = {kind:'play'; index:number} | {kind:'take'};
export function activeCount(s: PhaseTwo): number { return s.hands.filter(h=>h.length>0).length; }
export function nextActive(s: PhaseTwo, actor: number): number {
 for(let offset=1;offset<=s.hands.length;offset++){
  const i=(actor+offset)%s.hands.length;
  if(s.hands[i].length) return i;
 }
 throw Error('No active player');
}
export function startPhaseTwo(previous: PhaseOne): PhaseTwo {
 if(previous.finalRecipient===null || !previous.finalCard || previous.held || previous.deck.length) throw Error('Phase one incomplete');
 const last=previous.last;
 const forcedOwn=last?.kind==='place'&&!last.violation&&last.actor===last.target&&!followsRank(last.card,previous.stacks[last.actor].at(-2));
 const starter=forcedOwn?(last.actor+1)%previous.stacks.length:previous.finalRecipient;
 const s: PhaseTwo={hands:structuredClone(previous.stacks),table:[],discarded:[],turn:starter,
 trump:trumpFromLast(previous.finalCard),threshold:0,pendingDiscard:false,pendingDefeat:null,last:null};
 s.threshold=activeCount(s);
 if(s.threshold<2) throw Error('Phase two not required');
 if(!s.hands[s.turn].length) s.turn=nextActive(s,s.turn);
 return s;
}
export function applyPhaseTwo(state:PhaseTwo,actor:number,action:PhaseTwoAction):PhaseTwo {
 if(actor!==state.turn || !state.hands[actor]?.length || state.pendingDefeat!==null) throw Error('Action unavailable');
 const s:PhaseTwo=structuredClone(state);
 if(s.pendingDiscard){s.discarded.push(...s.table);s.table=[];s.pendingDiscard=false;s.threshold=activeCount(s);}
 const hand=s.hands[actor],top=s.table.at(-1);
 if(action.kind==='play'){
  if(!Number.isInteger(action.index)||action.index<0||action.index>=hand.length) throw Error('Invalid card');
  const [card]=hand.splice(action.index,1);
  s.last={actor,kind:'play',card,violation:top!==undefined&&!beats(card,top,s.trump)};
  s.table.push(card);
  s.pendingDiscard=s.table.length===s.threshold;
  s.turn=s.pendingDiscard&&hand.length?actor:nextActive(s,actor);
 }else if(action.kind==='take'){
  if(!top) throw Error('Empty table');
  const violation=hand.some(card=>beats(card,top,s.trump));
  const card=s.table.shift()!;
  hand.push(card);s.last={actor,kind:'take',card,violation};
  s.turn=nextActive(s,actor);
  if(!s.table.length)s.threshold=activeCount(s);
 }else throw Error('Unknown action');
 if(activeCount(s)===1)s.pendingDefeat=s.hands.findIndex(h=>h.length>0);
 return s;
}
