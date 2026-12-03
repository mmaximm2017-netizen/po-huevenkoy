import type {Database,Storage} from './storage';
export interface DurableKV{
 get<T>(key:string):Promise<T|undefined>;
 put<T>(key:string,value:T):Promise<void>;
}
export class DurableStorage implements Storage{
 constructor(private readonly kv:DurableKV,private readonly key='database:v1'){}
 async read():Promise<Database|null>{
 const value=await this.kv.get<Database>(this.key);
 if(value===undefined)return null;
 if(value.version!==1)throw Error('Unsupported database version');
 return structuredClone(value);
 }
 async write(value:Database):Promise<void>{
 if(value.version!==1)throw Error('Unsupported database version');
 await this.kv.put(this.key,structuredClone(value));
 }
}
