import {applyGame,type Game,type GameAction} from './game';
import {createBot,updateBot,scheduleBot,type BotRuntime,type ScheduledDecision} from './bot-runtime';
export type Speed='normal'|'double'|'instant'|'step';
type Snapshot={accusationUntil?:number;publicGift?:{actor:number;offender:number;card:import('./cards').Card;revision:number};game:Game;bots:BotRuntime[];lastActionAt:number;log:LogEntry[]};
type LogEntry={actor:number;action:GameAction;reason:string;revision:number};
export type Session=Snapshot&{debug:boolean;speed:Speed;paused:boolean;history:Snapshot[];queue:ScheduledDecision[];plannedRevision?:number};
export function createSession(game:Game,actors:number[],debug:boolean,now:number):Session{
 if(actors.length>=game.count||new Set(actors).size!==actors.length||actors.some(a=>!Number.isInteger(a)||a<0||a>=game.count))throw Error('Invalid bots');
 return {game,bots:actors.map(a=>updateBot(createBot(a,game.count),game)),lastActionAt:now,log:[],debug,speed:'normal',paused:false,history:[],queue:[]};
}
export function plan(s:Session,now:number,random=Math.random):Session{
 if(s.paused||s.game.mode==='finished'||s.queue.length||s.plannedRevision===s.game.revision)return s;
 const queue=s.bots.flatMap(b=>{const d=scheduleBot(b,now,s.lastActionAt,s.speed,random);return d?[{...d,dueAt:Math.max(d.dueAt,s.speed==='normal'?(s.accusationUntil??0):0)}]:[];}).sort((a,b)=>a.dueAt-b.dueAt||a.actor-b.actor);
 return {...s,queue,plannedRevision:s.game.revision};
}
export function dispatch(s:Session,actor:number,action:GameAction,revision:number,now:number,reason='Ход игрока'):Session{
 if(s.paused)throw Error('Paused');
 if(s.speed==='normal'&&now<(s.accusationUntil??0))throw Error('Accusation presentation in progress');
 const game=applyGame(s.game,actor,action,revision);
 const publicGift=action.kind==='penalty'&&action.index!==null&&s.game.mode==='penalty'?{actor,offender:s.game.state.penalty.offender,card:(s.game.state.phase===1?s.game.state.state.stacks:s.game.state.state.hands)[actor][action.index],revision:game.revision}:undefined;
 const accusationUntil=action.kind==='challenge'&&s.speed==='normal'?now+3000:undefined;
 const snapshot:Snapshot={accusationUntil:s.accusationUntil,publicGift:s.publicGift,game:s.game,bots:s.bots,lastActionAt:s.lastActionAt,log:s.log};
 return {...s,accusationUntil,publicGift,game,bots:s.bots.map(b=>updateBot(b,game)),lastActionAt:now,queue:[],
 history:s.debug?[...s.history,structuredClone(snapshot)]:[],
 log:s.debug?[...s.log,{actor,action,reason,revision:game.revision}]:[]};
}
export function tick(s:Session,now:number,manual=false):Session{
 if(s.paused||(s.speed==='step'&&!manual))return s;
 const d=s.queue[0];
 if(!d||(!manual&&d.dueAt>now))return s;
 if(d.revision!==s.game.revision)return {...s,queue:[]};
 return dispatch(s,d.actor,d.action,d.revision,now,d.reason);
}
export function pause(s:Session,paused:boolean):Session{return {...s,paused,queue:[],plannedRevision:undefined};}
export function setSpeed(s:Session,speed:Speed):Session{
 if(!s.debug)throw Error('Debug only');
 return {...s,speed,queue:[],plannedRevision:undefined};
}
export function undo(s:Session):Session{
 if(!s.debug||!s.history.length)throw Error('Undo unavailable');
 const previous=structuredClone(s.history.at(-1)!);
 return {...s,...previous,game:{...previous.game,revision:s.game.revision+1},bots:previous.bots.map(b=>({...b,observed:b.observed?{...b.observed,revision:s.game.revision+1}:null})),history:s.history.slice(0,-1),queue:[]};
}
