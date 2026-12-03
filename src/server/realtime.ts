import {trainingCommand,trainingView} from './training-service';
import {pause,plan,tick} from '../engine/bot-session';
import {ranking,profile} from './rating';
import {authenticateTelegram} from './telegram-auth';
import {execute} from './api';
import {parseCommand} from './commands';
import {roomView} from './view';
import {botTick} from './service';
import type {Repository} from './storage';
export interface Peer{send(message:string):void;close(code:number,reason:string):void;}
type Client={name:string;id:string;peer:Peer;window:number;requests:number;expires:number};
export class RealtimeHub{
 private clients=new Map<Peer,Client>();
 private tail:Promise<unknown>=Promise.resolve();
 constructor(private repo:Repository,private token:string){}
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
 if(typeof raw?.kind==='string'&&raw.kind.startsWith('training')){const result=await trainingCommand(this.repo,c.id,raw,now);peer.send(JSON.stringify({type:'training',training:result}));await this.broadcast();return;}
 if(raw?.kind==='chat'||raw?.kind==='reaction'){
 const {service}=await this.repo.read();
 const view=roomView(service.room,c.id),g=view.game;
 if(view.actor<0||!g||g.mode==='finished'||(g.mode==='two'&&g.sizes[view.actor]===0)||(g.mode==='penalty'&&g.phase===2&&g.sizes[view.actor]===0))throw Error('Chat unavailable');
 const value=typeof raw.text==='string'?raw.text.trim():'';
 if(!value||value.length>120||(raw.kind==='reaction'&&!['👍','😂','😡','👏','🤔'].includes(value)))throw Error('Invalid message');
 for(const recipient of this.clients.values())if(service.room.allowlist.includes(recipient.id))try{recipient.peer.send(JSON.stringify({type:'chat',actor:view.actor,text:value}));}catch{}
 return;
 }
 const command=parseCommand(raw);
 if(command.kind==='presence')throw Error('Presence is managed by transport');
 const result=await execute(this.repo,c.id,command,now);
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
 for(const c of [...this.clients.values()])if(now>=c.expires){await this.remove(c.peer,now);c.peer.close(1008,'Expired');}
 await this.repo.transact(db=>{
 const training={...db.training};
 for(const id of new Set([...this.clients.values()].map(c=>c.id))){
 const save=training[id];if(!save||!db.service.room.allowlist.includes(id)||save.session.paused||save.session.game.mode==='finished')continue;
 const session=tick(plan(save.session,now),now);training[id]={...save,session,savedAt:now};
 }
 return {db:{...db,training,service:botTick(db.service,now)},result:null};
 });
 await this.broadcast();
 });}
 private async broadcast(){
 const {service,identities={},training}=await this.repo.read();
 for(const c of [...this.clients.values()]){
 if(!service.room.allowlist.includes(c.id)){this.clients.delete(c.peer);c.peer.close(1008,'Forbidden');continue;}
 try{c.peer.send(JSON.stringify({type:'state',admin:c.id===service.room.creator?{allowlist:service.room.allowlist,games:service.ledger.games.filter(g=>!g.annulled).slice(-100).reverse()}:null,training:training[c.id]?trainingView(training[c.id]):null,room:roomView(service.room,c.id),names:Object.fromEntries(Object.entries(identities).map(([id,v])=>[id,v.name])),photos:Object.fromEntries(Object.entries(identities).filter(([,v])=>v.photo).map(([id,v])=>[id,v.photo])),ratings:{3:ranking(service.ledger,3),4:ranking(service.ledger,4)},profile:profile(service.ledger,c.id),profiles:{3:profile(service.ledger,c.id,3),4:profile(service.ledger,c.id,4)}}));}catch{try{c.peer.close(1011,'Transport error');}catch{}}
 }
 }
}
