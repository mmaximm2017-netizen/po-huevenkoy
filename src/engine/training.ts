import {newGame} from './game';
import {createSession,pause,type Session} from './bot-session';
export type TrainingSave={version:1;owner:string;session:Session;savedAt:number;rated?:boolean;ratingId?:string};
export function startTraining(owner:string,count:3|4,debug:boolean,now:number,existing:TrainingSave|null,replace=false,random=Math.random):TrainingSave{
 if(!owner)throw Error('Owner required');
 if(existing&&existing.owner!==owner)throw Error('Forbidden');
 if(existing&&existing.session.game.mode!=='finished'&&!replace)throw Error('Confirm replacement');
 const game=newGame(count,Math.floor(random()*count),random);
 return {version:1,owner,session:createSession(game,Array.from({length:count-1},(_,i)=>i+1),debug,now),savedAt:now};
}
export function saveTraining(owner:string,save:TrainingSave,session:Session,now:number):TrainingSave{
 if(save.owner!==owner)throw Error('Forbidden');
 if(session.bots.length!==session.game.count-1)throw Error('Not solo training');
 return structuredClone({...save,session:pause(session,true),savedAt:now});
}
export function resumeTraining(owner:string,save:TrainingSave,now:number):Session{
 if(save.owner!==owner||save.version!==1)throw Error('Forbidden');
 if(save.session.game.mode==='finished')throw Error('Finished');
 return {...pause(structuredClone(save.session),false),lastActionAt:now};
}
export function rematchTraining(owner:string,save:TrainingSave,now:number,random=Math.random):TrainingSave{
 if(save.owner!==owner)throw Error('Forbidden');
 const s=save.session;
 if(s.game.mode!=='finished')throw Error('Game unfinished');
 const game=newGame(s.game.count,s.game.loser<0?Math.floor(random()*s.game.count):(s.game.loser+1)%s.game.count,random);
 return {...save,session:{...createSession(game,s.bots.map(b=>b.actor),s.debug,now),speed:s.speed},savedAt:now};
}
