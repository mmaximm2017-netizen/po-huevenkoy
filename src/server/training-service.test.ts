import {describe,it,expect} from 'vitest';
import {trainingCommand} from './training-service';
import {Repository,MemoryStorage,type Database} from './storage';
import {createService} from './service';
const setup=()=>new Repository(new MemoryStorage(),():Database=>({version:1,service:createService('1',['2']),training:{}}));
const start={kind:'trainingStart',count:3,debug:false,replace:false};
describe('training service',()=>{
 it('isolates private sessions from shared room and ratings',async()=>{const r=setup();await trainingCommand(r,'1',start,100);await trainingCommand(r,'2',start,100);const d=await r.read();expect(d.service.room.session).toBeNull();expect(d.service.ledger.games).toHaveLength(0);expect(Object.keys(d.training)).toEqual(['1','2']);});
 it('requires replacement confirmation',async()=>{const r=setup();await trainingCommand(r,'1',start,100);await expect(trainingCommand(r,'1',start,200)).rejects.toThrow();});
 it('persists pause and resumes',async()=>{const r=setup();await trainingCommand(r,'1',start,100);await trainingCommand(r,'1',{kind:'trainingPause'},200);expect((await r.read()).training['1'].session.paused).toBe(true);await trainingCommand(r,'1',{kind:'trainingResume'},300);expect((await r.read()).training['1'].session.paused).toBe(false);});
 it('does not expose debug data in normal mode',async()=>{const r=setup();const v=await trainingCommand(r,'1',start,100);expect(v?.details).toBeNull();await expect(trainingCommand(r,'1',{kind:'trainingSpeed',speed:'instant'},200)).rejects.toThrow();});
 it('supports debug speed and explicit end',async()=>{const r=setup();const v=await trainingCommand(r,'1',{...start,debug:true},100);expect(v?.details).not.toBeNull();await trainingCommand(r,'1',{kind:'trainingSpeed',speed:'step'},200);expect((await r.read()).training['1'].session.speed).toBe('step');await trainingCommand(r,'1',{kind:'trainingEnd'},300);expect((await r.read()).training['1']).toBeUndefined();});
 it('rejects unauthorized users',async()=>{await expect(trainingCommand(setup(),'9',start,100)).rejects.toThrow();});
});
