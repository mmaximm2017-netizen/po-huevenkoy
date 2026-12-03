import {describe,it,expect} from 'vitest';
import {Repository,MemoryStorage,type Database} from './storage';
import {createService} from './service';
const initial=():Database=>({version:1,service:createService('a',['b','c']),training:{}});
describe('storage',()=>{
 it('serializes concurrent mutations without lost updates',async()=>{
 const repo=new Repository(new MemoryStorage(),initial);
 await Promise.all(Array.from({length:50},()=>repo.transact(async db=>{await Promise.resolve();db.service.sequence++;return {db,result:null};})));
 expect((await repo.read()).service.sequence).toBe(50);
 });
 it('does not persist failed operations and continues processing',async()=>{
 const repo=new Repository(new MemoryStorage(),initial);
 await expect(repo.transact(db=>{db.service.sequence=99;throw Error('failure');})).rejects.toThrow();
 await repo.transact(db=>{db.service.sequence++;return {db,result:null};});
 expect((await repo.read()).service.sequence).toBe(1);
 });
 it('restores persisted state across repository instances',async()=>{
 const storage=new MemoryStorage(),repo=new Repository(storage,initial);
 await repo.transact(db=>{db.service.sequence=7;return {db,result:null};});
 expect((await new Repository(storage,initial).read()).service.sequence).toBe(7);
 });
 it('isolates returned snapshots from stored state',async()=>{
 const repo=new Repository(new MemoryStorage(),initial);
 await repo.transact(db=>({db,result:null}));
 const copy=await repo.read();copy.service.sequence=100;
 expect((await repo.read()).service.sequence).toBe(0);
 });
});
