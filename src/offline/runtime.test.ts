import {describe,it,expect} from 'vitest';
import {OfflineRuntime,LOCAL_PLAYER} from './runtime';
import {MemoryStorage} from '../server/storage';

describe('offline runtime',()=>{
 for(const count of [3,4])it('starts and restores a '+count+' player game',async()=>{
  const storage=new MemoryStorage();
  const runtime=new OfflineRuntime(storage);
  const started=await runtime.command({kind:'trainingStart',count,debug:false,replace:false,rated:true},1000);
  expect(started.training?.room.seats).toHaveLength(count);
  expect(started.training?.room.seats.filter(s=>s.bot)).toHaveLength(count-1);
  expect(started.training?.rated).toBe(true);
  await runtime.suspend();
  const restored=new OfflineRuntime(storage);
  const state=await restored.state();
  expect(state.training?.room.game?.paused).toBe(true);
  expect(await restored.advance(100000)).toBeNull();
  const resumed=await restored.command({kind:'trainingResume'},100001);
  expect(resumed.training?.room.game?.paused).toBe(false);
  expect((await restored.repo.read()).training[LOCAL_PLAYER].rated).toBe(true);
 });
});
