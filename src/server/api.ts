import {parseCommand} from './commands';
import {authenticateTelegram} from './telegram-auth';
import {Repository} from './storage';
import {roomView} from './view';
import {presence,roster,resume,terminate} from './room';
import {startGame,playerAction,annulResult,resetFormat,setAccess} from './service';
import {ranking,profile} from './rating';
import type {GameAction} from '../engine/game';
import type {Seat,Room} from './room';
export type Command=
 |{kind:'view'}
 |{kind:'presence';connected:boolean}
 |{kind:'roster';seats:Seat[]}
 |{kind:'start';timer:Room['timer']}
 |{kind:'move';action:GameAction;revision:number}
 |{kind:'resume'}|{kind:'terminate'}
 |{kind:'annul';gameId:string}
 |{kind:'reset';format:3|4}
 |{kind:'access';target:string;enabled:boolean};
export async function execute(repo:Repository,id:string,c:Command,now:number){
 return repo.transact(db=>{
 let s=db.service;
 if(!s.room.allowlist.includes(id))throw Error('Forbidden');
 switch(c.kind){
 case 'view':break;
 case 'presence':s={...s,room:presence(s.room,id,c.connected)};break;
 case 'roster':s={...s,room:roster(s.room,id,c.seats)};break;
 case 'start':s=startGame(s,id,c.timer,now);break;
 case 'move':s=playerAction(s,id,c.action,c.revision,now);break;
 case 'resume':s={...s,room:resume(s.room,id,now)};break;
 case 'terminate':s={...s,room:terminate(s.room,id)};break;
 case 'annul':s=annulResult(s,id,c.gameId);break;
 case 'reset':s=resetFormat(s,id,c.format);break;
 case 'access':s=setAccess(s,id,c.target,c.enabled);break;
 default:throw Error('Unknown command');
 }
 return {db:{...db,service:s},result:{room:roomView(s.room,id),ratings:{3:ranking(s.ledger,3),4:ranking(s.ledger,4)},profile:profile(s.ledger,id)}};
 });
}
export async function handleRequest(request:Request,repo:Repository,token:string):Promise<Response>{
 const headers={'Content-Type':'application/json','Cache-Control':'no-store'};
 const reply=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers});
 if(request.method!=='POST')return reply({error:'Method not allowed'},405);
 let id:string;
 try{id=(await authenticateTelegram(request.headers.get('X-Telegram-Init-Data')??'',token)).id;}catch{return reply({error:'Unauthorized'},401);}
 try{
 const raw=await request.text();
 if(raw.length>32768)return reply({error:'Request too large'},413);
 const c=parseCommand(JSON.parse(raw));
 if(!c||typeof c.kind!=='string')return reply({error:'Invalid command'},400);
 return reply(await execute(repo,id,c,Date.now()));
 }catch{return reply({error:'Command rejected'},400);}
}
