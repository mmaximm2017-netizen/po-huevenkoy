import {describe,it,expect} from 'vitest';
import {RealtimeHub,type Peer} from './realtime';
import {Repository,MemoryStorage,type Database} from './storage';
import {createService} from './service';
const now=1800000000000,token='test-token';
async function signed(id:number){
 const p=new URLSearchParams({auth_date:String(now/1000),user:JSON.stringify({id,first_name:'Player'})});
 const enc=new TextEncoder();
 async function sign(key:Uint8Array<ArrayBuffer>,message:string){const k=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']);return new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(message)));}
 const hash=await sign(await sign(enc.encode('WebAppData'),token),'auth_date='+now/1000+'\nuser='+p.get('user'));
 p.set('hash',Array.from(hash,x=>x.toString(16).padStart(2,'0')).join(''));return p.toString();
}
function setup(){
 const repo=new Repository(new MemoryStorage(),():Database=>({version:1,service:createService('1',['2','3']),training:{}}));
 return {repo,hub:new RealtimeHub(repo,token)};
}
function peer(){const messages:any[]=[],closed:number[]=[];const p:Peer={send:s=>messages.push(JSON.parse(s)),close:c=>closed.push(c)};return {p,messages,closed};}
describe('realtime',()=>{
 it('rejects unauthorized connections',async()=>{const {hub}=setup();await expect(hub.connect(peer().p,await signed(9),now)).rejects.toThrow();});
 it('preserves presence until last connection closes',async()=>{const {hub,repo}=setup(),a=peer(),b=peer();await hub.connect(a.p,await signed(1),now);await hub.connect(b.p,await signed(1),now);await hub.disconnect(a.p,now);expect((await repo.read()).service.room.online).toContain('1');await hub.disconnect(b.p,now);expect((await repo.read()).service.room.online).not.toContain('1');});
 it('rejects client-controlled presence',async()=>{const {hub,repo}=setup(),a=peer();await hub.connect(a.p,await signed(1),now);await hub.receive(a.p,JSON.stringify({kind:'presence',connected:false}),now);expect(a.messages.some(m=>m.type==='error')).toBe(true);expect((await repo.read()).service.room.online).toContain('1');});
 it('broadcasts individualized state without deck contents',async()=>{const {hub}=setup(),a=peer(),b=peer(),c=peer();for(const [i,p] of [a,b,c].entries())await hub.connect(p.p,await signed(i+1),now);await hub.receive(a.p,JSON.stringify({kind:'roster',seats:['1','2','3'].map(id=>({id,bot:false}))}),now);await hub.receive(a.p,JSON.stringify({kind:'start',timer:null}),now);const av=a.messages.at(-1).room,bv=b.messages.at(-1).room;expect(av.actor).not.toBe(bv.actor);expect(av.game).not.toHaveProperty('deck');expect(bv.game).not.toHaveProperty('stacks');});
 it('limits request rate',async()=>{const {hub}=setup(),a=peer();await hub.connect(a.p,await signed(1),now);for(let i=0;i<13;i++)await hub.receive(a.p,'{"kind":"view"}',now);expect(a.messages.at(-1).error).toBe('Rate or size limit');});
});

describe('hibernation scheduling',()=>{
 it('restores authenticated connection without a new login',async()=>{
 const {hub,repo}=setup(),a=peer();await hub.connect(a.p,await signed(1),now);
 const state=hub.snapshot(a.p);expect(state).not.toBeNull();
 const restored=new RealtimeHub(repo,token),b=peer();restored.restore(b.p,state!);
 await restored.receive(b.p,'{"kind":"view"}',now+1000);
 expect(b.messages.some(m=>m.type==='result')).toBe(true);
 expect((await repo.read()).service.room.online).toContain('1');
 await restored.disconnect(b.p,now+2000);expect((await repo.read()).service.room.online).not.toContain('1');
 });
 it('does not schedule idle polling in an empty lobby',async()=>{
 const {hub}=setup();expect(await hub.nextWake(now)).toBeNull();
 const a=peer();await hub.connect(a.p,await signed(1),now);
 expect(await hub.nextWake(now)).toBe(now+3600000);
 });
 it('schedules the game deadline for a human-only room',async()=>{
 const {hub,repo}=setup(),a=peer(),b=peer(),c=peer();
 for(const [i,p] of [a,b,c].entries())await hub.connect(p.p,await signed(i+1),now);
 await hub.receive(a.p,JSON.stringify({kind:'roster',seats:['1','2','3'].map(id=>({id,bot:false}))}),now);
 await hub.receive(a.p,JSON.stringify({kind:'start',timer:30}),now);
 expect(await hub.nextWake(now)).toBe(now+30000);
 await hub.tick(now+30000);expect((await repo.read()).service.room.session?.paused).toBe(true);
 });
 it('schedules bot planning and then the actual queued decision',async()=>{
 const {hub,repo}=setup(),a=peer();await hub.connect(a.p,await signed(1),now);
 await hub.receive(a.p,JSON.stringify({kind:'trainingStart',count:3,debug:false,replace:false}),now);
 expect(await hub.nextWake(now)).toBe(now+1);
 await hub.tick(now+1);
 const s=(await repo.read()).training['1'].session;
 expect(await hub.nextWake(now+1)).toBe(s.queue[0]?.dueAt??now+3600000);
 });
});

it('broadcasts presence changes when a restored connection expires',async()=>{
 const {hub,repo}=setup(),a=peer(),b=peer();
 await hub.connect(a.p,await signed(1),now);
 await hub.connect(b.p,await signed(2),now+1000);
 await hub.receive(a.p,JSON.stringify({kind:'roster',seats:['1','2'].map(id=>({id,bot:false}))}),now+1000);
 const restored=new RealtimeHub(repo,token);
 restored.restore(a.p,hub.snapshot(a.p)!);restored.restore(b.p,hub.snapshot(b.p)!);
 await restored.tick(now+3600000);
 expect(a.closed).toContain(1008);
 expect(b.messages.at(-1).room.seats.find((s:any)=>s.id==='1').online).toBe(false);
});

describe('authorization after hibernation',()=>{
 it('rejects admin commands from ordinary players after restoration',async()=>{
 const {hub,repo}=setup(),a=peer();await hub.connect(a.p,await signed(2),now);
 const restored=new RealtimeHub(repo,token);restored.restore(a.p,hub.snapshot(a.p)!);
 await restored.receive(a.p,JSON.stringify({kind:'access',target:'9',enabled:true}),now+1000);
 expect(a.messages.some(m=>m.type==='error')).toBe(true);
 expect((await repo.read()).service.room.allowlist).not.toContain('9');
 });
 it('preserves rate limit after restoration',async()=>{
 const {hub,repo}=setup(),a=peer();await hub.connect(a.p,await signed(1),now);
 for(let i=0;i<12;i++)await hub.receive(a.p,'{"kind":"view"}',now);
 const restored=new RealtimeHub(repo,token);restored.restore(a.p,hub.snapshot(a.p)!);
 await restored.receive(a.p,'{"kind":"view"}',now);
 expect(a.messages.at(-1).error).toBe('Rate or size limit');
 });
 it('preserves invitation cooldown after restoration',async()=>{
 const {hub,repo}=setup(),a=peer();await hub.connect(a.p,await signed(1),now);
 await hub.receive(a.p,JSON.stringify({kind:'notificationPreference',notification:'invite',enabled:false}),now);
 await repo.transact(db=>({db:{...db,invitationTimes:{'2':now}},result:null}));
 const restored=new RealtimeHub(repo,token);restored.restore(a.p,hub.snapshot(a.p)!);
 await restored.receive(a.p,JSON.stringify({kind:'invite',target:'2'}),now+1000);
 expect(a.messages.some(m=>m.type==='error')).toBe(true);
 expect((await repo.read()).invitationTimes?.['2']).toBe(now);
 });
});
