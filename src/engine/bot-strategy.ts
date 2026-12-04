import {beats,createDeck,shuffle,type Card} from './cards';
import type {BotMemory,Observation} from './bot';
type View=Extract<Observation,{phase:2}>;
export const key=(c:Card)=>c.suit+':'+c.rank;
export function chooseCard(o:View,m:BotMemory,legal:number[],random:()=>number):number{
 if(legal.length===1)return legal[0];
 const active=o.active??o.sizes.flatMap((n,i)=>n||i===o.actor?[i]:[]);
 const table=o.pendingDiscard?[]:o.table;
 const blocked=new Set([...o.own,...o.table,...(m.discarded??[])].map(key));
 const known=(m.known??[]).filter(k=>active.includes(k.owner)&&k.owner!==o.actor&&!blocked.has(key(k.card)));
 const pool=createDeck().filter(c=>!blocked.has(key(c)));
 const strength=(c:Card)=>pool.filter(x=>beats(x,c,o.trump)).length;
 const scores=legal.map(()=>0);
 const samples=active.length===2?64:32;
 for(let sample=0;sample<samples;sample++){
  const hands:Card[][]=Array.from({length:o.count},()=>[]);
  hands[o.actor]=[...o.own];
  const used=new Set<string>();
  for(const k of known)if(hands[k.owner].length<o.sizes[k.owner]&&!used.has(key(k.card))){hands[k.owner].push(k.card);used.add(key(k.card));}
  const rest=shuffle(pool.filter(c=>!used.has(key(c))),random);
  for(const i of active)if(i!==o.actor)while(hands[i].length<o.sizes[i]&&rest.length)hands[i].push(rest.pop()!);
  for(let j=0;j<legal.length;j++){
   const h=hands.map(x=>[...x]);let a=[...active],t=[...table],turn=o.actor;
   const next=(actor:number)=>{for(let k=1;k<=o.count;k++){const i=(actor+k)%o.count;if(a.includes(i))return i;}return actor;};
   const move=(index:number)=>{
    const actor=turn;
    if(index>=0){t.push(h[actor].splice(index,1)[0]);if(t.length===a.length){t=[];a=a.filter(i=>h[i].length);turn=a.includes(actor)?actor:next(actor);return;}}
    else {const c=t.shift();if(c)h[actor].push(c);if(!t.length)a=a.filter(i=>h[i].length);}
    turn=next(actor);
   };
   move(legal[j]);
   for(let step=0;step<48&&a.length>1&&a.includes(o.actor);step++){
    const top=t.at(-1),options=h[turn].flatMap((c,i)=>!top||beats(c,top,o.trump)?[i]:[]);
    options.sort((i,j)=>{const value=(c:Card)=>c.rank+(c.suit===o.trump?9:0);return value(h[turn][i])-value(h[turn][j]);});
    if(!options.length&&!t.length)break;
    move(options[0]??-1);
   }
   const n=h[o.actor].length;
   scores[j]+=!a.includes(o.actor)?100:a.length===1?-100-n*3:-n*4+Math.min(...a.filter(i=>i!==o.actor).map(i=>h[i].length))*1.5;
  }
 }
 return legal.map((i,j)=>({i,score:scores[j]/samples+strength(o.own[i])*0.04})).sort((a,b)=>b.score-a.score)[0].i;
}
