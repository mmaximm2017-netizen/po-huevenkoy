const $=id=>document.getElementById(id);
const offline=!!window.OfflineTransport;
const tg=window.Telegram?.WebApp;
tg?.ready();tg?.expand();
let adminData=null,adminOpen=false;
let training=null,sharedRoom=null,inTraining=false;
let visualQueue=Promise.resolve(),animating=false;
let botRating=false,statsTab='table',menuPage='home',chosenTimer='null';
function navigateMenu(page){menuPage=page;showStats=false;render();window.scrollTo(0,0);}
function navigateStats(open){showStats=open;statsTab='table';render();window.scrollTo(0,0);}
const botNames=['Зидан','Роналдиньо','Роналдо'];
let socket,room,selected=null,retry=1000,stats=null,names={},photos={},showStats=false,format=3,profileFormat='all';
const send=c=>{if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(c));};
const move=action=>{if(!animating&&room?.game&&!room.game.paused)send({kind:inTraining?'trainingMove':'move',revision:room.game.revision,action});};
let pendingOwnTarget=null;
const transferOwn=target=>{if(animating||room?.game?.held||room?.game?.turn!==room?.actor||target===room.actor||!room.game.tops[target])return;pendingOwnTarget=target;one('takeOwn');};
const one=(kind,target)=>move({kind:'one',action:{kind,...(target===undefined?{}:{target})}});
const two=(kind,index)=>move({kind:'two',action:{kind,...(index===undefined?{}:{index})}});
function connect(){
 if(!offline&&!tg?.initData){$('connection').textContent='Откройте игру в Telegram';return;}
 socket=offline?new window.OfflineTransport():new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/ws');
 socket.onopen=()=>send({kind:'auth',initData:tg.initData});
 socket.onmessage=e=>{visualQueue=visualQueue.then(async()=>{let m;try{m=JSON.parse(e.data);}catch{return;}
 if(m.type==='invitation'){showInvitation();return;}
 if(m.type==='training'){training=m.training;if(!training){inTraining=false;room=sharedRoom;render();}return;}
 if(m.type==='chat'){if(inTraining)return;showMessage(m.actor,m.text);return;}
 if(m.type==='error'){pendingOwnTarget=null;$('notice').textContent='Действие отклонено';return;}
 if(m.room){retry=1000;$('connection').textContent=offline?'Офлайн':'В сети';$('notice').textContent='';const previous=room;sharedRoom=m.room;if(Object.hasOwn(m,'training'))training=m.training;if(!training)inTraining=false;room=inTraining&&training?training.room:sharedRoom;if(previous?.game?.revision!==room?.game?.revision||previous?.game?.mode!==room?.game?.mode)selected=null;if(Object.hasOwn(m,'admin'))adminData=m.admin;if(m.notificationPreferences)for(const [k,v] of Object.entries(m.notificationPreferences)){if(notificationInputs[k])notificationInputs[k].checked=v;}
 if(m.names)names=m.names;if(m.photos)photos=m.photos;if(m.ratings)stats=m;await animateAction(previous,room);render();await showAccusation(previous,room);feedback(previous,room);if(pendingOwnTarget!==null){const target=pendingOwnTarget;pendingOwnTarget=null;if(room.game?.mode==='one'&&room.game.turn===room.actor&&room.game.held?.source==='own'&&room.game.tops[target])one('place',target);}}
 }).catch(()=>{animating=false;render();});};
 socket.onclose=e=>{$('connection').textContent='Нет связи';if(e.code===1008){$('notice').textContent='Доступ закрыт. Откройте игру заново.';return;}setTimeout(connect,retry);retry=Math.min(retry*2,15000);};
}
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function button(parent,label,fn,disabled=false){const b=node('button','',label);b.type='button';b.disabled=disabled;b.onclick=fn;parent.append(b);return b;}
const suits={clubs:'♣',diamonds:'♦',hearts:'♥',spades:'♠'},ranks={11:'В',12:'Д',13:'К',14:'Т'};
function sortedHand(cards,trump){const order=['clubs','diamonds','spades','hearts'].filter(s=>s!==trump);if(trump)order.push(trump);return cards.map((c,i)=>({c,i})).sort((a,b)=>order.indexOf(a.c.suit)-order.indexOf(b.c.suit)||a.c.rank-b.c.rank);}
function appendHandCard(hand,c,b,grouped=true){
 if(grouped){hand.classList.add('hand-fan');b.dataset.suit=c.suit;hand.style.setProperty('--count',String(hand.children.length+1));}
 hand.append(b);
}
const pipLayouts={6:[[25,23],[75,23],[25,50],[75,50],[25,77],[75,77]],7:[[25,23],[75,23],[50,36],[25,50],[75,50],[25,77],[75,77]],8:[[25,23],[75,23],[50,36],[25,50],[75,50],[50,64],[25,77],[75,77]],9:[[25,20],[75,20],[25,40],[75,40],[50,50],[25,60],[75,60],[25,80],[75,80]],10:[[25,20],[75,20],[50,30],[25,40],[75,40],[25,60],[75,60],[50,70],[25,80],[75,80]]};
function card(c,fn){const b=node('button','card'+(!c?' back':(['hearts','diamonds'].includes(c.suit)?' red':'')));b.type='button';if(c){if(c.suit==='spades')b.classList.add('spade-outline');b.dataset.rank=String(ranks[c.rank]??c.rank);b.dataset.corner=b.dataset.rank+(c.suit==='spades'?'♤':suits[c.suit]);b.append(node('span','rank',String(ranks[c.rank]??c.rank)),node('span','suit',suits[c.suit]));b.setAttribute('aria-label',(ranks[c.rank]??c.rank)+' '+suits[c.suit]);if(pipLayouts[c.rank]){b.classList.add('pip-card');const field=node('span','pip-field');field.setAttribute('aria-hidden','true');for(const [x,y] of pipLayouts[c.rank]){const pip=node('span','pip');pip.dataset.symbol=suits[c.suit];pip.style.left=x+'%';pip.style.top=y+'%';if(y>50)pip.classList.add('inverted');field.append(pip);}b.append(field);}else if(c.rank>=11&&c.rank<=13){b.classList.add('court-card');const figure=node('span','court-figure');figure.dataset.figure=c.rank===11?'🂫':c.rank===12?'🂭':'🂮';figure.style.backgroundImage='url(/court-'+c.rank+'.svg)';figure.setAttribute('aria-hidden','true');b.append(figure);}}else {b.setAttribute('aria-label','Колода');}if(c){b.classList.remove('pip-card','court-card','spade-outline');b.classList.add('original-face');b.style.backgroundImage='none';const img=node('img','face-image');img.src='/deck/'+c.suit+'-'+c.rank+'.png';img.alt='';img.draggable=false;b.replaceChildren(img);}if(fn)b.onclick=fn;return b;}
function cardWord(n){return n%100>=11&&n%100<=14?'карт':n%10===1?'карта':n%10>=2&&n%10<=4?'карты':'карт';}
function name(s,i){return s.bot?(botNames[room.seats.slice(0,i).filter(x=>x.bot).length%3]):s.id===room.seats[room.actor]?.id?'Вы':(names[s.id]||'Игрок '+(i+1));}
function render(){
 if(!room)return;
 const g=room.game,a=room.actor,admin=String(tg?.initDataUnsafe?.user?.id)===room.creator;
 $('lobby').hidden=!!g&&g.mode!=='finished';$('game').hidden=!$('lobby').hidden;
 $('rating-screen').hidden=$('lobby').hidden||!showStats;
 if(!$('lobby').hidden&&showStats){$('lobby').hidden=true;const body=$('rating-body');body.replaceChildren();if(stats)renderStats(body);return;}
 if(!$('lobby').hidden){
 const roster=$('roster'),controls=$('lobby-controls');roster.replaceChildren();controls.replaceChildren();
 const lobby=$('lobby');lobby.dataset.page=menuPage;lobby.querySelector('h1').textContent=({home:'Главное меню',friends:'Игра с друзьями',rated:'Игра с ботами',training:'Тренировка',admin:'Управление игрой'})[menuPage];
 if(g?.mode==='finished'&&menuPage==='home'){roster.append(node('h2','',g.loser<0?'Ничья · 0 очков':name(room.seats[g.loser],g.loser)+' проиграл: '+g.points[g.loser]+' очков'));if(inTraining&&training)button(roster,'Ещё партия',()=>send({kind:'trainingRematch'}));}
 if(menuPage!=='home'){button(controls,'← Назад',()=>navigateMenu('home')).classList.add('menu-back');}
 if(menuPage==='home'){
 if(!offline)button(controls,'Играть с друзьями',()=>{inTraining=false;room=sharedRoom;navigateMenu('friends');}).classList.add('menu-primary');
 button(controls,'Играть с ботами',()=>navigateMenu('rated')).classList.add('menu-primary');
 button(controls,'Тренировка',()=>navigateMenu('training')).classList.add('menu-primary');
 button(controls,'Рейтинг',()=>{showStats=true;if(stats){const human=stats.profile?.history?.[0],bot=stats.botProfile?.history?.[0];botRating=offline||!!bot&&(!human||bot.date>=human.date);const latest=botRating?bot:human;format=latest?.format??(room.seats.length===4?4:3);}navigateStats(true);}).classList.add('lobby-rating');
 button(controls,'Настройки',()=>{settings.hidden=false;}).classList.add('menu-settings');
 if(admin&&adminData&&!offline)button(controls,'Управление игрой',()=>navigateMenu('admin')).classList.add('menu-admin');
 }else if(menuPage==='rated'||menuPage==='training'){openTraining(controls,menuPage==='rated');}
 else if(menuPage==='admin'){if(admin&&adminData)renderAdmin(roster);}
 else if(menuPage==='friends'&&!offline){
  const members=node('div','lobby-members');room.seats.forEach((s,i)=>{const tile=node('div','lobby-member');tile.append(avatar(s,i),node('strong','',name(s,i)),node('span','member-state'+(s.online||s.bot?' ready':''),s.online||s.bot?'✓ В сети':'Не в сети'));members.append(tile);});for(let i=room.seats.length;i<3;i++){const tile=node(admin?'button':'div','lobby-member vacant');if(admin){tile.type='button';tile.onclick=()=>controls.querySelector('.roster-edit')?.click();}tile.append(node('span','avatar','+'),node('span','','Свободно'));members.append(tile);}if(!offline||g?.mode==='finished')roster.append(members);
 if(admin){button(controls,'Состав',()=>{const ids=prompt('Telegram ID участников через запятую',room.seats.filter(s=>!s.bot).map(s=>s.id).join(','));if(ids===null)return;const seats=ids.split(',').map(s=>s.trim()).filter(Boolean).map(id=>({id,bot:false}));const n=Number(prompt('Количество ботов (0–3)','0'));if(!Number.isInteger(n)||n<0||n>3)return;for(let i=0;i<n;i++)seats.push({id:'bot-'+i,bot:true});send({kind:'roster',seats});}).classList.add('roster-edit');const timer=node('div','timer-setup');timer.append(node('h3','','Таймер хода'),choiceGroup([['null','Без таймера'],['30','30 сек'],['60','60 сек'],['120','120 сек']],chosenTimer,v=>{chosenTimer=v;},'timer-choices'));controls.append(timer);button(controls,'Начать партию',()=>send({kind:'start',timer:chosenTimer==='null'?null:Number(chosenTimer)}),![3,4].includes(room.seats.length)||room.seats.every(s=>s.bot)||room.seats.some(s=>!s.bot&&!s.online)).classList.add('lobby-start');}
 }
 return;
 }
 menuPage='home';showStats=false;
 const opponents=$('opponents'),cards=$('cards'),hand=$('hand'),deck=$('deck'),actions=$('actions');
 for(const el of [opponents,cards,hand,deck,actions,$('trump')])el.replaceChildren();
 $('table').onclick=null;
 $('game').querySelector('.pause-overlay')?.remove();
 for(const el of $('game').children)el.inert=!!g.paused;
 const turn=g.turn===a&&a>=0&&!g.paused;
 hand.classList.remove('hand-fan');
 $('game').dataset.phase=g.mode==='two'||g.mode==='penalty'&&g.phase===2?'two':'one';
 $('game').dataset.count=String(room.seats.length);
 room.seats.forEach((s,i)=>{const el=node('div','seat'+(g.turn===i?' turn':''));if(g.mode==='two'&&Array.isArray(g.active)&&!g.active.includes(i))el.classList.add('exited');el.dataset.target=String(i);el.dataset.position=String((i-(a<0?0:a)+room.seats.length)%room.seats.length);el.append(avatar(s,i));const identity=node('div','seat-identity');identity.append(node('div','name',name(s,i)),node('div','seat-count',String(g.sizes?.[i]??0)));identity.title=name(s,i)+' · '+String(g.sizes?.[i]??0)+' '+cardWord(g.sizes?.[i]??0);el.append(identity);if(g.turn===i&&!g.paused&&g.mode!=='penalty')el.append(node('span','turn-label',i===a?'Ваш ход':'Ходит'));if(g.mode==='one'||g.mode==='penalty'&&g.phase===1){const top=g.tops?.[i];if(top){const b=card(top,()=>{if(g.mode==='one'&&turn){if(g.held){if(i!==a||g.held.source==='deck')one('place',i);}else if(i===a){selected=selected===-1?null:-1;render();}else if(selected===-1)transferOwn(i);}});if(g.mode==='one'&&turn&&i===a&&!g.held){if(selected===-1)b.classList.add('selected');drag(b,target=>transferOwn(Number(target.closest('[data-target]').dataset.target)),target=>{const t=target?.closest('[data-target]');return !!t&&Number(t.dataset.target)!==a&&!!g.tops[Number(t.dataset.target)];});}el.append(b);}else if(i===a&&g.mode==='one'&&g.held&&turn){const slot=node('button','empty-stack','＋');slot.type='button';slot.setAttribute('aria-label','Положить в свою стопку');slot.onclick=()=>one('place',i);el.append(slot);}}if(g.mode==='one'&&turn&&(g.tops?.[i]||i===a))el.onclick=e=>{if(!e.target.closest('button')){if(g.held)one('place',i);else if(selected===-1&&i!==a)transferOwn(i);}};opponents.append(el);});
 $('status').textContent=g.paused?'':g.mode==='penalty'?'Штраф':turn?'Ваш ход':g.turn===undefined?'Ожидание':'Ход: '+name(room.seats[g.turn],g.turn);
 if(g.mode==='one'){
 if(g.deckCount||g.held?.source==='deck'){const back=card(null,()=>{if(turn&&!g.held&&g.deckCount){selected=null;one('draw');}});back.disabled=!!g.held||!turn||!g.deckCount;back.classList.add('deck-back');if(!g.deckCount)back.classList.add('deck-exhausted');deck.append(back,node('div','',String(g.deckCount)));}
 if(g.held){const b=card(g.held.card);if(turn)drag(b,el=>one('place',Number(el.closest('[data-target]').dataset.target)),el=>{const t=el?.closest('[data-target]');if(!t)return false;const i=Number(t.dataset.target);return i===a?g.held.source==='deck':!!g.tops[i];});if(g.held.source==='own'){b.classList.add('selected');const origin=opponents.querySelector('[data-target="'+g.turn+'"]');origin?.querySelector('.card')?.remove();origin?.append(b);}else cards.append(b);}
 if(g.finalRecipient!==null&&a>=0&&g.sizes[a]>0)button(actions,g.pendingDraw||g.sizes.every(n=>n===0)?'Подтвердить ничью':'Признать поражение',()=>move({kind:'confirm'}));
 }
 if(g.mode==='two'){
 $('trump').classList.toggle('spade-outline',g.trump==='spades');$('trump').append(node('div','trump-label',g.trump?'Козырь':'Без козыря'));if(g.trump){const mark=node('div','trump-symbol',suits[g.trump]);mark.classList.toggle('red-trump',g.trump==='hearts'||g.trump==='diamonds');$('trump').append(mark);}const remaining=(g.sizes??[]).reduce((sum,n)=>sum+n,0)+(g.pendingDiscard?0:(g.table?.length??0));$('trump').append(node('div','remaining-cards','Карт: '+remaining));
 if(g.pendingDiscard){cards.append(node('div','discard-notice','Отбой'));if(turn&&g.pendingDefeat===null&&!g.paused)$('status').textContent='Отбой. Начните новый круг любой картой';}else g.table.forEach((c,i)=>cards.append(card(c,()=>{if(turn&&selected!==null){two('play',selected);selected=null;}else if(turn&&i===0)two('take');})));
 sortedHand(g.own,g.trump).forEach(({c,i})=>{const b=card(c,()=>{if(!turn)return;if(selected===i){two('play',i);selected=null;}else{selected=i;render();}});b.dataset.handIndex=String(i);if(selected===i)b.classList.add('selected');if(turn)drag(b,()=>two('play',i),el=>!!el?.closest('#table'));appendHandCard(hand,c,b);});
 $('table').onclick=e=>{if(turn&&selected!==null&&!e.target.closest('button')){two('play',selected);selected=null;}};
 if(a>=0&&g.pendingDefeat===a)button(actions,'Признать поражение',()=>move({kind:'confirm'}));
 }
 if(g.mode==='penalty'&&g.awaiting.includes(a)){(g.phase===2?sortedHand(g.own,g.trump):g.own.map((c,i)=>({c,i}))).forEach(({c,i})=>appendHandCard(hand,c,card(c,()=>move({kind:'penalty',index:i})),g.phase===2));button(actions,'Не давать карту',()=>move({kind:'penalty',index:null}));}
 if(a>=0&&(g.mode==='one'||g.phaseOneClosing||(g.mode==='two'?g.active?.includes(a)??g.sizes?.[a]>0:g.sizes?.[a]>0))){const canChallenge=g.mode!=='penalty'&&!!g.last&&g.last.actor!==a&&!g.paused;const challenge=button(actions,'Дать по хуёвенькой',()=>move({kind:'challenge'}),!canChallenge);challenge.id='challenge';}
 if(!inTraining&&a>=0&&(g.mode==='one'||g.sizes?.[a]>0))button(actions,'💬',()=>{chatPanel.hidden=!chatPanel.hidden;});else chatPanel.hidden=true;
 if(g.paused){actions.replaceChildren();chatPanel.hidden=true;renderPause(g,a,admin);return;}
 if(inTraining){if(training.debug)trainingControls(actions);else{const menu=node('details','game-menu');menu.append(node('summary','','⋯'));const panel=node('div','game-menu-panel');trainingControls(panel);menu.append(panel);actions.append(menu);}return;}

}
function drag(b,drop,accept){
 b.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;
 const x=e.clientX,y=e.clientY;let moved=false,ghost=null;
 b.setPointerCapture(e.pointerId);
 const cleanup=()=>{ghost?.remove();b.removeEventListener('pointermove',onmove);b.removeEventListener('pointerup',up);b.removeEventListener('pointercancel',cleanup);};
 const onmove=ev=>{
 if(!moved&&Math.hypot(ev.clientX-x,ev.clientY-y)<8)return;
 if(!moved){moved=true;ghost=b.cloneNode(true);Object.assign(ghost.style,{position:'fixed',zIndex:1000,pointerEvents:'none',opacity:.9,margin:0});document.body.append(ghost);}
 ghost.style.left=ev.clientX-b.offsetWidth/2+'px';ghost.style.top=ev.clientY-b.offsetHeight/2+'px';
 };
 const up=ev=>{const target=document.elementFromPoint(ev.clientX,ev.clientY);cleanup();if(moved){b.addEventListener('click',e=>{e.stopImmediatePropagation();e.preventDefault();},{capture:true,once:true});if(accept(target))drop(target);}};
 b.addEventListener('pointermove',onmove);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',cleanup);
 });
}
async function showAccusation(previous,next){
 const g=next?.game,p=previous?.game;
 if(g?.mode!=='penalty'||p?.mode==='penalty'||g.accuser===undefined||g.accused===undefined)return;
 const from=document.querySelector('[data-target="'+g.accuser+'"] .avatar'),to=document.querySelector('[data-target="'+g.accused+'"] .avatar');
 const overlay=node('div','accusation-overlay');
 overlay.setAttribute('role','status');
 const panel=node('div','accusation-panel');
 panel.append(node('strong','','По хуёвенькой!'),node('div','accusation-names',name(next.seats[g.accuser],g.accuser)+' → '+name(next.seats[g.accused],g.accused)),node('div','',g.reason||'Проверка действия'),node('b',g.correct?'verdict-correct':'verdict-false',g.correct?'Обвинение подтверждено':'Ложное обвинение'));
 overlay.append(panel);document.body.append(overlay);
 let arrow;
 if(from&&to){const a=from.getBoundingClientRect(),b=to.getBoundingClientRect(),x=a.left+a.width/2,y=a.top+a.height/2,dx=b.left+b.width/2-x,dy=b.top+b.height/2-y;arrow=node('div','accusation-arrow');Object.assign(arrow.style,{left:x+'px',top:y+'px',width:Math.hypot(dx,dy)+'px',transform:'rotate('+Math.atan2(dy,dx)+'rad)'});overlay.append(arrow);}
 const punished=document.querySelector('[data-target="'+g.offender+'"]');punished?.classList.add('accusation-punished');
 animating=true;
 try{await new Promise(resolve=>setTimeout(resolve,g.accusationUntil?Math.max(0,g.accusationUntil-Date.now()):0));}finally{overlay.remove();punished?.classList.remove('accusation-punished');animating=false;}
}
function animationRect(el,fallback){
 for(const candidate of [el,fallback]){
  if(!candidate?.isConnected)continue;
  const r=candidate.getBoundingClientRect();
  if(r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight)return r;
 }
 return null;
}
async function animateAction(previous,next){
 const g=next?.game,p=previous?.game;
 if(g&&p&&g.revision===p.revision+1&&g.publicGift?.revision===g.revision){
 const gift=g.publicGift;
 const from=document.querySelector('[data-target="'+gift.actor+'"]'),to=document.querySelector('[data-target="'+gift.offender+'"]');
 if(from&&to&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const a=animationRect(from),b=animationRect(to);if(!a||!b)return;const ghost=card(gift.card);Object.assign(ghost.style,{position:'fixed',margin:'0',left:a.left+a.width/2+'px',top:a.top+a.height/2+'px',pointerEvents:'none',zIndex:999});document.body.append(ghost);animating=true;try{await ghost.animate([{transform:'translate(-50%,-50%)'},{transform:'translate(calc(-50% + '+(b.left+b.width/2-a.left-a.width/2)+'px),calc(-50% + '+(b.top+b.height/2-a.top-a.height/2)+'px))'}],{duration:620,fill:'forwards'}).finished;}finally{ghost.remove();animating=false;}}
 return;
 }
 if(!g||!p||g.revision!==p.revision+1||!g.last||g.mode==='penalty'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const last=g.last;if(last.kind==='takeOwn')return;
 const seat=i=>document.querySelector('[data-target="'+i+'"]');
 const center=$('cards'),origin=seat(last.actor);
 const source=last.kind==='draw'?($('deck').querySelector('.card')||$('deck')):last.kind==='take'?(center.querySelector('.card')||center):last.kind==='place'?(p.held?.source==='own'?(origin?.querySelector('.card')||origin):(center.querySelector('.card')||center)):last.kind==='play'&&last.actor===previous.actor?([...$('hand').querySelectorAll('.card')].find((el,i)=>p.own?.[Number(el.dataset.handIndex)]?.rank===last.card?.rank&&p.own?.[Number(el.dataset.handIndex)]?.suit===last.card?.suit)||origin):(origin?.querySelector('.card')||origin);
 const destination=last.kind==='place'?seat(last.target):last.kind==='take'?seat(last.actor):center;
 const target=last.kind==='place'?(destination?.querySelector('.card')||destination):destination;
 if(!source||!target||!last.card)return;
 if(last.kind==='place'&&!p.held)return;
 const a=animationRect(source,origin),b=animationRect(target,last.kind==='place'||last.kind==='take'?destination:$('table'));if(!a||!b)return;
 const ghost=card(last.card);
 const sourceCard=source.matches('.card')?source:null;
 const oldVisibility=sourceCard?.style.visibility;
 if(sourceCard&&last.kind!=='draw')sourceCard.style.visibility='hidden';
 animating=true;$('game').classList.add('animating');
 document.querySelectorAll('#opponents .seat').forEach(el=>el.classList.toggle('turn',Number(el.dataset.target)===last.actor));
 Object.assign(ghost.style,{position:'fixed',margin:'0',left:a.left+a.width/2+'px',top:a.top+a.height/2+'px',transform:'translate(-50%,-50%)',pointerEvents:'none',zIndex:999});
 document.body.append(ghost);
 try{
 await ghost.animate([{transform:'translate(-50%,-50%) '+(last.kind==='draw'?'rotateY(85deg)':'scale(1)')},{transform:'translate(calc(-50% + '+(b.left+b.width/2-a.left-a.width/2)+'px),calc(-50% + '+(b.top+b.height/2-a.top-a.height/2)+'px)) scale(1)'}],{duration:620,easing:'cubic-bezier(.25,.55,.35,1)',fill:'forwards'}).finished;
 if(g.pendingDiscard&&!p.pendingDiscard){await Promise.all([...center.querySelectorAll('.card'),ghost].map(el=>{const rect=el.getBoundingClientRect();return el.animate([{translate:'0px 0px',opacity:1},{translate:(b.left+b.width/2-rect.left-rect.width/2)+'px '+(b.top+b.height/2-rect.top-rect.height/2)+'px',opacity:0}],{duration:320,fill:'forwards'}).finished;}));}
 }finally{if(sourceCard)sourceCard.style.visibility=oldVisibility;ghost.remove();animating=false;$('game').classList.remove('animating');}
}

function renderStats(parent){
 const panel=node('section','stats');const nav=node('div','tabs rating-nav');for(const [id,label] of [['table','Таблица'],['profile','Статистика'],['history','История']])button(nav,label,()=>{statsTab=id;render();}).setAttribute('aria-pressed',String(statsTab===id));panel.append(nav);
 const modes=node('div','tabs');button(modes,'С людьми',()=>{botRating=false;render();}).setAttribute('aria-pressed',String(!botRating));button(modes,'С ботами',()=>{botRating=true;render();}).setAttribute('aria-pressed',String(botRating));if(!offline)panel.append(modes);
 if(offline)botRating=true;
 const ratingData=botRating?stats.botRatings:stats.ratings;const playerName=id=>/^bot-[123]$/.test(id)?botNames[Number(id.slice(4))-1]:names[id]||'Игрок '+id;
 const tabs=node('div','tabs');
 for(const n of [3,4])button(tabs,n+' игрока',()=>{format=n;render();}).setAttribute('aria-pressed',String(format===n));
 if(statsTab==='table'){panel.append(tabs);
 const table=node('table','rating');
 const head=node('tr');for(const label of ['Место','Игрок','Партий','Очки'])head.append(node('th','',label));table.append(head);
 for(const row of (ratingData?.[format]??[])){const tr=node('tr');for(const value of [row.place,playerName(row.id),row.games,row.points])tr.append(node('td','',String(value)));table.append(tr);}
 panel.append(table);if(!(ratingData?.[format]?.length))panel.append(node('p','rating-empty','В этом рейтинге пока нет завершённых партий.'));parent.append(panel);return;}
 panel.append(node('h3','',statsTab==='profile'?'Личная статистика':'История партий'));
 const profileTabs=node('div','tabs');for(const n of ['all',3,4])button(profileTabs,n==='all'?'Все партии':n+' игрока',()=>{profileFormat=n;render();}).setAttribute('aria-pressed',String(profileFormat===n));panel.append(profileTabs);const p=botRating?(profileFormat==='all'?stats.botProfile:stats.botProfiles?.[profileFormat]):(profileFormat==='all'?stats.profile:stats.profiles?.[profileFormat]??stats.profile);if(!p){parent.append(panel);return;}
 if(statsTab==='profile')for(const [label,value] of [['Партий',p.games],['Побед',p.wins],['Поражений',p.losses],['Ничьих',p.draws??0],['Победы, %',p.winPercent.toFixed(1)],['Очки',p.points],['Среднее',p.averagePoints.toFixed(2)],['Макс. штраф',p.maxPenalty],['Лучшая серия побед',p.maxWinStreak],['Макс. серия поражений',p.maxLossStreak],['Текущая серия побед',p.winStreak],['Текущая серия поражений',p.lossStreak]]){const row=node('div','stat-row');row.append(node('span','',label),node('strong','',String(value)));panel.append(row);}
 const history=node('div','history');for(const g of p.history??[]){history.append(node('div','history-row',new Date(g.date).toLocaleDateString('ru-RU')+' · '+g.players.map(playerName).join(', ')+' · '+(g.loser?'проиграл: '+playerName(g.loser):'ничья')+' · '+g.remaining+' карт · '+g.points+' очков'));}if(statsTab==='history')panel.append(history);parent.append(panel);
}
const clock=node('span','clock');$('status').after(clock);
setInterval(()=>{const d=room?.deadline;clock.textContent=d&&!room?.game?.paused?Math.max(0,Math.ceil((d-Date.now())/1000))+' сек':'';},250);

function avatar(s,i){
 const fallback=node('span','avatar',s.bot?['🤖','🤖','👾','🤖'][i%4]:name(s,i).slice(0,1).toUpperCase());
 const portrait=s.bot?({Зидан:'zidane',Роналдиньо:'ronaldinho',Роналдо:'ronaldo'}[name(s,i)]):null;
 if(!portrait&&!photos[s.id])return fallback;
 const img=node('img','avatar');img.alt='';img.referrerPolicy='no-referrer';img.onerror=()=>img.replaceWith(fallback);img.src=portrait?'/avatars/'+portrait+'.jpg':photos[s.id];return img;
}

const preferences={sound:false,haptic:false,turnAlert:true};
try{const saved=JSON.parse(localStorage.getItem('game-preferences')||'{}');for(const k of Object.keys(preferences))if(typeof saved[k]==='boolean')preferences[k]=saved[k];}catch{}
let audio;
function unlockAudio(){try{const AC=window.AudioContext||window.webkitAudioContext;if(AC){audio??=new AC();if(audio.state==='suspended')void audio.resume().catch(()=>{});}}catch{}}
document.addEventListener('pointerdown',()=>{if(preferences.sound||preferences.turnAlert)unlockAudio();});
function tone(freq,duration){if(!audio||audio.state!=='running')return;try{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.type='sine';o.frequency.setValueAtTime(freq,t);g.gain.setValueAtTime(.035,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+duration);}catch{}}
function feedback(before,after){
 const p=before?.game,g=after?.game;if(!p||!g||p.revision===g.revision)return;
 const myTurn=after.actor>=0&&g.turn===after.actor&&p.turn!==after.actor&&!g.paused;
 if(preferences.sound)tone(g.mode==='penalty'?180:440,.09);
 if(preferences.haptic){try{tg?.HapticFeedback?.impactOccurred(g.mode==='penalty'?'medium':'light');}catch{}}
 if(myTurn&&preferences.turnAlert){tone(660,.18);try{if(preferences.haptic)tg?.HapticFeedback?.notificationOccurred('success');}catch{}}
}
const settingsButton=button(document.querySelector('header'),'⚙',()=>{settings.hidden=false;});
settingsButton.setAttribute('aria-label','Настройки');
const settings=node('section','preferences');settings.hidden=true;const settingsNav=node('div','screen-nav');button(settingsNav,'← Назад',()=>{settings.hidden=true;});settingsNav.append(node('strong','','Настройки'));settings.append(settingsNav);
for(const [key,label] of [['sound','Звуки карт'],['haptic','Вибрация'],['turnAlert','Сигнал вашего хода']]){
 const row=node('label','stat-row'),input=node('input');input.type='checkbox';input.checked=preferences[key];
 input.onchange=()=>{preferences[key]=input.checked;try{localStorage.setItem('game-preferences',JSON.stringify(preferences));}catch{}if(input.checked)unlockAudio();};
 row.append(node('span','',label),input);settings.append(row);
}
document.querySelector('header').after(settings);
const ratingScreen=node('section','rating-screen');ratingScreen.id='rating-screen';ratingScreen.hidden=true;const ratingNav=node('div','screen-nav');button(ratingNav,'← Назад',()=>navigateStats(false));ratingNav.append(node('strong','','Рейтинг'));const ratingBody=node('div','rating-body');ratingBody.id='rating-body';ratingScreen.append(ratingNav,ratingBody);$('lobby').after(ratingScreen);

const bubbles=new Map();
function showMessage(actor,text){
 if(!Number.isInteger(actor)||typeof text!=='string')return;
 const previous=bubbles.get(actor);if(previous)clearTimeout(previous.timer);
 const entry={text,timer:setTimeout(()=>{bubbles.delete(actor);document.querySelector('[data-target="'+actor+'"] .chat-bubble')?.remove();},3500)};
 bubbles.set(actor,entry);paintBubbles();
}
function paintBubbles(){
 for(const [actor,entry] of bubbles){
 const seat=document.querySelector('[data-target="'+actor+'"]');if(!seat)continue;
 seat.querySelector('.chat-bubble')?.remove();seat.append(node('span','chat-bubble',entry.text));
 }
}
new MutationObserver(records=>{if(records.some(r=>r.target.id==='opponents'))paintBubbles();}).observe($('opponents'),{childList:true});
const chatPanel=node('section','chat-panel');chatPanel.hidden=true;
const chatInput=node('input');chatInput.maxLength=120;chatInput.placeholder='Сообщение';chatInput.setAttribute('aria-label','Сообщение');
const chatForm=node('form');chatForm.append(chatInput);const submit=node('button','','➤');submit.type='submit';submit.setAttribute('aria-label','Отправить');chatForm.append(submit);
chatForm.onsubmit=e=>{e.preventDefault();const text=chatInput.value.trim();if(text){send({kind:'chat',text});chatInput.value='';chatPanel.hidden=true;}};
const reactions=node('div','reactions');for(const text of ['👍','😂','😡','👏','🤔'])button(reactions,text,()=>{send({kind:'reaction',text});chatPanel.hidden=true;});
chatPanel.append(chatForm,reactions);$('actions').after(chatPanel);

let preferredCount=3,preferredDebug=false;
try{preferredCount=localStorage.getItem('bot-count')==='4'?4:3;}catch{}
function choiceGroup(options,value,onChange,cls=''){
 const group=node('div','choice-group '+cls);
 group.setAttribute('role','group');
 for(const [v,title,subtitle,symbol] of options){
 const b=button(group,'',()=>{onChange(v);for(const child of group.children)child.setAttribute('aria-pressed',String(child.dataset.value===String(v)));});
 b.dataset.value=String(v);b.setAttribute('aria-label',title);b.setAttribute('aria-pressed',String(v===value));
 if(symbol)b.append(node('span','choice-symbol',symbol));
 b.append(node('strong','',title));if(subtitle)b.append(node('span','choice-subtitle',subtitle));
 }
 return group;
}
function openTraining(parent,rated=false){
 parent.querySelector('.training-picker')?.remove();
 const panel=node('div','training-picker');
 if(training&&training.room.game.mode!=='finished')button(panel,'Продолжить сохранённую',()=>{inTraining=true;room=training.room;send({kind:'trainingResume'});render();});
 panel.append(node('h2','setup-title',rated?'Игра на рейтинг':'Свободная тренировка'),node('p','setup-caption','Выберите количество соперников'));
 panel.append(choiceGroup([[3,'2 бота','3 игрока за столом','♟ ♟'],[4,'3 бота','4 игрока за столом','♟ ♟ ♟']],preferredCount,v=>{preferredCount=v;try{localStorage.setItem('bot-count',String(v));}catch{}},'bot-choices'));
 const debug=node('input');debug.type='checkbox';const label=node('label','','Отладочный режим ');debug.checked=preferredDebug;debug.onchange=()=>{preferredDebug=debug.checked;};label.append(debug);if(!rated)panel.append(label);
 button(panel,'Начать партию',()=>{const replace=!!training&&training.room.game.mode!=='finished';if(replace&&!confirm('Удалить сохранённую партию?'))return;inTraining=true;send({kind:'trainingStart',count:preferredCount,debug:!rated&&debug.checked,rated,replace});}).classList.add('setup-start');
 parent.append(panel);
}
function renderPause(g,a,admin){
 const overlay=node('div','pause-overlay'),panel=node('div','pause-panel');
 panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Пауза');
 panel.append(node('div','pause-symbol','Ⅱ'),node('h2','','Пауза'));
 if(inTraining||admin)button(panel,'▶  Продолжить игру',()=>send({kind:inTraining?'trainingResume':'resume'})).classList.add('pause-resume');
 if(inTraining)button(panel,'Сохранить и выйти',()=>{send({kind:'trainingPause'});inTraining=false;room=sharedRoom;render();});
 if(inTraining||a>=0||admin)button(panel,'Завершить партию',()=>{
  panel.replaceChildren(node('h2','','Завершить партию?'));
  button(panel,'Отмена',()=>{overlay.remove();renderPause(g,a,admin);}).classList.add('pause-resume');
  button(panel,'Завершить',()=>send({kind:inTraining?'trainingEnd':'terminate'})).classList.add('pause-end');
 }).classList.add('pause-end');
 overlay.append(panel);$('game').append(overlay);
 panel.querySelector('button')?.focus({preventScroll:true});
}
function trainingControls(parent){
 if(!training)return;
 const g=training.room.game;
 if(g.mode==='finished')button(parent,'Ещё партия',()=>send({kind:'trainingRematch'}));
 else button(parent,g.paused?'Продолжить':'Пауза',()=>send({kind:g.paused?'trainingResume':'trainingPause'}));
 button(parent,'Сохранить и выйти',()=>{send({kind:'trainingPause'});inTraining=false;room=sharedRoom;render();});
 button(parent,'Завершить',()=>{send({kind:'trainingEnd'});});
 if(!training.debug)return;
 const speed=node('select');for(const [v,label] of [['normal','×1'],['double','×2'],['instant','Мгновенно'],['step','По шагам']]){const o=node('option','',label);o.value=v;speed.append(o);}speed.value=training.speed;speed.onchange=()=>send({kind:'trainingSpeed',speed:speed.value});parent.append(speed);
 if(training.speed==='step')button(parent,'Шаг бота',()=>send({kind:'trainingStep'}),g.paused);
 button(parent,'Отменить ход',()=>send({kind:'trainingUndo'}),!training.canUndo);
 const details=node('details','debug-panel');details.append(node('summary','','Карты и решения ботов'));
 const raw=training.details?.game;const state=raw?.mode==='penalty'?raw.state.state:raw?.state;
 const hands=state?.hands??state?.stacks??[];
 hands.forEach((h,i)=>{if(!i)return;const row=node('div','debug-hand');row.append(node('span','','Бот '+i));h.forEach(c=>row.append(card(c)));details.append(row);});
 for(const l of (training.details?.log??[]).slice(-20))details.append(node('div','history-row',l.revision+' · '+(l.actor?'Бот '+l.actor:'Вы')+' · '+l.reason));
 parent.append(details);
}

function renderAdmin(parent){
 const panel=node('section','admin-panel');panel.append(node('h3','','Участники'));
 for(const id of adminData.allowlist){
 const row=node('div','stat-row');row.append(node('span','',(names[id]||id)+' · '+id));
 if(id!==sharedRoom.creator)button(row,'Пригласить',()=>send({kind:'invite',target:id}));
 if(id!==sharedRoom.creator)button(row,'Удалить',()=>{if(confirm('Закрыть доступ игроку?'))send({kind:'access',target:id,enabled:false});});
 panel.append(row);
 }
 const form=node('form','admin-add'),input=node('input');input.placeholder='Telegram ID';input.inputMode='numeric';input.required=true;
 const add=node('button','','Добавить');add.type='submit';form.append(input,add);
 form.onsubmit=e=>{e.preventDefault();const id=input.value.trim();if(!/^[1-9][0-9]{0,15}$/.test(id))return;send({kind:'access',target:id,enabled:true});input.value='';};panel.append(form);
 panel.append(node('h3','','Рейтинг'));
 for(const format of [3,4])button(panel,'Сбросить рейтинг: '+format,()=>{if(confirm('Сбросить рейтинг и число партий текущего периода? История сохранится.'))send({kind:'reset',format});});
 panel.append(node('h3','','Результаты партий'));
 for(const g of adminData.games){const row=node('div','stat-row');row.append(node('span','',new Date(g.date).toLocaleDateString('ru-RU')+' · '+(names[g.loser]||g.loser)+' · '+g.points+' очков'));button(row,'Аннулировать',()=>{if(confirm('Аннулировать результат партии?'))send({kind:'annul',gameId:g.id});});panel.append(row);}
 parent.append(panel);
}

const notificationInputs={};
if(!offline)settings.append(node('h3','','Уведомления Telegram'));
for(const [key,label] of [['invite','Приглашения'],['start','Начало партии'],['turn','Ваш ход'],['result','Результаты']]){
 const row=node('label','stat-row'),input=node('input');input.type='checkbox';input.disabled=false;
 input.onchange=()=>send({kind:'notificationPreference',notification:key,enabled:input.checked});
 notificationInputs[key]=input;row.append(node('span','',label),input);if(!offline)settings.append(row);
}
const invitation=node('section','preferences');invitation.hidden=true;
function showInvitation(){
 invitation.replaceChildren(node('strong','','Приглашение в общую комнату'));
 if(inTraining){
 button(invitation,'Сохранить и перейти',()=>{send({kind:'trainingPause'});inTraining=false;room=sharedRoom;invitation.hidden=true;render();});
 button(invitation,'Завершить и перейти',()=>{send({kind:'trainingEnd'});invitation.hidden=true;});
 }else button(invitation,'Перейти',()=>{invitation.hidden=true;room=sharedRoom;render();});
 button(invitation,'Отклонить',()=>{invitation.hidden=true;});invitation.hidden=false;
}
settings.after(invitation);
connect();
