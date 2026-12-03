import {describe,it,expect} from 'vitest';
import {newGame,applyGame,type Game,type GameAction} from './game';
import {createDeck,type Card} from './cards';
function cards(g:Game):Card[]{
 if(g.mode==='finished')throw Error('Finished state has no cards');
 if(g.mode==='one')return [...g.state.deck,...g.state.stacks.flat(),...(g.state.held?[g.state.held.card]:[])];
 if(g.mode==='two')return [...g.state.hands.flat(),...g.state.table,...g.state.discarded];
 const p=g.state;
 return p.phase===1?[...p.state.deck,...p.state.stacks.flat(),...(p.state.held?[p.state.held.card]:[])]:[...p.state.hands.flat(),...p.state.table,...p.state.discarded];
}
function check(g:Game){expect(cards(g).map(c=>c.suit+c.rank).sort()).toEqual(createDeck().map(c=>c.suit+c.rank).sort());}
function act(g:Game,actor:number,a:GameAction){const n=applyGame(g,actor,a,g.revision);if(n.mode!=='finished')check(n);return n;}
describe('integrated game',()=>{
 it('rejects stale revisions',()=>{const g=newGame(3,0);expect(()=>applyGame(g,0,{kind:'one',action:{kind:'draw'}},1)).toThrow();});
 it('resolves accusations, blocks ordinary actions and prevents duplicate penalty responses',()=>{
 let g=newGame(4,0,()=>0);
 g=act(g,0,{kind:'one',action:{kind:'draw'}});
 g=act(g,1,{kind:'challenge'});
 expect(g.mode).toBe('penalty');
 if(g.mode!=='penalty')throw Error('Expected penalty');
 expect(()=>applyGame(g,0,{kind:'one',action:{kind:'draw'}},g.revision)).toThrow();
 const actor=g.state.penalty.awaiting[0];
 g=act(g,actor,{kind:'penalty',index:0});
 expect(()=>applyGame(g,actor,{kind:'penalty',index:null},g.revision)).toThrow();
 while(g.mode==='penalty')g=act(g,g.state.penalty.awaiting[0],{kind:'penalty',index:null});
 expect(g.mode).toBe('one');
 });
 it('plays deterministic legal games with card conservation after every action',()=>{
 for(const count of [3,4] as const)for(let seed=1;seed<=20;seed++){
 let x=seed;const random=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};
 let g=newGame(count,0,random);
 for(let step=0;step<5000&&g.mode!=='finished';step++){
 if(g.mode==='one'){
 const s=g.state;
 if(s.finalRecipient!==null){g=act(g,s.stacks.findIndex(h=>h.length),{kind:'confirm'});continue;}
 const actor=s.turn;
 if(s.held){
 const c=s.held.card;const target=s.stacks.findIndex((h,i)=>(s.held!.source==='deck'||i!==actor)&&h.length&&c.rank===(h.at(-1)!.rank===14?6:h.at(-1)!.rank+1));
 g=act(g,actor,{kind:'one',action:{kind:'place',target:target<0?actor:target}});
 }else{
 const c=s.stacks[actor].at(-1);
 const mustDraw=s.last?.kind==='place'&&s.last.actor===actor&&s.last.target===actor;
 const can=!mustDraw&&c&&s.stacks.some((h,i)=>i!==actor&&h.length&&c.rank===(h.at(-1)!.rank===14?6:h.at(-1)!.rank+1));
 g=act(g,actor,{kind:'one',action:{kind:can?'takeOwn':'draw'}});
 }
 }else if(g.mode==='two'){
 const s=g.state;
 if(s.pendingDefeat!==null){g=act(g,s.pendingDefeat,{kind:'confirm'});continue;}
 const top=s.pendingDiscard?undefined:s.table.at(-1);
 const legal=s.hands[s.turn].flatMap((c,i)=>!top||(c.suit===top.suit?c.rank>top.rank:c.suit!=='spades'&&top.suit!=='spades'&&c.suit===s.trump)?[i]:[]);
 const index=legal.length?legal[Math.floor(random()*legal.length)]:-1;
 g=act(g,s.turn,{kind:'two',action:index<0?{kind:'take'}:{kind:'play',index}});
 }else throw Error('Unexpected penalty');
 }
 expect(g.mode, `count=${count}, seed=${seed}, revision=${g.revision}, state=${g.mode==='two'?JSON.stringify(g.state):g.mode}`).toBe('finished');
 if(g.mode==='finished'){if(g.loser<0){expect(g.remaining).toBe(0);expect(g.points).toEqual(Array(count).fill(0));}else expect(g.points[g.loser]).toBe(g.remaining*(count-1));}
 }
 });
});

it('confirms a draw after all four last cards are discarded',()=>{let g:Game={count:4,revision:0,mode:'two',previous:null,state:{hands:[6,7,8,9].map(rank=>[{rank,suit:'clubs'} as Card]),active:[0,1,2,3],table:[],discarded:[],turn:0,trump:null,threshold:4,pendingDiscard:false,pendingDefeat:null,last:null}};for(let i=0;i<4;i++)g=applyGame(g,i,{kind:'two',action:{kind:'play',index:0}},g.revision);expect(g.mode).toBe('two');g=applyGame(g,3,{kind:'confirm'},g.revision);expect(g).toMatchObject({mode:'finished',loser:-1,remaining:0,points:[0,0,0,0]});});
