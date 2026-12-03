import {describe,it,expect} from 'vitest';
import {authenticateTelegram} from './telegram-auth';
const token='test-token',now=1800000000;
const encoder=new TextEncoder();
async function sign(key:Uint8Array<ArrayBuffer>,message:string){
 const k=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return new Uint8Array(await crypto.subtle.sign('HMAC',k,encoder.encode(message)));
}
async function fixture(date=now){
 const p=new URLSearchParams({auth_date:String(date),user:JSON.stringify({id:123,first_name:'Test'})});
 const check='auth_date='+date+'\nuser='+p.get('user');
 const hash=await sign(await sign(encoder.encode('WebAppData'),token),check);
 p.set('hash',Array.from(hash,x=>x.toString(16).padStart(2,'0')).join(''));
 return p;
}
describe('Telegram authentication',()=>{
 it('accepts valid signed identity',async()=>expect(await authenticateTelegram((await fixture()).toString(),token,now)).toEqual({id:'123',name:'Test'}));
 it('rejects altered user',async()=>{const p=await fixture();p.set('user',JSON.stringify({id:999,first_name:'Test'}));await expect(authenticateTelegram(p.toString(),token,now)).rejects.toThrow();});
 it('rejects expired and future data',async()=>{for(const date of [now-3601,now+31])await expect(authenticateTelegram((await fixture(date)).toString(),token,now)).rejects.toThrow();});
 it('rejects duplicate parameters',async()=>{const p=await fixture();p.append('auth_date',String(now));await expect(authenticateTelegram(p.toString(),token,now)).rejects.toThrow();});
 it('rejects wrong bot token',async()=>{await expect(authenticateTelegram((await fixture()).toString(),'wrong',now)).rejects.toThrow();});
});
