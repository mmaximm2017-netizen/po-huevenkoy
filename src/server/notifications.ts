import type {Room} from './room';
export type NotificationKind='invite'|'start'|'turn'|'result';
export type Preferences=Record<NotificationKind,boolean>;
export const defaults:Preferences={invite:true,start:true,turn:true,result:true};
export type Notice={id:string;kind:NotificationKind;text:string};
export function notices(before:Room,after:Room):Notice[]{
 const out:Notice[]=[];
 const emit=(kind:NotificationKind,text:string,ids:string[])=>ids.filter(id=>after.allowlist.includes(id)).forEach(id=>out.push({id,kind,text}));
 const humans=after.seats.filter(s=>!s.bot).map(s=>s.id);
 const old=before.session?.game,g=after.session?.game;
 if(!g)return out;
 if((!old||old.mode==='finished')&&g.mode!=='finished')emit('start','Партия началась.',humans);
 if(g.mode==='finished'&&old?.mode!=='finished')emit('result',g.loser<0?'Партия завершена вничью.':'Партия завершена. Штраф: '+g.points[g.loser]+' очков.',humans);
 if(g.mode==='one'||g.mode==='two'){
 const previous=old?.mode==='one'||old?.mode==='two'?old.state.turn:null;
 const seat=after.seats[g.state.turn];
 if(seat&&!seat.bot&&previous!==g.state.turn&&!after.session?.paused)emit('turn','Ваш ход.',[seat.id]);
 }
 return out;
}
export async function sendNotice(token:string,n:Notice,fetcher:typeof fetch=fetch){
 const response=await fetcher('https://api.telegram.org/bot'+token+'/sendMessage',{method:'POST',signal:AbortSignal.timeout(5000),headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:n.id,text:n.text})});
 if(!response.ok)throw Error('Telegram notification failed');
}
