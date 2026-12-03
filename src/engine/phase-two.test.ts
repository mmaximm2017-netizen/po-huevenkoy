import {describe,it,expect} from 'vitest';
import {applyPhaseTwo,type PhaseTwo} from './phase-two';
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
 it('requires final defeat confirmation',()=>{const f=fixture();f.hands[0].pop();f.hands[1]=[];f.threshold=2;const s=applyPhaseTwo(f,0,{kind:'play',index:0});expect(s.pendingDefeat).toBe(2);expect(()=>applyPhaseTwo(s,2,{kind:'play',index:0})).toThrow();});
 it('blocks empty table take and out of turn',()=>{expect(()=>applyPhaseTwo(fixture(),0,{kind:'take'})).toThrow();expect(()=>applyPhaseTwo(fixture(),1,{kind:'play',index:0})).toThrow();});
});
