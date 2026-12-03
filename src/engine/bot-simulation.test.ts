import {describe,it,expect} from 'vitest';
import {newGame,type Game} from './game';
import {createSession,dispatch,plan,tick,setSpeed} from './bot-session';
import {observe} from './bot-view';
import {decide,newMemory} from './bot';
import {createDeck,type Card} from './cards';
function allCards(g:Game):Card[]{
 if(g.mode==='finished')return [];
 if(g.mode==='one')return [...g.state.deck,...g.state.stacks.flat(),...(g.state.held?[g.state.held.card]:[])];
 if(g.mode==='two')return [...g.state.hands.flat(),...g.state.table,...g.state.discarded];
 const p=g.state;
 return p.phase===1?[...p.state.deck,...p.state.stacks.flat(),...(p.state.held?[p.state.held.card]:[])]:[...p.state.hands.flat(),...p.state.table,...p.state.discarded];
}
const deck=createDeck().map(c=>c.suit+c.rank).sort().join(',');
describe('mixed game simulations',()=>{
 for(const count of [3,4] as const)it('completes 20 seeded '+count+' player games',()=>{
 for(let seed=1;seed<=20;seed++){
 let x=seed;const random=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};
 let s=setSpeed(createSession(newGame(count,seed%count,random),Array.from({length:count-1},(_,i)=>i+1),true,0),'instant');
 let now=0;
 for(let step=0;step<5000&&s.game.mode!=='finished';step++){
 const old=s.game.revision;now+=5000;
 const o=observe(s.game,0);const human=o?decide(o,newMemory(count),random):null;
 if(human)s=dispatch(s,0,human.action,old,now);
 else s=tick(plan(s,now,random),now);
 // Avoid retaining thousands of debug snapshots during stress testing.
 s={...s,history:[],log:[]};
 if(s.game.mode!=='finished')expect(allCards(s.game).map(c=>c.suit+c.rank).sort().join(','),'seed '+seed+' revision '+s.game.revision).toBe(deck);
 }
 expect(s.game.mode,'seed '+seed+' revision '+s.game.revision).toBe('finished');
 if(s.game.mode==='finished'){if(s.game.loser<0){expect(s.game.remaining).toBe(0);expect(s.game.points).toEqual(Array(count).fill(0));}else{expect(s.game.points[s.game.loser]).toBe(s.game.remaining*(count-1));expect(s.game.points.filter(p=>p!==0)).toHaveLength(1);}}
 }
 },30000);
});
