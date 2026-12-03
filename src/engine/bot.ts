import {beats,followsRank,type Card,type Trump} from './cards';
import type {GameAction} from './game';
export type BotMemory={seen:Card[];attention:number[]};
export type Observation={actor:number;count:3|4;turn:number;revision:number;last?:{actor:number;suspicion:number};sizes:number[]} & (
 {phase:1;own:Card[];tops:(Card|null)[];deckCount:number;mustDraw?:boolean;held:{card:Card;source:'own'|'deck'}|null} |
 {phase:2;active?:number[];own:Card[];table:Card[];trump:Trump;pendingDiscard:boolean;pendingDraw?:boolean;pendingDefeat:number|null} |
 {phase:'penalty';own:Card[];awaiting:boolean;offender:number}
);
export type Decision={action:GameAction;reason:string;delayMs:number};
export function newMemory(count:3|4):BotMemory{return {seen:[],attention:Array(count).fill(0.5)};}
export function remember(memory:BotMemory,card:Card):BotMemory{return {...memory,seen:[...memory.seen,card].slice(-12)};}
export function learnAttention(memory:BotMemory,actor:number,noticed:boolean):BotMemory{
 const attention=[...memory.attention];attention[actor]=Math.max(0.1,Math.min(0.95,attention[actor]*0.8+(noticed?0.2:0)));
 return {...memory,attention};
}
export function decide(o:Observation,m:BotMemory,random=Math.random):Decision|null{
 const pick=<T>(a:T[]):T=>a[Math.floor(random()*a.length)];
 const decision=(action:GameAction,reason:string,complex=false):Decision=>({action,reason,delayMs:Math.round((complex?3000:1000)+random()*(complex?2000:1000))});
 if(o.phase==='penalty'){
  if(!o.awaiting)return null;
  const give=o.own.length>0&&(o.own.length===1||random()<0.85);
  const index=give?o.own.reduce((best,c,i)=>c.rank>o.own[best].rank?i:best,0):null;
  return decision({kind:'penalty',index},give?'Передать штрафную карту':'Отказаться от передачи');
 }
 if(o.phase===2&&!(o.active?.includes(o.actor)??!!o.own.length))return null;
 if(o.last&&o.last.actor!==o.actor&&random()<(o.last.suspicion>=0.9?0.72:o.last.suspicion>=0.5?0.12:o.last.suspicion>=0.15?0.008:0.001))
  return decision({kind:'challenge'},'Подозрение на нарушение',true);
 if(o.phase===2&&o.pendingDefeat===o.actor)return decision({kind:'confirm'},o.pendingDraw?'Подтвердить ничью':'Подтвердить поражение');
 if(o.turn!==o.actor)return null;
 const opponents=m.attention.filter((_,i)=>i!==o.actor&&o.sizes[i]>0);
 const attention=opponents.length?Math.max(...opponents):0.5;
 const risk=0.12*(1-attention);
 if(o.phase===1){
  const targets=(card:Card,allowOwn:boolean)=>o.tops.flatMap((top,i)=>top&&(allowOwn||i!==o.actor)&&followsRank(card,top)?[i]:[]);
  if(o.held){
   const legal=targets(o.held.card,o.held.source==='deck');
   const possible=o.tops.flatMap((top,i)=>i===o.actor?(o.held!.source==='deck'?[i]:[]):top?[i]:[]);
   const wrong=possible.filter(i=>!legal.includes(i));
   const target=legal.length?(wrong.length&&random()<risk?pick(wrong):pick(legal)):o.held.source==='deck'?o.actor:possible.length?pick(possible):null;
   return target===null?null:decision({kind:'one',action:{kind:'place',target}},'Выбрать стопку для карты',true);
  }
  const top=o.own.at(-1),legal=top&&!o.mustDraw?targets(top,false):[];
  if(legal.length&&(!o.deckCount||random()>=risk))return decision({kind:'one',action:{kind:'takeOwn'}},'Переложить верхнюю карту');
  if(o.deckCount)return decision({kind:'one',action:{kind:'draw'}},'Взять карту из колоды');
  if(o.sizes.filter(n=>n>0).length===1&&o.own.length)return decision({kind:'confirm'},'Подтвердить поражение');
  return null;
 }
 const top=o.pendingDiscard?undefined:o.table.at(-1);
 const legal=o.own.flatMap((c,i)=>!top||beats(c,top,o.trump)?[i]:[]);
 const wrong=o.own.flatMap((_,i)=>legal.includes(i)?[]:[i]);
 if(!legal.length){
  if(wrong.length&&random()<risk)return decision({kind:'two',action:{kind:'play',index:pick(wrong)}},'Рискнуть неправильным ходом',true);
  return decision({kind:'two',action:{kind:'take'}},'Взять нижнюю карту');
 }
 if(top&&random()<risk)return decision({kind:'two',action:{kind:'take'}},'Рискнуть взятием карты',true);
 const score=(i:number)=>{
  const card=o.own[i];
  const rememberedHigher=m.seen.filter(c=>c.suit===card.suit&&c.rank>card.rank).length;
  return card.rank+(card.suit===o.trump?20:0)-Math.min(3,rememberedHigher)*0.6+random()*2;
 };
 const ranked=legal.map(i=>({i,score:score(i)})).sort((a,b)=>a.score-b.score);
 return decision({kind:'two',action:{kind:'play',index:ranked[0].i}},'Сохранить сильные карты',legal.length>1);
}
