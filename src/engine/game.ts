import { penaltyPoints } from './cards';
import { startPhaseOne, applyPhaseOne, type PhaseOne, type Action } from './phase-one';
import { startPhaseTwo, applyPhaseTwo, type PhaseTwo, type PhaseTwoAction } from './phase-two';
import { challengeOne, challengeTwo, respondPenalty, finishPenalty, type PenaltyState } from './penalty';

export type Game = { count: 3|4; revision: number } & (
 { mode:'one'; state:PhaseOne } |
 { mode:'two'; state:PhaseTwo; previous:PhaseOne|null } |
 { mode:'penalty'; state:PenaltyState } |
 { mode:'finished'; loser:number; remaining:number; points:number[] }
);
export type GameAction =
 {kind:'one'; action:Action} | {kind:'two';action:PhaseTwoAction} |
 {kind:'challenge'} | {kind:'penalty';index:number|null} | {kind:'confirm'};

export function newGame(count:3|4,starter:number,random=Math.random):Game {
 return {count,revision:0,mode:'one',state:startPhaseOne(count,starter,random)};
}
function result(g:Game,loser:number,remaining:number):Game {
 return {count:g.count,revision:g.revision,mode:'finished',loser,remaining,
 points:Array.from({length:g.count},(_,i)=>i===loser?penaltyPoints(remaining,g.count):0)};
}
function advanceOne(g:Game,s:PhaseOne,afterPenalty=false):Game {
 if(s.finalRecipient===null)return {count:g.count,revision:g.revision,mode:'one',state:s};
 const active=s.stacks.flatMap((h,i)=>h.length?[i]:[]);
 if(active.length===1){
  if(afterPenalty)return result(g,active[0],s.stacks[active[0]].length);
  return {count:g.count,revision:g.revision,mode:'one',state:s};
 }
 return {count:g.count,revision:g.revision,mode:'two',state:startPhaseTwo(s),previous:afterPenalty?null:s};
}
function settle(g:Game,p:PenaltyState):Game {
 if(p.penalty.awaiting.length)return {count:g.count,revision:g.revision,mode:'penalty',state:p};
 if(p.phase===1){
  const s=finishPenalty(p) as PhaseOne;
  if(s.finalRecipient!==null){
   for(let k=1;k<=s.stacks.length;k++){
    const i=(p.penalty.offender+k)%s.stacks.length;
    if(s.stacks[i].length){s.finalRecipient=i;break;}
   }
  }
  return advanceOne(g,s,true);
 }
 const s=finishPenalty(p) as PhaseTwo;
 if(s.pendingDefeat!==null)return result(g,s.pendingDefeat,s.hands[s.pendingDefeat].length);
 return {count:g.count,revision:g.revision,mode:'two',state:s,previous:null};
}
export function applyGame(g:Game,actor:number,action:GameAction,expectedRevision:number):Game {
 if(expectedRevision!==g.revision)throw Error('Stale action');
 if(!Number.isInteger(actor)||actor<0||actor>=g.count)throw Error('Invalid actor');
 let next:Game;
 switch(g.mode){
 case 'finished':throw Error('Game finished');
 case 'penalty':
  if(action.kind!=='penalty')throw Error('Penalty in progress');
  next=settle(g,respondPenalty(g.state,actor,action.index));break;
 case 'one':
  if(action.kind==='challenge')next=settle(g,challengeOne(g.state,actor));
  else if(action.kind==='one')next=advanceOne(g,applyPhaseOne(g.state,actor,action.action));
  else if(action.kind==='confirm'&&g.state.finalRecipient!==null&&g.state.stacks[actor].length&&g.state.stacks.filter(h=>h.length).length===1)
   next=result(g,actor,g.state.stacks[actor].length);
  else throw Error('Action unavailable');
  break;
 case 'two':
  if(action.kind==='challenge')next=settle(g,g.previous?challengeOne(g.previous,actor):challengeTwo(g.state,actor));
  else if(action.kind==='two'){const s=applyPhaseTwo(g.state,actor,action.action);next=s.pendingDiscard&&s.pendingDraw&&!s.last?.violation?result(g,-1,0):{count:g.count,revision:g.revision,mode:'two',state:s,previous:null};}
  else if(action.kind==='confirm'&&g.state.pendingDefeat===actor)next=result(g,g.state.pendingDraw||g.state.hands.every(h=>!h.length)?-1:actor,g.state.pendingDraw?0:g.state.hands[actor].length);
  else throw Error('Action unavailable');
  break;
 }
 return {...next,revision:g.revision+1};
}
