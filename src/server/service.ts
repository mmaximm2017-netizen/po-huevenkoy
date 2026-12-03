import {createRoom,start,move,advanceBots,type Room} from './room';
import {emptyLedger,recordGame,annul,resetRating,type Ledger,type Format} from './rating';
import type {GameAction} from '../engine/game';
export type Service={room:Room;ledger:Ledger;sequence:number;gameId:string|null};
export function createService(creator:string,allowlist:string[]):Service{return {room:createRoom(creator,allowlist),ledger:emptyLedger(),sequence:0,gameId:null};}
function admin(s:Service,id:string){if(id!==s.room.creator)throw Error('Forbidden');}
export function startGame(s:Service,id:string,timer:Room['timer'],now:number,random=Math.random):Service{
 const room=start(s.room,id,timer,now,random);
 return {...s,room,sequence:s.sequence+1,gameId:String(s.sequence+1)};
}
function settle(s:Service,room:Room,now:number):Service{
 const g=room.session?.game;
 if(g?.mode!=='finished'||!s.gameId||s.room.session?.game.mode==='finished')return {...s,room};
 const ledger=recordGame(s.ledger,{id:s.gameId,date:now,players:room.seats.map(p=>p.id),loser:g.loser<0?'':room.seats[g.loser].id,remaining:g.remaining,training:room.seats.some(p=>p.bot)});
 return {...s,room,ledger};
}
export function playerAction(s:Service,id:string,action:GameAction,revision:number,now:number):Service{return settle(s,move(s.room,id,action,revision,now),now);}
export function botTick(s:Service,now:number,random=Math.random):Service{return settle(s,advanceBots(s.room,now,random),now);}
export function annulResult(s:Service,id:string,gameId:string):Service{admin(s,id);return {...s,ledger:annul(s.ledger,gameId)};}
export function resetFormat(s:Service,id:string,format:Format):Service{admin(s,id);if(format!==3&&format!==4)throw Error('Invalid format');return {...s,ledger:resetRating(s.ledger,format)};}
export function setAccess(s:Service,id:string,target:string,enabled:boolean):Service{
 admin(s,id);if(!target||target===s.room.creator)throw Error('Invalid target');
 const r=s.room;
 if(!enabled&&r.session&&r.session.game.mode!=='finished'&&r.seats.some(p=>!p.bot&&p.id===target))throw Error('Terminate active game first');
 return {...s,room:{...r,allowlist:enabled?[...new Set([...r.allowlist,target])]:r.allowlist.filter(x=>x!==target),online:enabled?r.online:r.online.filter(x=>x!==target),seats:!enabled&&r.seats.some(p=>!p.bot&&p.id===target)?r.seats.filter(p=>p.bot||p.id!==target):r.seats,previousLoser:!enabled&&r.seats.some(p=>!p.bot&&p.id===target)?null:r.previousLoser,session:!enabled&&r.seats.some(p=>!p.bot&&p.id===target)?null:r.session}};
}
