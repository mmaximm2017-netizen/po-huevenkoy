import {describe,it,expect} from 'vitest';
import {createRoom,resume,expire} from './room';
import {createSession} from '../engine/bot-session';
import type {Game} from '../engine/game';
describe('final confirmation timer',()=>{
 it('does not impose a deadline on final remaining player',()=>{
 const game:Game={count:3,revision:10,mode:'two',previous:null,state:{hands:[[{rank:6,suit:'clubs'}],[],[]],table:[],discarded:[],turn:0,trump:null,threshold:2,pendingDiscard:false,pendingDefeat:0,last:null}};
 const r={...createRoom('1',[]),timer:30 as const,seats:[{id:'1',bot:false},{id:'b1',bot:true},{id:'b2',bot:true}],online:['1'],session:{...createSession(game,[1,2],false,0),paused:true}};
 const next=resume(r,'1',100);
 expect(next.deadline).toBeNull();expect(expire(next,1000000).session?.paused).toBe(false);
 });
});
