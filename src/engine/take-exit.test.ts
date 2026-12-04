import {describe,it,expect} from 'vitest';
import {applyPhaseTwo,type PhaseTwo} from './phase-two';
import {applyPhaseOne,type PhaseOne} from './phase-one';
import {challengeOne,challengeTwo} from './penalty';
import type {Card} from './cards';
const c=(rank:Card['rank'],suit:Card['suit']='clubs'):Card=>({rank,suit});
describe('last card taken',()=>{
 it('exits owner and reduces threshold immediately',()=>{
 const s:PhaseTwo={hands:[[c(6)],[c(7,'hearts')],[c(8),c(10)],[c(9)]],table:[],discarded:[],turn:0,trump:null,active:[0,1,2,3],threshold:4,pendingDiscard:false,pendingDefeat:null,last:null};
 const p=applyPhaseTwo(s,0,{kind:'play',index:0});
 const t=applyPhaseTwo(p,1,{kind:'take'});
 expect(t.active).toEqual([1,2,3]);expect(t.threshold).toBe(3);expect(t.turn).toBe(2);
 expect(()=>applyPhaseTwo({...t,turn:0},0,{kind:'take'})).toThrow();
 });
 it('does not eliminate a player while another card remains on the table',()=>{
 const s:PhaseTwo={hands:[[c(6)],[c(7),c(10)],[c(8,'hearts')]],table:[],discarded:[],turn:0,trump:null,active:[0,1,2],threshold:3,pendingDiscard:false,pendingDefeat:null,last:null};
 const p=applyPhaseTwo(applyPhaseTwo(s,0,{kind:'play',index:0}),1,{kind:'play',index:0});
 const t=applyPhaseTwo(p,2,{kind:'take'});
 expect(t.active).toEqual([0,1,2]);expect(t.threshold).toBe(3);expect(t.turn).toBe(0);
 const u=applyPhaseTwo(t,0,{kind:'take'});
 expect(u.hands[0]).toEqual([c(7)]);expect(u.turn).toBe(1);expect(u.active).toEqual([0,1,2]);
 });
 it('does not restore an exited player on ordinary empty-table accusation',()=>{
 const s:PhaseTwo={hands:[[c(6)],[c(7)],[c(8)],[c(9)]],table:[],discarded:[],turn:0,trump:null,active:[0,1,2,3],threshold:4,pendingDiscard:false,pendingDefeat:null,last:null};
 const t=applyPhaseTwo(applyPhaseTwo(s,0,{kind:'play',index:0}),1,{kind:'take'});
 expect(()=>challengeTwo(t,0)).toThrow();
 const p=challengeTwo(t,2);expect(p.penalty.correct).toBe(true);
 if(p.phase===2)expect(p.state.active).not.toContain(0);
 });
 it('penalizes eight placed from own stack onto jack',()=>{
 const s:PhaseOne={stacks:[[c(8)],[c(11)],[c(7)]],deck:[c(14)],turn:0,held:null,last:null,finalCard:null,finalRecipient:null};
 const p=applyPhaseOne(applyPhaseOne(s,0,{kind:'takeOwn'}),0,{kind:'place',target:1});
 expect(p.last?.violation).toBe(true);expect(challengeOne(p,1).penalty.offender).toBe(0);
 });
});
