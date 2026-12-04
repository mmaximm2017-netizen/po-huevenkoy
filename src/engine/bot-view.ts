import {followsRank,beats} from './cards';
import {activePlayers} from './phase-two';
import type {Game} from './game';
import type {Observation} from './bot';
export function observe(g:Game,actor:number):Observation|null{
 if(!Number.isInteger(actor)||actor<0||actor>=g.count)throw Error('Invalid actor');
 if(g.mode==='finished')return null;
 const base={actor,count:g.count,revision:g.revision};
 if(g.mode==='penalty'){
  const p=g.state,h=p.phase===1?p.state.stacks:p.state.hands;
  return structuredClone({...base,phase:'penalty' as const,turn:p.penalty.offender,own:h[actor],sizes:h.map(x=>x.length),awaiting:p.penalty.awaiting.includes(actor),offender:p.penalty.offender});
 }
 if(g.mode==='one'){
  const s=g.state;
  return structuredClone({...base,phase:1 as const,turn:s.finalRecipient!==null?s.stacks.findIndex(h=>h.length):s.turn,own:s.stacks[actor].slice(-1),tops:s.stacks.map(h=>h.at(-1)??null),sizes:s.stacks.map(h=>h.length),deckCount:s.deck.length,mustDraw:s.last?.kind==='place'&&s.last.actor===s.turn&&s.last.target===s.turn,held:s.held,last:s.last?{actor:s.last.actor,suspicion:0.08}:undefined});
 }
 const s=g.state;
 return structuredClone({...base,phase:2 as const,active:activePlayers(s),turn:s.turn,own:s.hands[actor],sizes:s.hands.map(h=>h.length),table:s.table,trump:s.trump,pendingDiscard:s.pendingDiscard,pendingDraw:s.pendingDraw??false,pendingDefeat:s.pendingDefeat,last:g.previous?.last?{actor:g.previous.last.actor,suspicion:0.08}:(s.finalTakePrevious??s.last)?{actor:(s.finalTakePrevious??s.last)!.actor,suspicion:0.08}:undefined});
}

/** Infer suspicion exclusively from consecutive public observations. */
export function inferSuspicion(before:Observation|null,after:Observation|null):number{
 if(!before||!after||!after.last||before.revision===after.revision)return 0;
 const actor=after.last.actor;
 if(before.phase===1&&after.phase===1){
  const top=before.tops[actor];
  const movable=!before.mustDraw&&!!top&&before.tops.some((t,i)=>i!==actor&&t!==null&&followsRank(top,t));
  if(!before.held&&after.held)return after.held.source==='deck'?(movable?1:0):movable?0:1;
  if(before.held&&!after.held){
   const card=before.held.card;
   const target=after.sizes.findIndex((n,i)=>n===before.sizes[i]+1);
   if(target<0)return 0.1;
   const match=before.tops[target]!==null&&followsRank(card,before.tops[target]!);
   const any=before.tops.some(t=>t!==null&&followsRank(card,t));
   return match||(before.held.source==='deck'&&target===actor&&!any)?0:1;
  }
 }
 if(before.phase===2&&after.phase===2){
  const table=before.pendingDiscard?[]:before.table;
  const top=table.at(-1);
  if(after.table.length===table.length+1&&top)return beats(after.table.at(-1)!,top,before.trump)?0:1;
  if(after.table.length===table.length-1)return 0.15;
 }
 return 0.08;
}
