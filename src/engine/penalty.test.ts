import {describe,it,expect} from 'vitest';
import {challengeOne,challengeTwo,respondPenalty,finishPenalty} from './penalty';
import type {PhaseOne} from './phase-one';
import type {PhaseTwo} from './phase-two';
import type {Card,Rank} from './cards';
const c=(rank:Rank):Card=>({rank,suit:'clubs'});
function one():PhaseOne{return {stacks:[[c(6)],[c(7)],[c(8)]],deck:[c(9)],turn:0,held:null,last:{actor:0,kind:'place',card:c(7),target:1,violation:true},finalCard:null,finalRecipient:null};}
function two():PhaseTwo{return {hands:[[],[c(9)],[c(10)]],table:[c(6),c(7),c(8)],discarded:[],turn:1,trump:null,threshold:3,pendingDiscard:true,pendingDefeat:null,last:{actor:0,kind:'play',card:c(8),violation:true}};}
describe('penalties',()=>{
 it('returns wrongly placed card and appends gifts beneath stack',()=>{
 let p=challengeOne(one(),1);
 expect(p.penalty.offender).toBe(0);
 p=respondPenalty(p,2,0);
 expect(finishPenalty(p)).toMatchObject({stacks:[[c(8),c(6),c(7)],[],[]],turn:1});
 });
 it('false accusation leaves correctly placed card in place',()=>{
 const s=one();s.last!.violation=false;
 let p=challengeOne(s,2);
 expect(p.penalty.offender).toBe(2);
 expect(p.penalty.correct).toBe(false);
 p=respondPenalty(p,0,null);p=respondPenalty(p,1,null);
 expect(finishPenalty(p)).toMatchObject({stacks:s.stacks,turn:0});
 });
 it('false accusation transfers pending drawn card to accuser',()=>{
 const s=one();s.held={card:c(9),source:'deck'};s.deck=[];s.finalCard=c(9);s.last={actor:0,kind:'draw',card:c(9),violation:false};
 const p=challengeOne(s,1);
 expect(p.state).toMatchObject({held:null,stacks:[[c(6)],[c(7),c(9)],[c(8)]],finalRecipient:2});
 });
 it('correct accusation cancels discard and restores eliminated offender',()=>{
 let p=challengeTwo(two(),1);
 expect(p.state).toMatchObject({hands:[[c(6),c(7),c(8)],[c(9)],[c(10)]],table:[],pendingDiscard:false});
 p=respondPenalty(p,1,null);p=respondPenalty(p,2,null);
 expect(finishPenalty(p)).toMatchObject({turn:1,threshold:3});
 });
 it('false accusation after discard penalizes accuser, not eliminated actor',()=>{
 const s=two();s.last!.violation=false;
 let p=challengeTwo(s,1);
 expect(p.penalty.offender).toBe(1);
 p=respondPenalty(p,2,0);
 expect(finishPenalty(p)).toMatchObject({hands:[[],[c(9),c(6),c(7),c(8),c(10)],[]],pendingDefeat:1});
 });
 it('rejects eliminated accuser and unfinished penalty',()=>{
 const s=two();s.last!.actor=1;
 expect(()=>challengeTwo(s,0)).toThrow();
 expect(()=>finishPenalty(challengeTwo(two(),1))).toThrow();
 });
 it('keeps correctly taken bottom card with original player on false accusation',()=>{
 const s=two();s.hands=[[c(6)],[c(9)],[c(10)]];s.table=[c(7),c(8)];s.pendingDiscard=false;s.last={actor:0,kind:'take',card:c(6),violation:false};
 const p=challengeTwo(s,1);
 expect(p.state).toMatchObject({hands:[[c(6)],[c(9),c(7),c(8)],[c(10)]],table:[]});
 });
});
