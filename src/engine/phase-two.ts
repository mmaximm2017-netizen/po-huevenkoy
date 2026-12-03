import { followsRank, beats, trumpFromLast, type Card, type Trump } from './cards';
import type { PhaseOne } from './phase-one';
export type PhaseTwo = {
 hands: Card[][]; table: Card[]; discarded: Card[]; turn: number; trump: Trump;
 tableOwners?: number[]; exitedOnTake?: number; active?: number[]; pendingDraw?:boolean; threshold: number; pendingDiscard: boolean; pendingDefeat: number | null;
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
// A discard needs a chain of distinct cards of the current threshold length.
export function canEverDiscard(s:PhaseTwo):boolean {
 const cards=[...s.hands.flat(),...s.table];
 const memo=new Map<number,number>();
 function depth(i:number):number{const cached=memo.get(i);if(cached!==undefined)return cached;let n=1;for(let j=0;j<cards.length;j++)if(beats(cards[j],cards[i],s.trump))n=Math.max(n,1+depth(j));memo.set(i,n);return n;}
 return cards.some((_,i)=>depth(i)>=s.threshold);
}
export function applyPhaseTwo(state:PhaseTwo,actor:number,action:PhaseTwoAction):PhaseTwo {
 if(actor!==state.turn || !activePlayers(state).includes(actor) || state.pendingDefeat!==null) throw Error('Action unavailable');
 const s:PhaseTwo=structuredClone(state);
 s.active=[...activePlayers(state)];delete s.exitedOnTake;
 if(s.pendingDiscard){s.discarded.push(...s.table);s.table=[];s.tableOwners=[];s.pendingDiscard=false;s.active=s.active.filter(i=>s.hands[i].length);s.threshold=activeCount(s);}
 if(!s.active.includes(actor))throw Error('Eliminated player');
 const hand=s.hands[actor],top=s.table.at(-1);
 if(action.kind==='play'){
  if(!Number.isInteger(action.index)||action.index<0||action.index>=hand.length) throw Error('Invalid card');
  const [card]=hand.splice(action.index,1);
  s.last={actor,kind:'play',card,violation:top!==undefined&&!beats(card,top,s.trump)};
  s.tableOwners ??= s.table.map(()=>-1);
  s.table.push(card);s.tableOwners.push(actor);
  s.pendingDiscard=s.table.length===s.threshold;
  if(s.pendingDiscard){const remaining=s.active.filter(i=>s.hands[i].length);s.turn=hand.length?actor:Array.from({length:s.hands.length},(_,k)=>(actor+k+1)%s.hands.length).find(i=>remaining.includes(i))??actor;if(remaining.length===1)s.pendingDefeat=remaining[0];if(!remaining.length){s.pendingDefeat=actor;s.pendingDraw=true;}}else s.turn=nextActive(s,actor);
 }else if(action.kind==='take'){
  if(!top) throw Error('Empty table: '+JSON.stringify({actor,active:s.active,sizes:s.hands.map(h=>h.length),threshold:s.threshold,previousDiscard:state.pendingDiscard}));
  const violation=hand.some(card=>beats(card,top,s.trump));
  s.tableOwners ??= s.table.map(()=>-1);
  const owner=s.tableOwners.shift();
  const card=s.table.shift()!;
  hand.push(card);s.last={actor,kind:'take',card,violation};
  if(owner!==undefined&&owner>=0&&owner!==actor&&!s.hands[owner].length&&!s.tableOwners.includes(owner)){
   s.exitedOnTake=owner;s.active=s.active.filter(i=>i!==owner);s.threshold=activeCount(s);
  }
  if(s.active.length===1){s.pendingDefeat=s.active[0];s.turn=s.active[0];return s;}
  s.turn=nextActive(s,actor);
  if(s.table.length>=s.threshold){s.pendingDiscard=true;const remaining=s.active.filter(i=>s.hands[i].length);s.turn=remaining.includes(actor)?actor:remaining[0]??actor;if(remaining.length<=1){s.pendingDefeat=remaining[0]??actor;s.pendingDraw=!remaining.length;}return s;}
  if(!s.table.length){
   // When the last table card is taken and only one hand remains, resolve defeat before another move.
   const remaining=s.active.filter(i=>s.hands[i].length);
   if(remaining.length===1){s.pendingDefeat=remaining[0];s.turn=remaining[0];return s;}
   // Empty-handed participants remain active, but cannot open an empty table.
   for(let k=1;k<=s.hands.length;k++){const i=(actor+k)%s.hands.length;if(s.active.includes(i)&&s.hands[i].length){s.turn=i;break;}}
  }
 }else throw Error('Unknown action');
 if(!s.pendingDiscard&&s.pendingDefeat===null&&!canEverDiscard(s)){s.pendingDraw=true;s.pendingDefeat=s.turn;}
 return s;
}
