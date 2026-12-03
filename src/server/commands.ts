import type {Command} from './api';
function obj(x:unknown):Record<string,unknown>{if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid object');return x as Record<string,unknown>;}
function str(x:unknown):string{if(typeof x!=='string'||!x.length||x.length>128)throw Error('Invalid string');return x;}
function bool(x:unknown):boolean{if(typeof x!=='boolean')throw Error('Invalid boolean');return x;}
function int(x:unknown,max=Number.MAX_SAFE_INTEGER):number{if(typeof x!=='number'||!Number.isSafeInteger(x)||x<0||x>max)throw Error('Invalid integer');return x;}
export function parseCommand(raw:unknown):Command{
 const c=obj(raw);
 switch(c.kind){
 case 'view':case 'resume':case 'terminate':return {kind:c.kind};
 case 'presence':return {kind:c.kind,connected:bool(c.connected)};
 case 'access':return {kind:c.kind,target:str(c.target),enabled:bool(c.enabled)};
 case 'annul':return {kind:c.kind,gameId:str(c.gameId)};
 case 'reset':if(c.format!==3&&c.format!==4)throw Error('Invalid format');return {kind:c.kind,format:c.format};
 case 'start':if(c.timer!==null&&c.timer!==30&&c.timer!==60&&c.timer!==120)throw Error('Invalid timer');return {kind:c.kind,timer:c.timer};
 case 'roster':if(!Array.isArray(c.seats)||c.seats.length>4)throw Error('Invalid seats');return {kind:c.kind,seats:c.seats.map(v=>{const s=obj(v);return {id:str(s.id),bot:bool(s.bot)};})};
 case 'move':{
 const revision=int(c.revision),a=obj(c.action);
 switch(a.kind){
 case 'challenge':case 'confirm':return {kind:'move',revision,action:{kind:a.kind}};
 case 'penalty':return {kind:'move',revision,action:{kind:'penalty',index:a.index===null?null:int(a.index,35)}};
 case 'one':{const b=obj(a.action);if(b.kind==='draw'||b.kind==='takeOwn')return {kind:'move',revision,action:{kind:'one',action:{kind:b.kind}}};if(b.kind==='place')return {kind:'move',revision,action:{kind:'one',action:{kind:'place',target:int(b.target,3)}}};break;}
 case 'two':{const b=obj(a.action);if(b.kind==='take')return {kind:'move',revision,action:{kind:'two',action:{kind:'take'}}};if(b.kind==='play')return {kind:'move',revision,action:{kind:'two',action:{kind:'play',index:int(b.index,35)}}};break;}
 }
 throw Error('Invalid action');
 }
 default:throw Error('Unknown command');
 }
}
