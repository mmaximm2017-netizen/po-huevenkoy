import type {Preferences} from './notifications';
import {emptyLedger,recordGame,type Ledger} from './rating';
import type {Service} from './service';
import type {TrainingSave} from '../engine/training';
export type Database={version:1;botLedger?:Ledger;botSequence?:number;invitationTimes?:Record<string,number>;notificationPreferences?:Record<string,Preferences>;identities?:Record<string,{name:string;photo?:string}>;service:Service;training:Record<string,TrainingSave>};
export interface Storage{
 read():Promise<Database|null>;
 write(value:Database):Promise<void>;
}
export class Repository{
 private tail:Promise<unknown>=Promise.resolve();
 constructor(private readonly storage:Storage,private readonly initial:()=>Database){}
 transact<T>(operation:(db:Database)=>{db:Database;result:T}|Promise<{db:Database;result:T}>):Promise<T>{
 const task=this.tail.then(async()=>{
 const current=await this.storage.read()??this.initial();
 const {db,result}=await operation(structuredClone(current));
 for(const save of Object.values(db.training)){const g=save.session.game;if(!save.rated||!save.ratingId||g.mode!=='finished')continue;const ledger=db.botLedger??emptyLedger();if(ledger.games.some(x=>x.id===save.ratingId))continue;const players=Array.from({length:g.count},(_,i)=>i?'bot-'+i:save.owner);db.botLedger=recordGame(ledger,{id:save.ratingId,date:save.savedAt,players,loser:g.loser<0?'':players[g.loser],remaining:g.remaining,training:false});}
 if(JSON.stringify(current)!==JSON.stringify(db))await this.storage.write(structuredClone(db));
 return result;
 });
 this.tail=task.catch(()=>undefined);
 return task;
 }
 read():Promise<Database>{return this.tail.then(async()=>structuredClone(await this.storage.read()??this.initial()));}
}
export class MemoryStorage implements Storage{
 private value:Database|null=null;
 async read(){return structuredClone(this.value);}
 async write(value:Database){this.value=structuredClone(value);}
}
