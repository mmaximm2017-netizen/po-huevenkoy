const encoder=new TextEncoder();
async function hmac(key:Uint8Array<ArrayBuffer>,message:string):Promise<Uint8Array<ArrayBuffer>>{
 const cryptoKey=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return new Uint8Array(await crypto.subtle.sign('HMAC',cryptoKey,encoder.encode(message)));
}
export async function authenticateTelegram(initData:string,botToken:string,nowSeconds=Math.floor(Date.now()/1000),maxAge=3600):Promise<{id:string;name:string;photo?:string}>{
 if(!botToken||!initData||initData.length>16384)throw Error('Unauthorized');
 const params=new URLSearchParams(initData);
 const entries:Array<[string,string]>=[];
 const seen=new Set<string>();
 params.forEach((v,k)=>{if(seen.has(k))throw Error('Unauthorized');seen.add(k);if(k!=='hash')entries.push([k,v]);});
 const hash=params.get('hash');
 if(!hash||! /^[0-9a-f]{64}$/.test(hash))throw Error('Unauthorized');
 const date=Number(params.get('auth_date'));
 if(!Number.isSafeInteger(date)||date<=0||date>nowSeconds+30||nowSeconds-date>maxAge)throw Error('Expired authorization');
 const check=entries.sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+'='+v).join('\n');
 const secret=await hmac(encoder.encode('WebAppData'),botToken);
 const actual=await hmac(secret,check);
 let difference=0;
 for(let i=0;i<32;i++)difference|=actual[i]^parseInt(hash.slice(i*2,i*2+2),16);
 if(difference!==0)throw Error('Unauthorized');
 const user=JSON.parse(params.get('user')??'null');
 if(!user||!Number.isSafeInteger(user.id)||user.id<=0||typeof user.first_name!=='string')throw Error('Unauthorized');
 return {...(typeof user.photo_url==='string'&&user.photo_url.startsWith('https://')&&user.photo_url.length<2048?{photo:user.photo_url}:{}),id:String(user.id),name:[user.first_name,typeof user.last_name==='string'?user.last_name:''].filter(Boolean).join(' ')};
}
