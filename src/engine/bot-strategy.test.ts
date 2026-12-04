import {describe,it,expect} from 'vitest';
import {decide,newMemory,type Observation} from './bot';
const fixture=():Extract<Observation,{phase:2}>=>({phase:2,actor:0,count:3,turn:0,revision:1,sizes:[2,2,2],active:[0,1,2],own:[{rank:6,suit:'clubs'},{rank:14,suit:'spades'}],table:[],trump:'hearts',pendingDiscard:false,pendingDefeat:null});
describe('phase two strategic decisions',()=>{
 it('never randomly accuses without evidence',()=>{const o={...fixture(),last:{actor:1,suspicion:0.15}};expect(decide(o,newMemory(3),()=>0)?.action.kind).toBe('two');});
 it('accuses a visible violation when still holding cards',()=>{const o={...fixture(),last:{actor:1,suspicion:1}};expect(decide(o,newMemory(3),()=>0)?.action.kind).toBe('challenge');});
 it('can ignore a violation when already a potential winner',()=>{const o={...fixture(),own:[],sizes:[0,2,0],pendingDiscard:true,pendingDefeat:1,turn:1,last:{actor:1,suspicion:1}};expect(decide(o,newMemory(3),()=>0)).toBeNull();});
 it('selects a legal card with multiple alternatives',()=>{const o=fixture();const d=decide(o,newMemory(3),()=>0.5);expect(d?.action.kind).toBe('two');});
});
