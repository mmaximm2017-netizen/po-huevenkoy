import { followsRank, beats, trumpFromLast, type Card, type Trump } from './cards';
import type { PhaseOne } from './phase-one';
export type PhaseTwo = {
 hands: Card[][]; table: Card[]; discarded: Card[]; turn: number; trump: Trump;
 active?: number[]; threshold: number; pendingDiscard: boolean; pendingDefeat: number | null;
 last: { actor: number; kind: 'play' | 'take'; card: Card; violation: boolean } | null;
};
export type PhaseTwoAction = {kind:'play'; index:number} | {kind:'take'};
export function activePlayers(s:PhaseTwo):number[]{return s.active??s.hands.flatMap((h,i)=>h.length?[i]:[]);}
export function activeCount(s: PhaseTwo): number { return activePlayers(s).length; }
export function nextActive(s: PhaseTwo, actor: number): number {
 for(let offset=1;offset<=s.hands.length;offset++){
  const i=(actor+offset)%s.hands.length;
  if(activePlayers(s).includes(i)) return i;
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
 s.active=s.hands.flatMap((h,i)=>h.length?[i]:[]);
 s.threshold=activeCount(s);
 if(s.threshold<2) throw Error('Phase two not required');
 if(!s.hands[s.turn].length) s.turn=nextActive(s,s.turn);
 return s;
}
export function applyPhaseTwo(state:PhaseTwo,actor:number,action:PhaseTwoAction):PhaseTwo {
 if(actor!==state.turn || !activePlayers(state).includes(actor) || state.pendingDefeat!==null) throw Error('Action unavailable');
 const s:PhaseTwo=structuredClone(state);
 s.active=[...activePlayers(state)];
 if(s.pendingDiscard){s.discarded.push(...s.table);s.table=[];s.pendingDiscard=false;s.active=s.active.filter(i=>s.hands[i].length);s.threshold=activeCount(s);}
 const hand=s.hands[actor],top=s.table.at(-1);
 if(action.kind==='play'){
  if(!Number.isInteger(action.index)||action.index<0||action.index>=hand.length) throw Error('Invalid card');
  const [card]=hand.splice(action.index,1);
  s.last={actor,kind:'play',card,violation:top!==undefined&&!beats(card,top,s.trump)};
  s.table.push(card);
  s.pendingDiscard=s.table.length===s.threshold;
  if(s.pendingDiscard){const remaining=s.active.filter(i=>s.hands[i].length);s.turn=hand.length?actor:remaining.find(i=>i>actor)??remaining[0]??actor;if(remaining.length===1)s.pendingDefeat=remaining[0];if(!remaining.length)s.pendingDefeat=actor;}else s.turn=nextActive(s,actor);
 }else if(action.kind==='take'){
  if(!top) throw Error('Empty table: '+JSON.stringify({actor,active:s.active,sizes:s.hands.map(h=>h.length),threshold:s.threshold,previousDiscard:state.pendingDiscard}));
  const violation=hand.some(card=>beats(card,top,s.trump));
  const card=s.table.shift()!;
  hand.push(card);s.last={actor,kind:'take',card,violation};
  s.turn=nextActive(s,actor);
  if(!s.table.length){
   // Empty-handed participants remain active, but cannot open an empty table.
   for(let k=1;k<=s.hands.length;k++){const i=(actor+k)%s.hands.length;if(s.active.includes(i)&&s.hands[i].length){s.turn=i;break;}}
  }
 }else throw Error('Unknown action');
 
 return s;
}
