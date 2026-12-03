import {Repository,type Storage,type Database} from '../server/storage';
import {createService} from '../server/service';
import {trainingCommand,trainingView} from '../server/training-service';
import {roomView} from '../server/view';
import {emptyLedger,ranking,profile} from '../server/rating';
import {pause,plan,tick} from '../engine/bot-session';

export const LOCAL_PLAYER='local-player';
export const SAVE_KEY='po-huevenkoy.offline.v1';
export class LocalStorage implements Storage {
 constructor(private readonly storage:Pick<globalThis.Storage,'getItem'|'setItem'>){}
 async read():Promise<Database|null>{
  const raw=this.storage.getItem(SAVE_KEY);
  if(!raw)return null;
  const db=JSON.parse(raw) as Database;
  if(db.version!==1)throw Error('Unsupported save version');
  return db;
 }
 async write(db:Database){this.storage.setItem(SAVE_KEY,JSON.stringify(db));}
}
export class OfflineRuntime {
 readonly repo:Repository;
 constructor(storage:Storage){
  this.repo=new Repository(storage,()=>({version:1,service:createService(LOCAL_PLAYER,[]),training:{}}));
 }
 async command(raw:unknown,now=Date.now()){
  await trainingCommand(this.repo,LOCAL_PLAYER,raw,now);
  return this.state();
 }
 async advance(now=Date.now()){
  const changed=await this.repo.transact(db=>{
   const save=db.training[LOCAL_PLAYER];
   if(!save||save.session.paused||save.session.game.mode==='finished')return {db,result:false};
   const old=save.session;
   const session=tick(plan(old,now),now);
   db.training[LOCAL_PLAYER]={...save,session,savedAt:session.game.revision!==old.game.revision?now:save.savedAt};
   return {db,result:session.game.revision!==old.game.revision};
  });
  return changed?this.state():null;
 }
 async suspend(){
  await this.repo.transact(db=>{
   const save=db.training[LOCAL_PLAYER];
   if(save&&save.session.game.mode!=='finished')db.training[LOCAL_PLAYER]={...save,session:pause(save.session,true)};
   return {db,result:null};
  });
 }
 async state(){
  const db=await this.repo.read(),l=db.botLedger??emptyLedger(),empty=emptyLedger();
  const save=db.training[LOCAL_PLAYER];
  return {type:'state',room:roomView({...db.service.room,online:[LOCAL_PLAYER]},LOCAL_PLAYER),training:save?trainingView(save):null,
   names:{[LOCAL_PLAYER]:'Вы'},photos:{},admin:null,
   ratings:{3:ranking(empty,3),4:ranking(empty,4)},profile:profile(empty,LOCAL_PLAYER),
   botRatings:{3:ranking(l,3),4:ranking(l,4)},botProfile:profile(l,LOCAL_PLAYER),
   botProfiles:{3:profile(l,LOCAL_PLAYER,3),4:profile(l,LOCAL_PLAYER,4)}};
 }
}
