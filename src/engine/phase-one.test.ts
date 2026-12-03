import { describe,it,expect } from 'vitest';
import { startPhaseOne, applyPhaseOne, ownTargets, type PhaseOne } from './phase-one';
const fixture = (): PhaseOne => ({
 stacks: [[{rank:7,suit:'clubs'}],[{rank:6,suit:'hearts'}],[{rank:10,suit:'spades'}]],
 deck: [{rank:8,suit:'diamonds'},{rank:9,suit:'clubs'}], turn:0,held:null,last:null,finalCard:null,finalRecipient:null
});
describe('phase one',()=>{
 it('deals one card per player',()=>{
  for(const n of [3,4] as const){const s=startPhaseOne(n,0);expect(s.deck.length).toBe(36-n);expect(s.stacks.map(x=>x.length)).toEqual(Array(n).fill(1));}
 });
 it('moves own card and retains turn',()=>{
  const s=fixture();expect(ownTargets(s)).toEqual([1]);
  const next=applyPhaseOne(applyPhaseOne(s,0,{kind:'takeOwn'}),0,{kind:'place',target:1});
  expect(next.stacks[0]).toEqual([]);expect(next.turn).toBe(0);expect(next.last?.violation).toBe(false);expect(s.stacks[0]).toHaveLength(1);
 });
 it('allows premature draw but records violation',()=>{
  const s=applyPhaseOne(fixture(),0,{kind:'draw'});expect(s.last?.violation).toBe(true);
  expect(()=>applyPhaseOne(s,0,{kind:'draw'})).toThrow();
 });
 it('allows wrong placement and records violation',()=>{
  const s=applyPhaseOne(applyPhaseOne(fixture(),0,{kind:'takeOwn'}),0,{kind:'place',target:2});
  expect(s.last?.violation).toBe(true);expect(s.turn).toBe(0);
 });
 it('blocks return and out of turn',()=>{
  const s=applyPhaseOne(fixture(),0,{kind:'takeOwn'});
  expect(()=>applyPhaseOne(s,0,{kind:'place',target:0})).toThrow();
  expect(()=>applyPhaseOne(s,1,{kind:'place',target:2})).toThrow();
 });
 it('ends turn on fallback to own stack',()=>{
  const s=fixture();s.stacks[0]=[];
  const next=applyPhaseOne(applyPhaseOne(s,0,{kind:'draw'}),0,{kind:'place',target:0});
  expect(next.turn).toBe(1);expect(next.last?.violation).toBe(false);
 });
 it('records final card and recipient',()=>{
  const s=fixture();s.deck=[{rank:8,suit:'diamonds'}];
  const next=applyPhaseOne(applyPhaseOne(s,0,{kind:'draw'}),0,{kind:'place',target:0});
  expect(next.finalRecipient).toBe(0);expect(next.finalCard).toEqual({rank:8,suit:'diamonds'});
  expect(()=>applyPhaseOne(next,0,{kind:'takeOwn'})).toThrow();
 });
});

import {startPhaseTwo} from './phase-two';
describe('final deck card determines phase two starter',()=>{
 for(const [rank,target,starter] of [[8,0,0],[7,1,1],[12,0,1]] as const){
 it('rank '+rank+' target '+target+' starts '+starter,()=>{
 const s=fixture();s.deck=[{rank,suit:'diamonds'}];
 const end=applyPhaseOne(applyPhaseOne(s,0,{kind:'draw'}),0,{kind:'place',target});
 expect(end.last?.violation).toBe(false);
 expect(startPhaseTwo(end).turn).toBe(starter);
 expect(startPhaseTwo(end).trump).toBe('diamonds');
 });
 }
 it('skips empty next player after forced placement',()=>{
 const s=fixture();s.stacks[1]=[];s.deck=[{rank:12,suit:'diamonds'}];
 const end=applyPhaseOne(applyPhaseOne(s,0,{kind:'draw'}),0,{kind:'place',target:0});
 expect(startPhaseTwo(end).turn).toBe(2);
 });
});
