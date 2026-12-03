import {describe,it,expect} from 'vitest';
import {createRoom,roster,presence,start,move,expire,resume,terminate} from './room';
function ready(){
 let r=roster(createRoom('a',['b','c','d']),'a',[{id:'a',bot:false},{id:'b',bot:false},{id:'c',bot:false}],()=>0.99);
 for(const id of ['a','b','c'])r=presence(r,id,true);
 return r;
}
describe('room',()=>{
 it('rejects unknown visitors and unauthorized roster changes',()=>{
 const r=ready();
 expect(()=>presence(r,'unknown',true)).toThrow();
 expect(()=>roster(r,'b',[])).toThrow();
 });
 it('keeps seating for identical roster',()=>{
 const r=ready();expect(roster(r,'a',[...r.seats].reverse())).toBe(r);
 });
 it('requires creator and connected players to start',()=>{
 const r=ready();expect(()=>start(r,'b',30,0)).toThrow();
 expect(()=>start(presence(r,'c',false),'a',30,0)).toThrow();
 });
 it('pauses on disconnect and resumes only when all return',()=>{
 const r=start(ready(),'a',30,0,()=>0);
 const p=presence(r,'b',false);
 expect(p.session!.paused).toBe(true);
 expect(()=>resume(p,'a',100)).toThrow();
 expect(resume(presence(p,'b',true),'a',100).deadline).toBe(30100);
 });
 it('pauses on timeout and rejects expired moves',()=>{
 const r=start(ready(),'a',30,0,()=>0);
 expect(()=>move(r,'a',{kind:'one',action:{kind:'draw'}},0,30000)).toThrow();
 expect(expire(r,30000).session!.paused).toBe(true);
 });
 it('blocks spectators and active roster changes',()=>{
 const r=presence(start(ready(),'a',null,0),'d',true);
 expect(()=>move(r,'d',{kind:'one',action:{kind:'draw'}},0,1)).toThrow();
 expect(()=>roster(r,'a',[])).toThrow();
 });
 it('allows creator to terminate a stuck game',()=>{
 const r=start(ready(),'a',null,0);
 expect(terminate(r,'a').session).toBeNull();
 });
});
