import {describe,it,expect} from 'vitest';
import {decide,newMemory,type Observation} from './bot';
describe('mandatory beating for bots',()=>{
 for(const suit of ['clubs','hearts'] as const){
 it('must beat using '+suit,()=>{
 const o:Observation={phase:2,actor:0,count:3,turn:0,revision:1,sizes:[2,2,2],active:[0,1,2],own:[{rank:6,suit:'spades'},{rank:9,suit}],table:[{rank:8,suit:'clubs'}],trump:'hearts',pendingDiscard:false,pendingDefeat:null};
 expect(decide(o,newMemory(3),()=>0)?.action).toEqual({kind:'two',action:{kind:'play',index:1}});
 });
 }
 it('preserves intentional wrong play when no legal beat exists',()=>{
 const o:Observation={phase:2,actor:0,count:3,turn:0,revision:1,sizes:[1,2,2],active:[0,1,2],own:[{rank:6,suit:'spades'}],table:[{rank:8,suit:'clubs'}],trump:'hearts',pendingDiscard:false,pendingDefeat:null};
 expect(decide(o,newMemory(3),()=>0)?.action).toEqual({kind:'two',action:{kind:'play',index:0}});
 });
});
