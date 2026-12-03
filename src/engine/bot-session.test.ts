import {describe,it,expect} from 'vitest';
import {newGame} from './game';
import {createSession,plan,tick,pause,setSpeed,undo,dispatch} from './bot-session';
describe('bot session',()=>{
 it('requires at least one human',()=>expect(()=>createSession(newGame(3,0),[0,1,2],true,0)).toThrow());
 it('executes scheduled bot action only when due',()=>{
 const s=plan(createSession(newGame(3,0,()=>0),[0,1],false,0),0,()=>0.5);
 expect(s.queue.length).toBeGreaterThan(0);
 expect(tick(s,0)).toBe(s);
 expect(tick(s,5000).game.revision).toBe(1);
 });
 it('freezes actions while paused',()=>{
 const s=pause(plan(createSession(newGame(3,0),[0],true,0),0),true);
 expect(tick(s,10000,true)).toBe(s);
 expect(()=>dispatch(s,0,{kind:'one',action:{kind:'draw'}},0,10000)).toThrow();
 });
 it('restores game and bot memory on undo without reusing revisions',()=>{
 const s=createSession(newGame(3,0,()=>0),[1,2],true,0);
 const n=dispatch(s,0,{kind:'one',action:{kind:'draw'}},0,1000);
 const u=undo(n);
 expect(u.game).toEqual({...s.game,revision:2});
 expect(u.bots.map(b=>b.memory)).toEqual(s.bots.map(b=>b.memory));
 expect(u.log).toEqual([]);
 expect(u.queue).toEqual([]);
 });
 it('requires manual tick in step mode',()=>{
 const s=plan(setSpeed(createSession(newGame(3,0),[0],true,0),'step'),0,()=>0.5);
 expect(tick(s,10000)).toBe(s);
 expect(tick(s,10000,true).game.revision).toBe(1);
 });
 it('does not repeatedly roll suspicion on unchanged state',()=>{
 const s=dispatch(createSession(newGame(3,0,()=>0),[1,2],false,0),0,{kind:'one',action:{kind:'draw'}},0,100);
 const planned=plan(s,200,()=>0.99);
 expect(planned.queue).toHaveLength(0);
 expect(plan(planned,5000,()=>0)).toBe(planned);
 });
 it('forbids debug controls in normal mode',()=>{
 const s=createSession(newGame(3,0),[1],false,0);
 expect(()=>setSpeed(s,'instant')).toThrow();
 expect(()=>undo(s)).toThrow();
 });
});
