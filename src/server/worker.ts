import {RealtimeHub,type Peer} from './realtime';
import {DurableStorage,type DurableKV} from './durable-storage';
import {Repository} from './storage';
import {createService} from './service';
interface Env{BOT_TOKEN:string;CREATOR_ID:string;ALLOWED_IDS?:string;ROOM:{idFromName(name:string):unknown;get(id:unknown):{fetch(request:Request):Promise<Response>}}}
interface State{storage:DurableKV}
interface Socket extends WebSocket{accept():void}
declare const WebSocketPair:new()=>{0:Socket;1:Socket};
export class GameRoom{
 private hub:RealtimeHub;
 private timer:ReturnType<typeof setTimeout>|null=null;
 private sockets=new Set<Socket>();
 constructor(state:State,env:Env){
 const repo=new Repository(new DurableStorage(state.storage),()=>({version:1,service:createService(env.CREATOR_ID,(env.ALLOWED_IDS??'').split(',').map(s=>s.trim()).filter(Boolean)),training:{}}));
 this.hub=new RealtimeHub(repo,env.BOT_TOKEN);
 }
 private schedule(){
 if(this.timer!==null||!this.sockets.size)return;
 this.timer=setTimeout(async()=>{this.timer=null;try{await this.hub.tick();}catch{}finally{this.schedule();}},1000);
 }
 async fetch(request:Request):Promise<Response>{
 if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('WebSocket required',{status:426});
 const pair=new WebSocketPair(),socket=pair[1];socket.accept();
 const peer:Peer={send:m=>socket.send(m),close:(c,r)=>socket.close(c,r)};
 let authenticated=false,closed=false;
 const timeout=setTimeout(()=>{if(!authenticated)socket.close(1008,'Authentication required');},10000);
 let tail=Promise.resolve();
 socket.addEventListener('message',event=>{
 tail=tail.then(async()=>{
 if(closed)return;
 if(typeof event.data!=='string'||event.data.length>32768){socket.close(1009,'Invalid message');return;}
 if(!authenticated){
 try{const msg=JSON.parse(event.data);if(msg.kind!=='auth'||typeof msg.initData!=='string')throw Error('Unauthorized');await this.hub.connect(peer,msg.initData);authenticated=true;clearTimeout(timeout);this.sockets.add(socket);this.schedule();}catch{socket.close(1008,'Unauthorized');}
 }else await this.hub.receive(peer,event.data);
 }).catch(()=>{socket.close(1011,'Server error');});
 });
 const cleanup=()=>{closed=true;clearTimeout(timeout);this.sockets.delete(socket);void tail.then(()=>{this.sockets.delete(socket);return this.hub.disconnect(peer);}).catch(()=>undefined);};
 socket.addEventListener('close',cleanup);socket.addEventListener('error',cleanup);
 return new Response(null,{status:101,webSocket:pair[0]} as ResponseInit);
 }
}
export default {fetch(request:Request,env:Env){
 if(new URL(request.url).pathname!=='/ws')return new Response('Not found',{status:404});
 return env.ROOM.get(env.ROOM.idFromName('shared-room')).fetch(request);
}};
