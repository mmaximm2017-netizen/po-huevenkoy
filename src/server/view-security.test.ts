import {describe,it,expect} from 'vitest';
import {createRoom} from './room';
import {roomView} from './view';
import {createSession} from '../engine/bot-session';
import {newGame,type Game} from '../engine/game';
describe('private card projections',()=>{
 const base={...createRoom('1',['2','3','4']),seats:['1','2','3'].map(id=>({id,bot:false}))};
 it('does not expose deck or hidden stack cards',()=>{
 const g=newGame(3,0,()=>.5);
 const r={...base,session:createSession(g,[],false,0)};
 for(const id of ['1','2','3','4']){
 const view=roomView(r,id).game;
 expect(view).not.toHaveProperty('deck');expect(view).not.toHaveProperty('stacks');expect(view).not.toHaveProperty('state');
 }
 expect(()=>roomView(r,'5')).toThrow();
 });
 it('only exposes the requesting player hand',()=>{
 const game:Game={count:3,revision:1,mode:'two',previous:null,state:{hands:[[{rank:6,suit:'clubs'}],[{rank:7,suit:'hearts'}],[{rank:8,suit:'spades'}]],table:[{rank:9,suit:'clubs'}],discarded:[],turn:0,trump:null,threshold:3,pendingDiscard:false,pendingDefeat:null,last:{actor:2,kind:'play',card:{rank:9,suit:'clubs'},violation:true}}};
 const r={...base,session:createSession(game,[],false,0)};
 for(const [i,id] of ['1','2','3','4'].entries()){
 const v=roomView(r,id).game;
 expect(v).toMatchObject({own:game.state.hands[i]??[]});
 expect(v).not.toHaveProperty('hands');expect(v).not.toHaveProperty('last.violation');expect(v).not.toHaveProperty('discarded');
 }
 });
});

it('restricts penalty card selection to eligible player',()=>{const card={rank:6 as const,suit:'clubs' as const};const game:Game={count:3,revision:2,mode:'penalty',state:{phase:1,state:{stacks:[[card],[card],[card]],deck:[],turn:0,held:null,last:null,finalCard:null,finalRecipient:null},penalty:{offender:0,awaiting:[1],correct:true}}};const r={...createRoom('1',['2','3','4']),seats:['1','2','3'].map(id=>({id,bot:false})),session:createSession(game,[],false,0)};for(const id of ['1','2','3','4'])expect(roomView(r,id).game).toMatchObject({own:id==='2'?[card]:[]});});
