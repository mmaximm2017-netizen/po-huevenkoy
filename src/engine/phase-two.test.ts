import {describe,it,expect} from 'vitest';
import {applyPhaseTwo,canEverDiscard,type PhaseTwo} from './phase-two';
const fixture=():PhaseTwo=>({hands:[[{rank:6,suit:'clubs'},{rank:9,suit:'hearts'}],[{rank:7,suit:'clubs'},{rank:10,suit:'hearts'}],[{rank:8,suit:'clubs'},{rank:11,suit:'hearts'}]],table:[],discarded:[],turn:0,trump:null,threshold:3,pendingDiscard:false,pendingDefeat:null,last:null});
describe('phase two',()=>{
 it('allows any opening card',()=>{const s=applyPhaseTwo(fixture(),0,{kind:'play',index:0});expect(s.last?.violation).toBe(false);expect(s.turn).toBe(1);});
 it('keeps discard provisional until next action',()=>{
 let s=fixture();for(let i=0;i<3;i++)s=applyPhaseTwo(s,i,{kind:'play',index:0});
 expect(s.pendingDiscard).toBe(true);expect(s.table).toHaveLength(3);expect(s.turn).toBe(2);
 s=applyPhaseTwo(s,2,{kind:'play',index:0});expect(s.discarded).toHaveLength(3);expect(s.table).toHaveLength(1);
 });
 it('records incorrect beat without blocking',()=>{let s=applyPhaseTwo(fixture(),0,{kind:'play',index:0});s=applyPhaseTwo(s,1,{kind:'play',index:1});expect(s.last?.violation).toBe(true);});
 it('takes bottom and records avoidable take',()=>{let s=applyPhaseTwo(fixture(),0,{kind:'play',index:0});s=applyPhaseTwo(s,1,{kind:'play',index:0});s=applyPhaseTwo(s,2,{kind:'take'});expect(s.last?.violation).toBe(true);expect(s.hands[2].at(-1)?.rank).toBe(6);expect(s.table[0].rank).toBe(7);});
 it('retains threshold after player exits',()=>{const f=fixture();f.hands[0].pop();const s=applyPhaseTwo(f,0,{kind:'play',index:0});expect(s.threshold).toBe(3);expect(s.hands[0]).toHaveLength(0);});
 it('requires final defeat confirmation',()=>{const f=fixture();f.hands[0].pop();f.hands[1]=[];f.threshold=2;let s=applyPhaseTwo(f,0,{kind:'play',index:0});expect(s.pendingDefeat).toBeNull();s=applyPhaseTwo(s,2,{kind:'play',index:0});expect(s.pendingDefeat).toBe(2);expect(()=>applyPhaseTwo(s,2,{kind:'play',index:0})).toThrow();});
 it('blocks empty table take and out of turn',()=>{expect(()=>applyPhaseTwo(fixture(),0,{kind:'take'})).toThrow();expect(()=>applyPhaseTwo(fixture(),1,{kind:'play',index:0})).toThrow();});
});

describe('exit after discard or last card taken',()=>{
 const four=():PhaseTwo=>({...fixture(),hands:[[{rank:6,suit:'clubs'}],[{rank:7,suit:'clubs'},{rank:10,suit:'hearts'}],[{rank:9,suit:'clubs'}],[{rank:8,suit:'clubs'},{rank:11,suit:'hearts'}]],threshold:4,active:[0,1,2,3]});
 for(const action of [{kind:'play',index:0},{kind:'take'}] as const)it('keeps empty player until table clears after '+action.kind,()=>{
 let s=four();s=applyPhaseTwo(s,0,{kind:'play',index:0});s=applyPhaseTwo(s,1,{kind:'play',index:0});s=applyPhaseTwo(s,2,{kind:'take'});s=applyPhaseTwo(s,3,action);
 expect(s.active).toEqual(action.kind==='play'?[0,1,2,3]:[1,2,3]);expect(s.turn).toBe(action.kind==='play'?0:1);expect(s.threshold).toBe(action.kind==='play'?4:3);expect(s.pendingDefeat).toBeNull();
 expect(s.hands[0]).toHaveLength(0);if(action.kind==='play')expect(applyPhaseTwo(s,0,{kind:'take'}).hands[0]).toHaveLength(1);else expect(()=>applyPhaseTwo({...s,turn:0},0,{kind:'take'})).toThrow();
 });
 it('eliminates two empty hands at discard commit',()=>{
 let s=four();s.hands[2]=[{rank:8,suit:'clubs'}];s.hands[3][0]={rank:9,suit:'clubs'};
 for(let i=0;i<4;i++)s=applyPhaseTwo(s,i,{kind:'play',index:0});
 expect(s.pendingDiscard).toBe(true);expect(s.threshold).toBe(4);
 s=applyPhaseTwo(s,3,{kind:'play',index:0});expect(s.active).toEqual([1,3]);expect(s.threshold).toBe(2);
 });
});

it('detects an impossible discard with three incompatible cards',()=>{const s:PhaseTwo={...fixture(),hands:[[{rank:6,suit:'clubs'}],[],[{rank:7,suit:'hearts'},{rank:9,suit:'spades'}]],active:[0,2],threshold:2,turn:2};expect(canEverDiscard(s)).toBe(false);const n=applyPhaseTwo(s,2,{kind:'play',index:1});expect(n.pendingDraw).toBe(true);expect(n.pendingDefeat).toBe(0);});
it('recognizes a legal chain using trump but not across spades',()=>{const s:PhaseTwo={...fixture(),hands:[[{rank:14,suit:'hearts'}],[{rank:6,suit:'clubs'}],[{rank:7,suit:'clubs'}]],trump:'clubs'};expect(canEverDiscard(s)).toBe(true);expect(canEverDiscard({...s,trump:null})).toBe(false);});

it('never returns a turn to a player eliminated in an earlier discard',()=>{
 let s:PhaseTwo={...fixture(),hands:[[{rank:6,suit:'clubs'}],[{rank:7,suit:'clubs'},{rank:9,suit:'hearts'},{rank:12,suit:'clubs'}],[{rank:8,suit:'clubs'},{rank:10,suit:'hearts'},{rank:11,suit:'clubs'}]],active:[0,1,2]};
 for(let i=0;i<3;i++)s=applyPhaseTwo(s,i,{kind:'play',index:0});
 s=applyPhaseTwo(s,2,{kind:'play',index:0});
 expect(s.active).toEqual([1,2]);expect(s.turn).toBe(1);
 s=applyPhaseTwo(s,1,{kind:'take'});expect(s.turn).toBe(2);
 s=applyPhaseTwo(s,2,{kind:'play',index:0});expect(s.turn).toBe(1);
 expect(s.hands[0]).toHaveLength(0);expect(()=>applyPhaseTwo({...s,turn:0},0,{kind:'take'})).toThrow();
});

it('ends the game after the last opponent card is taken, preserving final challenge',()=>{
 let s:PhaseTwo={...fixture(),hands:[[{rank:6,suit:'clubs'}],[],[{rank:7,suit:'hearts'},{rank:8,suit:'hearts'}]],active:[0,2],threshold:2};
 s=applyPhaseTwo(s,0,{kind:'play',index:0});s=applyPhaseTwo(s,2,{kind:'take'});
 expect(s.pendingDefeat).toBe(2);expect(s.pendingDraw).toBeFalsy();expect(s.hands[2]).toHaveLength(3);expect(s.table).toHaveLength(0);expect(()=>applyPhaseTwo(s,2,{kind:'play',index:0})).toThrow();
});
