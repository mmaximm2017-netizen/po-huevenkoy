import {newGame,type Game,type GameAction} from '../engine/game';
import {createSession,dispatch,pause,plan,tick,type Session} from '../engine/bot-session';
export type Seat={id:string;bot:boolean};
export type Room={creator:string;allowlist:string[];seats:Seat[];online:string[];session:Session|null;timer:30|60|120|null;deadline:number|null;votes:string[];previousLoser:number|null};
export function createRoom(creator:string,allowlist:string[]):Room{
 return {creator,allowlist:[...new Set([creator,...allowlist])],seats:[],online:[],session:null,timer:null,deadline:null,votes:[],previousLoser:null};
}
function allowed(r:Room,id:string){if(!r.allowlist.includes(id))throw Error('Forbidden');}
function admin(r:Room,id:string){allowed(r,id);if(id!==r.creator)throw Error('Creator only');}
function deadlineFor(g:Game,timer:Room['timer'],now:number):number|null{
 if(timer===null||g.mode==='finished'||(g.mode==='two'&&g.state.pendingDefeat!==null)||(g.mode==='one'&&g.state.finalRecipient!==null))return null;
 return now+timer*1000;
}
function active(r:Room){return r.session!==null&&r.session.game.mode!=='finished';}
export function roster(r:Room,id:string,seats:Seat[],random=Math.random):Room{
 admin(r,id);if(active(r))throw Error('Game active');
 if(seats.length>4||new Set(seats.map(s=>s.id)).size!==seats.length||seats.some(s=>!s.id||(!s.bot&&!r.allowlist.includes(s.id))))throw Error('Invalid roster');
 const same=seats.length===r.seats.length&&seats.every(s=>r.seats.some(t=>t.id===s.id&&t.bot===s.bot));
 if(same)return r;
 const shuffled=structuredClone(seats);
 for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];}
 return {...r,seats:shuffled,session:null,previousLoser:null,votes:[],deadline:null};
}
export function presence(r:Room,id:string,connected:boolean):Room{
 allowed(r,id);
 const online=connected?[...new Set([...r.online,id])]:r.online.filter(x=>x!==id);
 const disconnect=!connected&&active(r)&&r.seats.some(s=>!s.bot&&s.id===id);
 return {...r,online,session:disconnect?pause(r.session!,true):r.session,deadline:disconnect?null:r.deadline};
}
export function start(r:Room,id:string,timer:Room['timer'],now:number,random=Math.random):Room{
 admin(r,id);if(active(r))throw Error('Game active');
 const count=r.seats.length;
 if((count!==3&&count!==4)||r.seats.every(s=>s.bot)||r.seats.some(s=>!s.bot&&!r.online.includes(s.id)))throw Error('Roster not ready');
 if(timer!==null&&![30,60,120].includes(timer))throw Error('Invalid timer');
 const loser=r.session?.game.mode==='finished'?(r.session.game.loser<0?null:r.session.game.loser):r.previousLoser;
 const starter=loser===null?Math.floor(random()*count):(loser+1)%count;
 const session=createSession(newGame(count,starter,random),r.seats.flatMap((s,i)=>s.bot?[i]:[]),false,now);
 return {...r,session,timer,deadline:timer===null?null:now+timer*1000,votes:[],previousLoser:loser};
}
export function move(r:Room,id:string,action:GameAction,revision:number,now:number):Room{
 allowed(r,id);
 const actor=r.seats.findIndex(s=>!s.bot&&s.id===id);
 if(actor<0||!r.online.includes(id)||!r.session||!active(r))throw Error('Action unavailable');
 if(r.deadline!==null&&now>=r.deadline)throw Error('Timer expired');
 const session=dispatch(r.session,actor,action,revision,now);
 return {...r,session,deadline:deadlineFor(session.game,r.timer,now)};
}
export function expire(r:Room,now:number):Room{
 if(!active(r)||r.deadline===null||now<r.deadline)return r;
 return {...r,session:pause(r.session!,true),deadline:null};
}
export function resume(r:Room,id:string,now:number):Room{
 admin(r,id);if(!active(r)||!r.session!.paused||r.seats.some(s=>!s.bot&&!r.online.includes(s.id)))throw Error('Cannot resume');
 return {...r,session:{...pause(r.session!,false),lastActionAt:now},deadline:deadlineFor(r.session!.game,r.timer,now),votes:[]};
}
export function terminate(r:Room,id:string):Room{
 allowed(r,id);if(!active(r))throw Error('No active game');
 if(id!==r.creator&&!r.seats.some(s=>!s.bot&&s.id===id))throw Error('Forbidden');
 const votes=[...new Set([...r.votes,id])];
 const required=r.seats.filter(s=>!s.bot&&r.online.includes(s.id));
 if(id===r.creator||required.every(s=>votes.includes(s.id)))return {...r,session:null,deadline:null,votes:[],previousLoser:null};
 return {...r,votes};
}

export function advanceBots(r:Room,now:number,random=Math.random):Room{
 const current=expire(r,now);
 if(!active(current)||current.session!.paused)return current;
 const planned=plan(current.session!,now,random);
 const session=tick(planned,now);
 if(session===current.session)return current;
 const changed=session.game.revision!==current.session!.game.revision;
 return {...current,session,deadline:changed?deadlineFor(session.game,current.timer,now):current.deadline};
}
