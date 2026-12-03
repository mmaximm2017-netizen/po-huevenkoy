import {RealtimeHub,type Peer,type ClientState} from './realtime';
import {DurableStorage,type DurableKV} from './durable-storage';
import {Repository} from './storage';
import {createService} from './service';
interface Env{BOT_TOKEN:string;CREATOR_ID:string;ALLOWED_IDS?:string;ROOM:{idFromName(name:string):unknown;get(id:unknown):{fetch(request:Request):Promise<Response>}}}
interface Socket extends WebSocket{serializeAttachment(value:unknown):void;deserializeAttachment():unknown}
interface State{storage:DurableKV&{setAlarm(time:number):Promise<void>;deleteAlarm():Promise<void>};acceptWebSocket(socket:Socket):void;getWebSockets():Socket[]}
type Attachment={client:ClientState|null;authDeadline:number};
declare const WebSocketPair:new()=>{0:Socket;1:Socket};
export class GameRoom{
 private hub:RealtimeHub;
 private peers=new Map<Socket,Peer>();
 private tail:Promise<unknown>=Promise.resolve();
 constructor(private state:State,env:Env){
 const repo=new Repository(new DurableStorage(state.storage),()=>({version:1,service:createService(env.CREATOR_ID,(env.ALLOWED_IDS??'').split(',').map(s=>s.trim()).filter(Boolean)),training:{}}));
 this.hub=new RealtimeHub(repo,env.BOT_TOKEN);
 for(const socket of state.getWebSockets()){
 const a=socket.deserializeAttachment() as Attachment|null;
 const peer=this.peer(socket);if(a?.client)this.hub.restore(peer,a.client);
 }
 }
 private peer(socket:Socket):Peer{
 let peer=this.peers.get(socket);if(!peer){peer={send:m=>socket.send(m),close:(c,r)=>{socket.serializeAttachment(null);socket.close(c,r);}};this.peers.set(socket,peer);}return peer;
 }
 private serial<T>(fn:()=>Promise<T>):Promise<T>{const task=this.tail.then(fn);this.tail=task.catch(()=>undefined);return task;}
 private async schedule(){
 const now=Date.now(),times:number[]=[];
 const next=await this.hub.nextWake(now);if(next!==null)times.push(next);
 for(const socket of this.state.getWebSockets()){
 const a=socket.deserializeAttachment() as Attachment|null;
 if(a&&!a.client)times.push(a.authDeadline);
 }
 if(times.length)await this.state.storage.setAlarm(Math.max(now+1,Math.min(...times)));else await this.state.storage.deleteAlarm();
 }
 async fetch(request:Request):Promise<Response>{
 if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('WebSocket required',{status:426});
 return this.serial(async()=>{
 const pair=new WebSocketPair(),socket=pair[1];this.state.acceptWebSocket(socket);
 socket.serializeAttachment({client:null,authDeadline:Date.now()+10000} satisfies Attachment);
 await this.schedule();
 return new Response(null,{status:101,webSocket:pair[0]} as ResponseInit);
 });
 }
 webSocketMessage(socket:Socket,message:string|ArrayBuffer){return this.serial(async()=>{
 const peer=this.peer(socket),a=socket.deserializeAttachment() as Attachment|null;
 try{
 if(typeof message!=='string'||message.length>32768){await this.hub.disconnect(peer);peer.close(1009,'Invalid message');return;}
 if(!a?.client){
 if(!a||Date.now()>=a.authDeadline)throw Error('Authentication expired');
 const msg=JSON.parse(message);if(msg.kind!=='auth'||typeof msg.initData!=='string')throw Error('Unauthorized');
 await this.hub.connect(peer,msg.initData);
 }else await this.hub.receive(peer,message);
 socket.serializeAttachment({client:this.hub.snapshot(peer),authDeadline:a?.authDeadline??0} satisfies Attachment);
 }catch{await this.hub.disconnect(peer);peer.close(1008,'Request rejected');}
 finally{await this.schedule();}
 });}
 webSocketClose(socket:Socket){return this.serial(async()=>{socket.serializeAttachment(null);await this.hub.disconnect(this.peer(socket));this.peers.delete(socket);await this.schedule();});}
 webSocketError(socket:Socket){return this.webSocketClose(socket);}
 alarm(){return this.serial(async()=>{
 const now=Date.now();
 for(const socket of this.state.getWebSockets()){
 const a=socket.deserializeAttachment() as Attachment|null;
 if(a&&!a.client&&now>=a.authDeadline)this.peer(socket).close(1008,'Authentication required');
 }
 try{await this.hub.tick(now);}finally{await this.schedule();}
 });}
}
export default {fetch(request:Request,env:Env){
 if(new URL(request.url).pathname!=='/ws')return new Response('Not found',{status:404});
 return env.ROOM.get(env.ROOM.idFromName('shared-room')).fetch(request);
}};
