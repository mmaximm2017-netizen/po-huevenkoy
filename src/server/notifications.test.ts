import {describe,it,expect,vi} from 'vitest';
import {notices,sendNotice} from './notifications';
import {createRoom,start,roster,presence} from './room';
function setup(){let r=createRoom('1',['2']);r=roster(r,'1',[{id:'1',bot:false},{id:'2',bot:false},{id:'b',bot:true}],()=>.99);r=presence(presence(r,'1',true),'2',true);return r;}
describe('notifications',()=>{
 it('notifies only human players on start',()=>{const r=setup(),n=notices(r,start(r,'1',null,100,()=>.1));expect(n.filter(x=>x.kind==='start').map(x=>x.id)).toEqual(['1','2']);expect(n.every(x=>x.id!=='b')).toBe(true);});
 it('does not repeat unchanged events',()=>{const r=start(setup(),'1',null,100,()=>.1);expect(notices(r,r)).toEqual([]);});
 it('sends a Telegram message to the intended user',async()=>{const f=vi.fn(async()=>new Response('{}'));await sendNotice('test',{id:'2',kind:'turn',text:'Ваш ход.'},f as unknown as typeof fetch);expect(f).toHaveBeenCalledWith('https://api.telegram.org/bottest/sendMessage',expect.objectContaining({body:JSON.stringify({chat_id:'2',text:'Ваш ход.'})}));});
 it('rejects failed delivery',async()=>{await expect(sendNotice('test',{id:'2',kind:'turn',text:'Ваш ход.'},async()=>new Response('',{status:403}))).rejects.toThrow();});
});
