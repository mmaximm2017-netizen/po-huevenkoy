import {penaltyPoints} from '../engine/cards';
export type Format=3|4;
export type RecordGame={id:string;date:number;players:string[];format:Format;loser:string;remaining:number;points:number;period:number;annulled:boolean};
export type Ledger={periods:Record<Format,number>;games:RecordGame[]};
export function emptyLedger():Ledger{return {periods:{3:0,4:0},games:[]};}
export function recordGame(l:Ledger,input:{id:string;date:number;players:string[];loser:string;remaining:number;training:boolean}):Ledger{
 if(input.training)return l;
 const format=input.players.length;
 if((format!==3&&format!==4)||new Set(input.players).size!==format||!(input.loser===''&&input.remaining===0)&&!input.players.includes(input.loser)||!input.id||!Number.isFinite(input.date)||(input.loser===''?input.remaining!==0:input.remaining<1))throw Error('Invalid result');
 const points=input.loser===''?0:penaltyPoints(input.remaining,format);
 const old=l.games.find(g=>g.id===input.id);
 if(old){if(old.date===input.date&&old.loser===input.loser&&old.remaining===input.remaining&&JSON.stringify(old.players)===JSON.stringify(input.players))return l;throw Error('Conflicting result');}
 return {...l,games:[...l.games,{id:input.id,date:input.date,players:[...input.players],format,loser:input.loser,remaining:input.remaining,points,period:l.periods[format],annulled:false}]};
}
export function annul(l:Ledger,id:string):Ledger{
 if(!l.games.some(g=>g.id===id))throw Error('Unknown game');
 return {...l,games:l.games.map(g=>g.id===id?{...g,annulled:true}:g)};
}
export function resetRating(l:Ledger,format:Format):Ledger{return {...l,periods:{...l.periods,[format]:l.periods[format]+1}};}
export function ranking(l:Ledger,format:Format){
 const rows=new Map<string,{id:string;games:number;points:number}>();
 for(const g of l.games)if(!g.annulled&&g.format===format&&g.period===l.periods[format])for(const id of g.players){
 const row=rows.get(id)??{id,games:0,points:0};row.games++;if(id===g.loser)row.points+=g.points;rows.set(id,row);
 }
 let place=0,previous:number|undefined;
 return [...rows.values()].sort((a,b)=>a.points-b.points).map(row=>{if(row.points!==previous){place++;previous=row.points;}return {...row,place};});
}
export function profile(l:Ledger,id:string,format?:Format){
 const history=l.games.filter(g=>!g.annulled&&g.players.includes(id)&&(format===undefined||g.format===format)).sort((a,b)=>a.date-b.date||a.id.localeCompare(b.id));
 let draws=0,wins=0,losses=0,points=0,maxPenalty=0,winStreak=0,lossStreak=0,maxWinStreak=0,maxLossStreak=0;
 for(const g of history){if(g.loser===''){draws++;continue;}if(g.loser===id){losses++;points+=g.points;maxPenalty=Math.max(maxPenalty,g.points);lossStreak++;winStreak=0;maxLossStreak=Math.max(maxLossStreak,lossStreak);}else{wins++;winStreak++;lossStreak=0;maxWinStreak=Math.max(maxWinStreak,winStreak);}}
 const games=history.length;
 return {games,wins,losses,draws,winPercent:games?wins/games*100:0,points,averagePoints:games?points/games:0,maxPenalty,winStreak,lossStreak,maxWinStreak,maxLossStreak,history:structuredClone(history.reverse())};
}
