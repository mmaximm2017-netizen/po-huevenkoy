import {defaults,notices,sendNotice,type Notice,type NotificationKind} from './notifications';
import {trainingCommand,trainingView} from './training-service';
import {pause,plan,tick} from '../engine/bot-session';
import {ranking,profile,emptyLedger} from './rating';
import {authenticateTelegram} from './telegram-auth';
import {execute} from './api';
import {parseCommand} from './commands';
import {roomView} from './view';
import {botTick} from './service';
import type {Repository} from './storage';
export interface Peer{send(message:string):void;close(code:number,reason:string):void;}
export type ClientState={name:string;id:string;window:number;requests:number;expires:number};
type Client=ClientState&{peer:Peer};
export class RealtimeHub{
 private clients=new Map<Peer,Client>();
 private tail:Promise<unknown>=Promise.resolve();
 constructor(private repo:Repository,private token:string){}
 snapshot(peer:Peer):ClientState|null{const c=this.clients.get(peer);if(!c)return null;const {peer:_,...state}=c;return state;}
 restore(peer:Peer,state:ClientState){this.clients.set(peer,{...state,peer});}
 async nextWake(now=Date.now()):Promise<number|null>{
 const db=await this.repo.read(),room=db.service.room;
 const times=[...this.clients.values()].map(c=>c.expires);
 const add=(s:typeof room.session)=>{if(!s||s.paused||s.game.mode==='finished'||s.speed==='step')return;if(s.queue.length)times.push(s.queue[0].dueAt);else if(s.bots.length&&s.plannedRevision!==s.game.revision)times.push(now+1);};
 if(room.deadline!==null)times.push(room.deadline);add(room.session);
 for(const id of new Set([...this.clients.values()].map(c=>c.id))){const session=db.training[id]?.session;if(session&&!session.paused&&session.game.mode!=='finished'&&room.session&&room.session.game.mode!=='finished'&&room.seats.some(s=>!s.bot&&s.id===id))times.push(now+1);else add(session??null);}
 return times.length?Math.max(now+1,Math.min(...times)):null;
 }
 private serial<T>(fn:()=>Promise<T>):Promise<T>{const task=this.tail.then(fn);this.tail=task.catch(()=>undefined);return task;}
 connect(peer:Peer,initData:string,now=Date.now()){return this.serial(async()=>{
 const {id,name,photo}=await authenticateTelegram(initData,this.token,Math.floor(now/1000));
 if(this.clients.has(peer))throw Error('Already connected');
 await execute(this.repo,id,{kind:'presence',connected:true},now);
 await this.repo.transact(db=>({db:{...db,identities:{...db.identities,[id]:{name,...(photo?{photo}:{})}}},result:null}));
 this.clients.set(peer,{id,name,peer,window:now,requests:0,expires:now+3600000});
 await this.broadcast();
 });}
 receive(peer:Peer,message:string,now=Date.now()){return this.serial(async()=>{
 const c=this.clients.get(peer);if(!c)throw Error('Unauthorized');
 if(now>=c.expires){await this.remove(peer,now);peer.close(1008,'Expired');await this.broadcast();return;}
 if(now-c.window>=1000){c.window=now;c.requests=0;}
 if(++c.requests>12||message.length>32768){peer.send(JSON.stringify({type:'error',error:'Rate or size limit'}));return;}
 try{
 const raw=JSON.parse(message);
 if(raw?.kind==='notificationPreference'){
 const kind=raw.notification as NotificationKind;
 if(!Object.hasOwn(defaults,kind)||typeof raw.enabled!=='boolean')throw Error('Invalid preference');
 await this.repo.transact(db=>{if(!db.service.room.allowlist.includes(c.id))throw Error('Forbidden');return {db:{...db,notificationPreferences:{...db.notificationPreferences,[c.id]:{...defaults,...db.notificationPreferences?.[c.id],[kind]:raw.enabled}}},result:null};});
 await this.broadcast();return;
 }
 if(raw?.kind==='invite'){
 const db=await this.repo.read(),target=raw.target;
 if(c.id!==db.service.room.creator||typeof target!=='string'||target===c.id||!db.service.room.allowlist.includes(target))throw Error('Forbidden');
 await this.repo.transact(db=>{const last=db.invitationTimes?.[target];if(last!==undefined&&now-last<60000)throw Error('Invitation cooldown');return {db:{...db,invitationTimes:{...db.invitationTimes,[target]:now}},result:null};});
 for(const recipient of this.clients.values())if(recipient.id===target)try{recipient.peer.send(JSON.stringify({type:'invitation'}));}catch{}
 await this.notify([{id:target,kind:'invite',text:'Вас приглашают в игровую комнату.'}]);return;
 }
 if(typeof raw?.kind==='string'&&raw.kind.startsWith('training')){const result=await trainingCommand(this.repo,c.id,raw,now);peer.send(JSON.stringify({type:'training',training:result}));await this.broadcast();return;}
 if(raw?.kind==='chat'||raw?.kind==='reaction'){
 const {service}=await this.repo.read();
 const view=roomView(service.room,c.id),g=view.game;
 if(view.actor<0||!g||g.mode==='finished'||(g.mode==='two'&&!(g.active?.includes(view.actor)??g.sizes[view.actor]>0))||(g.mode==='penalty'&&g.phase===2&&g.sizes[view.actor]===0))throw Error('Chat unavailable');
 const value=typeof raw.text==='string'?raw.text.trim():'';
 if(!value||value.length>120||(raw.kind==='reaction'&&!['👍','😂','😡','👏','🤔'].includes(value)))throw Error('Invalid message');
 for(const recipient of this.clients.values())if(service.room.allowlist.includes(recipient.id))try{recipient.peer.send(JSON.stringify({type:'chat',actor:view.actor,text:value}));}catch{}
 return;
 }
 const command=parseCommand(raw);
 if(command.kind==='presence')throw Error('Presence is managed by transport');
 const before=(await this.repo.read()).service.room;
 const result=await execute(this.repo,c.id,command,now);
 await this.notify(notices(before,(await this.repo.read()).service.room));
 peer.send(JSON.stringify({type:'result',...result}));
 }catch{peer.send(JSON.stringify({type:'error',error:'Command rejected'}));}
 await this.broadcast();
 });}
 private async remove(peer:Peer,now:number){
 const c=this.clients.get(peer);if(!c)return;
 this.clients.delete(peer);
 if(![...this.clients.values()].some(x=>x.id===c.id)){
 const db=await this.repo.read();
 await this.repo.transact(db=>{const save=db.training[c.id];return {db:save?{...db,training:{...db.training,[c.id]:{...save,session:pause(save.session,true),savedAt:now}}}:db,result:null};});
 if(db.service.room.allowlist.includes(c.id))await execute(this.repo,c.id,{kind:'presence',connected:false},now);
 }
 }
 disconnect(peer:Peer,now=Date.now()){return this.serial(async()=>{await this.remove(peer,now);await this.broadcast();});}
 tick(now=Date.now()){return this.serial(async()=>{
 const previous=await this.repo.read();
 for(const c of [...this.clients.values()])if(now>=c.expires){await this.remove(c.peer,now);c.peer.close(1008,'Expired');}
 const before=previous.service.room;
 await this.repo.transact(db=>{
 const training={...db.training};
 for(const id of new Set([...this.clients.values()].map(c=>c.id))){
 const save=training[id];if(!save||!db.service.room.allowlist.includes(id)||save.session.paused||save.session.game.mode==='finished')continue;
 const shared=db.service.room;
 if(shared.session&&shared.session.game.mode!=='finished'&&shared.seats.some(s=>!s.bot&&s.id===id)){training[id]={...save,session:pause(save.session,true),savedAt:now};continue;}
 const session=tick(plan(save.session,now),now);if(session!==save.session)training[id]={...save,session,savedAt:now};
 }
 return {db:{...db,training,service:botTick(db.service,now)},result:null};
 });
 const after=await this.repo.read();
 await this.notify(notices(before,after.service.room));
 const visible=(db:typeof after)=>JSON.stringify({room:db.service.room.session?.game,paused:db.service.room.session?.paused,deadline:db.service.room.deadline,online:db.service.room.online,training:Object.fromEntries(Object.entries(db.training).map(([id,t])=>[id,{game:t.session.game,paused:t.session.paused}]))});
 if(visible(previous)!==visible(after))await this.broadcast();
 });}
 private async notify(items:Notice[]){if(!items.length)return;const db=await this.repo.read();await Promise.all(items.filter(n=>db.service.room.allowlist.includes(n.id)&&(db.notificationPreferences?.[n.id]?.[n.kind]??defaults[n.kind])).map(n=>sendNotice(this.token,n).catch(()=>undefined)));}
 private async broadcast(){
 const {service,identities={},training,notificationPreferences,botLedger=emptyLedger()}=await this.repo.read();
 for(const c of [...this.clients.values()]){
 if(!service.room.allowlist.includes(c.id)){this.clients.delete(c.peer);c.peer.close(1008,'Forbidden');continue;}
 try{c.peer.send(JSON.stringify({type:'state',notificationPreferences:notificationPreferences?.[c.id]??defaults,admin:c.id===service.room.creator?{allowlist:service.room.allowlist,games:service.ledger.games.filter(g=>!g.annulled).slice(-100).reverse()}:null,training:training[c.id]?trainingView(training[c.id]):null,room:roomView(service.room,c.id),names:Object.fromEntries(Object.entries(identities).map(([id,v])=>[id,v.name])),photos:Object.fromEntries(Object.entries(identities).filter(([,v])=>v.photo).map(([id,v])=>[id,v.photo])),botRatings:{3:ranking(botLedger,3),4:ranking(botLedger,4)},botProfile:profile(botLedger,c.id),botProfiles:{3:profile(botLedger,c.id,3),4:profile(botLedger,c.id,4)},ratings:{3:ranking(service.ledger,3),4:ranking(service.ledger,4)},profile:profile(service.ledger,c.id),profiles:{3:profile(service.ledger,c.id,3),4:profile(service.ledger,c.id,4)}}));}catch{try{c.peer.close(1011,'Transport error');}catch{}}
 }
 }
}
