import {describe,it,expect} from 'vitest';
import {newGame,applyGame} from './game';
import {observe,inferSuspicion} from './bot-view';
import {createBot,updateBot,scheduleBot} from './bot-runtime';
import {decide,newMemory,type Observation} from './bot';
describe('bot runtime',()=>{
 it('exposes no deck contents or hidden violation flags',()=>{
 const g=newGame(4,0,()=>0);
 const o=observe(g,1)!;
 expect(o).not.toHaveProperty('deck');
 expect(o).not.toHaveProperty('stacks');
 expect(o).not.toHaveProperty('hands');
 expect(o.own.length).toBe(1);
 });
 it('observations cannot mutate game state',()=>{
 const g=newGame(3,0);
 const o=observe(g,0)!;o.own.length=0;
 expect(observe(g,0)!.own.length).toBe(1);
 });
 it('respects normal accusation window and accelerated mode',()=>{
 const g=newGame(3,0,()=>0);
 const b=updateBot(createBot(0,3),g);
 expect(scheduleBot(b,1000,1000,'normal',()=>0.5)!.dueAt).toBeGreaterThanOrEqual(4000);
 expect(scheduleBot(b,1000,1000,'instant',()=>0.5)!.dueAt).toBe(1000);
 });
 it('remembers public drawn cards only once per revision',()=>{
 const g=newGame(3,0,()=>0);
 let b=updateBot(createBot(1,3),g);
 const next=applyGame(g,0,{kind:'one',action:{kind:'draw'}},g.revision);
 b=updateBot(b,next);
 expect(b.memory.seen.length).toBe(1);
 expect(updateBot(b,next)).toEqual(b);
 });
 it('recognizes premature draw from public tops',()=>{
 const before:Observation={phase:1,actor:1,count:3,turn:0,revision:0,own:[{rank:6,suit:'clubs'}],tops:[{rank:7,suit:'clubs'},{rank:6,suit:'clubs'},{rank:9,suit:'clubs'}],sizes:[1,1,1],deckCount:33,held:null};
 const after:Observation={...before,revision:1,deckCount:32,held:{card:{rank:8,suit:'clubs'},source:'deck'},last:{actor:0,suspicion:0}};
 expect(inferSuspicion(before,after)).toBe(1);
 });
 it('accuses on strong evidence independently of random delay',()=>{
 const o:Observation={phase:2,actor:1,count:3,turn:0,revision:2,own:[{rank:6,suit:'clubs'}],sizes:[1,1,1],table:[],trump:null,pendingDiscard:false,pendingDefeat:null,last:{actor:0,suspicion:1}};
 expect(decide(o,newMemory(3),()=>0)?.action.kind).toBe('challenge');
 expect(decide(o,newMemory(3),()=>0.99)?.action.kind).toBe('challenge');
 });
});
