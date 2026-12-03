import {describe,it,expect} from 'vitest';
import {startTraining,saveTraining,resumeTraining,rematchTraining} from './training';
import {dispatch} from './bot-session';
describe('training',()=>{
 it('requires confirmation before replacing unfinished training',()=>{
 const s=startTraining('a',3,false,0,null);
 expect(()=>startTraining('a',4,true,1,s)).toThrow();
 expect(startTraining('a',4,true,1,s,true).session.game.count).toBe(4);
 });
 it('saves paused game and resumes exact state',()=>{
 const s=startTraining('a',3,true,0,null,false,()=>0);
 const n=dispatch(s.session,0,{kind:'one',action:{kind:'draw'}},0,1);
 const saved=saveTraining('a',s,n,2);
 expect(saved.session.paused).toBe(true);
 const resumed=resumeTraining('a',saved,3);
 expect(resumed.game).toEqual(n.game);
 expect(resumed.bots).toEqual(n.bots);
 expect(resumed.paused).toBe(false);
 expect(resumed.queue).toEqual([]);
 });
 it('rejects access by another user',()=>{
 const s=startTraining('a',3,false,0,null);
 expect(()=>resumeTraining('b',s,1)).toThrow();
 expect(()=>saveTraining('b',s,s.session,1)).toThrow();
 });
 it('rematch retains roster and resets memory with next starter',()=>{
 const s=startTraining('a',4,true,0,null);
 s.session.game={count:4,revision:99,mode:'finished',loser:2,remaining:4,points:[0,0,12,0]};
 const n=rematchTraining('a',s,1,()=>0);
 expect(n.session.game).toMatchObject({mode:'one',state:{turn:3},revision:0});
 expect(n.session.bots.map(b=>b.actor)).toEqual([1,2,3]);
 expect(n.session.bots.every(b=>b.memory.seen.length===0)).toBe(true);
 });
});
