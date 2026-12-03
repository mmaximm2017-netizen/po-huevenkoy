import {describe,it,expect} from 'vitest';
import {emptyLedger,recordGame,ranking,profile,annul,resetRating} from './rating';
const game=(id:string,loser='a',players=['a','b','c'],remaining=3,training=false)=>({id,date:Number(id),players,loser,remaining,training});
describe('ratings',()=>{
 it('uses penalty formula and dense ranks',()=>{
 const l=recordGame(emptyLedger(),game('1'));
 expect(ranking(l,3).map(r=>[r.place,r.points])).toEqual([[1,0],[1,0],[2,6]]);
 });
 it('separates formats',()=>{
 const l=recordGame(recordGame(emptyLedger(),game('1')),game('2','b',['a','b','c','d']));
 expect(ranking(l,4).find(r=>r.id==='b')?.points).toBe(9);
 expect(ranking(l,3).find(r=>r.id==='b')?.points).toBe(0);
 });
 it('excludes training completely',()=>{
 const l=emptyLedger();expect(recordGame(l,game('1','a',['a','b','c'],3,true))).toBe(l);
 });
 it('annuls results in rating and profile',()=>{
 const l=annul(recordGame(emptyLedger(),game('1')),'1');
 expect(ranking(l,3)).toEqual([]);expect(profile(l,'a').games).toBe(0);
 });
 it('resets one rating without deleting historical statistics',()=>{
 let l=recordGame(recordGame(emptyLedger(),game('1')),game('2','a',['a','b','c','d']));
 l=resetRating(l,3);expect(ranking(l,3)).toEqual([]);expect(ranking(l,4).length).toBe(4);
 expect(profile(l,'a').games).toBe(2);
 l=recordGame(l,game('3','b'));expect(ranking(l,3).find(r=>r.id==='a')?.games).toBe(1);
 expect(ranking(annul(l,'1'),3)).toEqual(ranking(l,3));
 });
 it('computes streaks and averages',()=>{
 let l=emptyLedger();for(const [i,loser] of ['b','c','a','a','b'].entries())l=recordGame(l,game(String(i+1),loser));
 expect(profile(l,'a')).toMatchObject({games:5,wins:3,losses:2,winPercent:60,points:12,averagePoints:2.4,maxPenalty:6,winStreak:1,lossStreak:0,maxWinStreak:2,maxLossStreak:2});
 });
 it('prevents duplicate and conflicting results',()=>{
 const g=game('1'),l=recordGame(emptyLedger(),g);
 expect(recordGame(l,g)).toBe(l);expect(()=>recordGame(l,{...g,loser:'b'})).toThrow();
 });
});

it('counts draws without changing streaks or penalty points',()=>{let l=recordGame(emptyLedger(),game('1','b'));l=recordGame(l,game('2','',['a','b','c'],0));expect(profile(l,'a')).toMatchObject({games:2,wins:1,losses:0,draws:1,winStreak:1,points:0});expect(profile(l,'b')).toMatchObject({games:2,losses:1,draws:1,lossStreak:1,points:6});expect(ranking(l,3).every(r=>r.games===2)).toBe(true);});
