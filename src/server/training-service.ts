import {startTraining,resumeTraining,rematchTraining,type TrainingSave} from '../engine/training';
import {dispatch,pause,plan,tick,setSpeed,undo} from '../engine/bot-session';
import {parseCommand} from './commands';
import {createRoom} from './room';
import {roomView} from './view';
import type {Repository} from './storage';
export function trainingView(save:TrainingSave){
 const s=save.session,id=save.owner;
 const room={...createRoom(id,[]),seats:Array.from({length:s.game.count},(_,i)=>({id:i?'bot-'+i:id,bot:i!==0})),online:[id],session:s};
 return {room:roomView(room,id),rated:!!save.rated,debug:s.debug,speed:s.speed,canUndo:s.debug&&s.history.length>0,details:s.debug?{game:debugGame(s.game),log:s.log}:null};
}
export async function trainingCommand(repo:Repository,id:string,raw:unknown,now:number){
 if(!raw||typeof raw!=='object')throw Error('Invalid command');
 const c=raw as Record<string,unknown>;
 return repo.transact(db=>{
 if(!db.service.room.allowlist.includes(id))throw Error('Forbidden');
 const sharedActive=db.service.room.session&&db.service.room.session.game.mode!=='finished'&&db.service.room.seats.some(s=>!s.bot&&s.id===id);
 if(sharedActive&&c.kind!=='trainingPause'&&c.kind!=='trainingEnd')throw Error('Shared game active');
 let save:TrainingSave|undefined=db.training[id];
 if(c.kind==='trainingStart'){
 if((c.count!==3&&c.count!==4)||typeof c.debug!=='boolean'||typeof c.replace!=='boolean')throw Error('Invalid settings');
 if(db.service.room.session&&db.service.room.session.game.mode!=='finished'&&db.service.room.seats.some(s=>!s.bot&&s.id===id))throw Error('Shared game active');
 if(c.rated!==undefined&&typeof c.rated!=='boolean'||c.rated&&c.debug)throw Error('Invalid rated settings');
 save=startTraining(id,c.count,c.debug,now,save??null,c.replace);
 if(c.rated){db.botSequence=(db.botSequence??0)+1;save={...save,rated:true,ratingId:'bot-game-'+db.botSequence};}
 }else{
 if(!save)throw Error('No training');
 let s=save.session;
 switch(c.kind){
 case 'trainingResume':s=resumeTraining(id,save,now);break;
 case 'trainingPause':s=pause(s,true);break;
 case 'trainingEnd':{const training={...db.training};delete training[id];return {db:{...db,training},result:null};}
 case 'trainingRematch':save=rematchTraining(id,save,now);if(save.rated){db.botSequence=(db.botSequence??0)+1;save.ratingId='bot-game-'+db.botSequence;}s=save.session;break;
 case 'trainingMove':{const action=parseCommand({kind:'move',action:c.action,revision:c.revision});if(action.kind!=='move')throw Error('Invalid action');s=dispatch(s,0,action.action,action.revision,now);break;}
 case 'trainingSpeed':if(c.speed!=='normal'&&c.speed!=='double'&&c.speed!=='instant'&&c.speed!=='step')throw Error('Invalid speed');s=setSpeed(s,c.speed);break;
 case 'trainingUndo':s=undo(s);break;
 case 'trainingStep':if(!s.debug||s.speed!=='step')throw Error('Step unavailable');s=tick(plan(s,now),now,true);break;
 default:throw Error('Unknown training command');
 }
 save={...save,session:s,savedAt:now};
 }
 return {db:{...db,training:{...db.training,[id]:save}},result:trainingView(save)};
 });
}

function debugGame(game:TrainingSave['session']['game']){
 const copy=structuredClone(game);
 if(copy.mode==='one')copy.state.deck=[];
 if(copy.mode==='two'){copy.state.discarded=[];copy.previous=null;}
 if(copy.mode==='penalty'){if(copy.state.phase===1)copy.state.state.deck=[];else copy.state.state.discarded=[];}
 return copy;
}
