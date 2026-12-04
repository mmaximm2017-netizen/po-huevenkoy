import {key} from './bot-strategy';
import {beats} from './cards';
import {decide,newMemory,remember,learnAttention,type BotMemory,type Observation,type Decision} from './bot';
import {observe,inferSuspicion} from './bot-view';
import type {Game} from './game';
export type BotRuntime={actor:number;memory:BotMemory;previous:Observation|null;observed:Observation|null};
export type ScheduledDecision=Decision&{actor:number;revision:number;dueAt:number};
export function createBot(actor:number,count:3|4):BotRuntime{return {actor,memory:newMemory(count),previous:null,observed:null};}
export function updateBot(bot:BotRuntime,g:Game):BotRuntime{
 const o=observe(g,bot.actor);
 if(!o||bot.observed?.revision===o.revision)return bot;
 const before=bot.observed;
 if(o.last)o.last.suspicion=inferSuspicion(before,o);
 let memory=bot.memory;
 if(o.phase===1&&o.held&&(!before||before.phase!==1||!before.held))memory=remember(memory,o.held.card);
 if(o.phase===2&&before?.phase===2){
  let discarded=[...(memory.discarded??[])],known=[...(memory.known??[])];
  const old=before.pendingDiscard?[]:before.table;
  if(before.pendingDiscard&&o.table.length===1)discarded=[...discarded,...before.table].slice(-12);
  if(o.table.length===old.length+1){const card=o.table.at(-1)!;known=known.filter(k=>key(k.card)!==key(card));memory=remember(memory,card);}
  if(o.table.length===old.length-1&&old.length&&o.sizes[before.turn]===before.sizes[before.turn]+1){
   const card=old[0];known=[...known.filter(k=>key(k.card)!==key(card)),{card,owner:before.turn}].slice(-8);
   if(o.last&&o.last.actor===before.turn&&known.some(k=>k.owner===before.turn&&key(k.card)!==key(card)&&beats(k.card,old.at(-1)!,o.trump)))o.last.suspicion=0.95;
  }
  memory={...memory,discarded,known};
 }
 if(o.phase==='penalty'&&before?.phase===2)memory={...memory,known:[]};
 if(o.phase==='penalty'&&before?.last&&before.phase===1){
  const accuser=o.offender!==before.last.actor?o.offender:null;
  if(accuser!==null)memory=learnAttention(memory,accuser,true);
 }
 return {...bot,memory,previous:before,observed:o};
}
export function scheduleBot(bot:BotRuntime,now:number,lastActionAt:number,mode:'normal'|'double'|'instant'|'step',random=Math.random):ScheduledDecision|null{
 if(!bot.observed)return null;
 const d=decide(bot.observed,bot.memory,random);
 if(!d)return null;
 const delay=mode==='normal'?d.delayMs:mode==='double'?d.delayMs/2:0;
 const closes=d.action.kind==='one'||d.action.kind==='two'||d.action.kind==='confirm';
 const dueAt=mode==='normal'&&closes?Math.max(now+delay,lastActionAt+3000):now+delay;
 return {...d,actor:bot.actor,revision:bot.observed.revision,dueAt};
}
