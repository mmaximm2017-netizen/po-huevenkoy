const {test,expect}=require('@playwright/test');
for(const viewport of [{width:393,height:740},{width:740,height:393}]){
 test('game table '+viewport.width+'x'+viewport.height,async({page})=>{
 await page.setViewportSize(viewport);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://telegram.org/**',r=>r.fulfill({body:'',contentType:'application/javascript'}));
 await page.addInitScript(()=>{
 window.Telegram={WebApp:{initData:'test',initDataUnsafe:{user:{id:1}},ready(){},expand(){}}};
 window.sent=[];window.WebSocket=class{static OPEN=1;readyState=1;constructor(){window.mockSocket=this;setTimeout(()=>this.onopen?.(),0);}send(s){window.sent.push(JSON.parse(s));}};
 });
 await page.goto('http://127.0.0.1:8080');
 await page.waitForFunction(()=>window.mockSocket?.onmessage);
 await page.evaluate(()=>window.mockSocket.onmessage({data:JSON.stringify({type:'state',room:{actor:0,creator:'1',seats:[{id:'1',online:true},{id:'2',online:true},{id:'3',online:true}],deadline:null,game:{mode:'two',revision:1,turn:0,paused:false,sizes:[3,2,2],own:[{rank:6,suit:'clubs'},{rank:9,suit:'hearts'},{rank:14,suit:'spades'}],table:[{rank:7,suit:'hearts'}],trump:'hearts',pendingDiscard:false,pendingDefeat:null,last:{actor:1,kind:'play',card:{rank:7,suit:'hearts'}}}},names:{'2':'Игрок 2','3':'Игрок 3'}})}));
 await expect(page.locator('#game')).toBeVisible();
 await expect(page.locator('#hand .card')).toHaveCount(3);
 await expect(page.locator('#status')).toHaveText('Ваш ход');
 await expect(page.locator('#status')).toBeHidden();
 await expect(page.locator('#opponents .seat.turn[data-position="0"] .avatar')).toBeVisible();
 await expect(page.locator('#opponents .seat.turn[data-position="0"] .seat-identity')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const seats=await page.locator('#opponents .seat').evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};}));
 expect(seats[0].y).toBeGreaterThan(seats[1].y);expect(seats[0].y).toBeGreaterThan(seats[2].y);expect(seats[1].x).toBeLessThan(seats[0].x);expect(seats[2].x).toBeGreaterThan(seats[0].x);
 await expect(page.locator('#hand .card img')).toHaveCount(3);
 expect(await page.locator('#hand .card img').evaluateAll(imgs=>imgs.map(i=>i.getAttribute('src')))).toEqual(['/deck/clubs-6.png','/deck/spades-14.png','/deck/hearts-9.png']);
 await expect.poll(()=>page.locator('#hand .card img').evaluateAll(imgs=>imgs.every(i=>i.complete&&i.naturalWidth>0))).toBe(true);
 await expect(page.locator('#hand .card .pip-field,#hand .card .court-figure')).toHaveCount(0);
 await expect(page.locator('#challenge')).toBeEnabled();
 await page.locator('#hand .card').nth(1).click();
 await page.locator('#cards .card').first().click();
 expect(await page.evaluate(()=>window.sent.at(-1))).toMatchObject({kind:'move',revision:1,action:{kind:'two',action:{kind:'play',index:2}}});
 const source=await page.locator('#hand .card').first().boundingBox();
 const target=await page.locator('#table').boundingBox();
 await page.mouse.move(source.x+source.width/2,source.y+source.height/2);
 await page.mouse.down();
 await page.mouse.move(target.x+target.width/2,target.y+target.height/2,{steps:12});
 await page.mouse.up();
 expect(await page.evaluate(()=>window.sent.at(-1))).toMatchObject({kind:'move',revision:1,action:{kind:'two',action:{kind:'play',index:0}}});
 await page.evaluate(()=>{const state={type:'state',room:{actor:0,creator:'1',seats:[{id:'1',online:true},{id:'2',online:true},{id:'3',online:true}],deadline:null,game:{mode:'two',revision:2,turn:0,paused:false,sizes:[3,1,2],own:[{rank:6,suit:'clubs'},{rank:9,suit:'hearts'},{rank:14,suit:'spades'}],table:[{rank:7,suit:'hearts'},{rank:8,suit:'hearts'}],trump:'hearts',pendingDiscard:false,pendingDefeat:null,last:{actor:1,kind:'play',card:{rank:8,suit:'hearts'}}}}};window.mockSocket.onmessage({data:JSON.stringify(state)});});
 await expect(page.locator('body > .table-flight')).toHaveCount(1);
 await expect(page.locator('#cards .card')).toHaveCount(1);
 await expect(page.locator('#cards .card')).toHaveCount(2);
 await expect(page.locator('body > .table-flight')).toHaveCount(0,{timeout:3000});
 expect(errors).toEqual([]);
 });
}

for(const viewport of [{width:393,height:740},{width:740,height:393}]){
 test('lobby '+viewport.width+'x'+viewport.height,async({page})=>{
 await page.setViewportSize(viewport);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://telegram.org/**',r=>r.fulfill({body:'',contentType:'application/javascript'}));
 await page.addInitScript(()=>{
 window.Telegram={WebApp:{initData:'test',initDataUnsafe:{user:{id:1}},ready(){},expand(){}}};
 window.sent=[];window.WebSocket=class{static OPEN=1;readyState=1;constructor(){window.mockSocket=this;setTimeout(()=>this.onopen?.(),0);}send(s){window.sent.push(JSON.parse(s));}};
 });
 await page.goto('http://127.0.0.1:8080');
 await page.waitForFunction(()=>window.mockSocket?.onmessage);
 await page.evaluate(()=>window.mockSocket.onmessage({data:JSON.stringify({type:'state',room:{actor:0,creator:'1',seats:[{id:'1',online:true},{id:'2',online:false},{id:'bot-0',bot:true}],game:null},names:{'2':'Друг'}})}));
 await expect(page.locator('#lobby')).toBeVisible();
 await expect(page.locator('.lobby-member')).toHaveCount(0);
 await page.getByRole('button',{name:'Играть с друзьями',exact:true}).click();
 await expect(page.locator('.lobby-member')).toHaveCount(3);
 await page.getByRole('button',{name:'← Назад',exact:true}).click();
 await expect(page.locator('.lobby-member')).toHaveCount(0);
 await page.getByRole('button',{name:'Играть с друзьями',exact:true}).click();
 await expect(page.locator('.member-state.ready')).toHaveCount(2);
 await expect(page.locator('.logo-fan span')).toHaveCount(4);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.getByRole('button',{name:'60 сек',exact:true}).click();
 await expect(page.getByRole('button',{name:'Начать партию',exact:true})).toBeDisabled();
 await page.evaluate(()=>window.mockSocket.onmessage({data:JSON.stringify({type:'state',room:{actor:0,creator:'1',seats:[{id:'1',online:true},{id:'2',online:true},{id:'bot-0',bot:true}],game:null}})}));
 await page.getByRole('button',{name:'60 сек',exact:true}).click();
 await page.getByRole('button',{name:'Начать партию',exact:true}).click();
 expect(await page.evaluate(()=>window.sent.at(-1))).toMatchObject({kind:'start',timer:60});
 expect(errors).toEqual([]);
 });
}

test('accusation verdict and final gift animation',async({page})=>{
 await page.setViewportSize({width:393,height:740});
 await page.route('https://telegram.org/**',r=>r.fulfill({body:'',contentType:'application/javascript'}));
 await page.addInitScript(()=>{window.Telegram={WebApp:{initData:'test',initDataUnsafe:{user:{id:1}},ready(){},expand(){}}};window.WebSocket=class{static OPEN=1;readyState=1;constructor(){window.mockSocket=this;}send(){}};});
 await page.goto('http://127.0.0.1:8080');
 await page.waitForFunction(()=>window.mockSocket?.onmessage);
 await page.evaluate(()=>{window.pushGame=game=>window.mockSocket.onmessage({data:JSON.stringify({type:'state',room:{actor:0,creator:'1',seats:[{id:'1',online:true},{id:'2',bot:true},{id:'3',bot:true}],game}})});window.pushGame({mode:'one',revision:1,turn:1,sizes:[1,1,1],tops:[{rank:6,suit:'clubs'},{rank:7,suit:'clubs'},{rank:8,suit:'clubs'}],deckCount:20,held:null});});
 await expect(page.locator('#game')).toBeVisible();
 await page.evaluate(()=>window.pushGame({mode:'penalty',phase:1,revision:2,offender:1,accuser:2,accused:1,correct:true,reason:'Взял карту из колоды, хотя мог переложить свою',accusationUntil:Date.now()+3000,awaiting:[2],own:[],sizes:[1,2,1],tops:[{rank:6,suit:'clubs'},{rank:7,suit:'clubs'},{rank:8,suit:'clubs'}]}));
 await expect(page.locator('.accusation-panel')).toContainText('Роналдиньо → Зидан');
 await expect(page.locator('.accusation-panel')).toContainText('Обвинение подтверждено');
 await expect(page.locator('.accusation-panel')).toContainText('Взял карту из колоды');
 await expect(page.locator('.accusation-arrow')).toHaveCount(1);
 await expect(page.locator('.accusation-panel')).toHaveCount(0,{timeout:5000});
 await page.evaluate(()=>window.pushGame({mode:'one',revision:3,turn:2,sizes:[1,3,0],tops:[{rank:6,suit:'clubs'},{rank:7,suit:'clubs'},null],deckCount:20,held:null,publicGift:{actor:2,offender:1,card:{rank:8,suit:'clubs'},revision:3}}));
 await expect(page.locator('body > .table-flight')).toHaveCount(1);
 await expect(page.locator('body > .table-flight')).toHaveCount(0);
 await expect(page.locator('#status')).toHaveText('Ход: Роналдиньо');
});

for(const viewport of [{width:360,height:640},{width:393,height:740}]){
 test('four player compact table '+viewport.width,async({page})=>{
 await page.setViewportSize(viewport);
 await page.route('https://telegram.org/**',r=>r.fulfill({body:'',contentType:'application/javascript'}));
 await page.addInitScript(()=>{window.Telegram={WebApp:{initData:'test',initDataUnsafe:{user:{id:1}},ready(){},expand(){}}};window.WebSocket=class{static OPEN=1;readyState=1;constructor(){window.mockSocket=this;}send(){}};});
 await page.goto('http://127.0.0.1:8080');
 await page.waitForFunction(()=>window.mockSocket?.onmessage);
 await page.evaluate(()=>window.mockSocket.onmessage({data:JSON.stringify({type:'state',room:{actor:0,creator:'1',seats:[{id:'1',online:true},{id:'bot-1',bot:true},{id:'bot-2',bot:true},{id:'bot-3',bot:true}],game:{mode:'one',revision:1,turn:0,sizes:[1,1,1,1],tops:[{rank:6,suit:'clubs'},{rank:7,suit:'clubs'},{rank:8,suit:'clubs'},{rank:9,suit:'clubs'}],deckCount:31,held:{source:'deck',card:{rank:10,suit:'hearts'},actor:0}}}})}));
 await expect(page.locator('#opponents .seat')).toHaveCount(4);
 await expect(page.locator('#status')).toHaveText('Ваш ход');
 await expect(page.locator('#opponents .seat-identity')).toHaveCount(4);
 const layout=await page.evaluate(()=>{const rect=e=>e.getBoundingClientRect();const cards=[...document.querySelectorAll('#opponents .card,#table .card')].map(rect);const game=rect(document.querySelector('#game'));const status=rect(document.querySelector('#status'));return {horizontal:document.documentElement.scrollWidth<=innerWidth,vertical:document.documentElement.scrollHeight<=innerHeight+2,statusTop:status.top-game.top<24,overlaps:cards.some((a,i)=>cards.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1))};});
 expect(layout).toEqual({horizontal:true,vertical:true,statusTop:true,overlaps:false});
 const widths=await page.locator('#opponents .seat > .card').evaluateAll(cards=>cards.map(c=>c.getBoundingClientRect().width));
 expect(widths).toHaveLength(4);for(const width of widths)expect(width).toBeGreaterThanOrEqual(viewport.width*0.17);
 });
}

test('opening deal, two-sided draw and motion preference',async({page})=>{
 await page.setViewportSize({width:393,height:740});
 await page.route('https://telegram.org/**',r=>r.fulfill({body:'',contentType:'application/javascript'}));
 await page.addInitScript(()=>{
  window.Telegram={WebApp:{initData:'test',initDataUnsafe:{user:{id:1}},ready(){},expand(){}}};
  window.WebSocket=class{static OPEN=1;readyState=1;constructor(){window.mockSocket=this;}send(){}};
 });
 await page.goto('http://127.0.0.1:8080');
 await page.waitForFunction(()=>window.mockSocket?.onmessage);
 await page.evaluate(()=>{
  const seats=[{id:'1',online:true},{id:'2',bot:true},{id:'3',bot:true},{id:'4',bot:true}];
  window.pushGame=game=>window.mockSocket.onmessage({data:JSON.stringify({type:'state',room:{actor:0,creator:'1',seats,game}})});
  window.startState={mode:'one',revision:0,turn:0,paused:false,sizes:[1,1,1,1],tops:[6,7,8,9].map(rank=>({rank,suit:'clubs'})),deckCount:32,held:null,last:null,finalRecipient:null};
  window.pushGame(null);window.pushGame(window.startState);
 });
 const flights=page.locator('body > .table-flight');
 await expect(flights).toHaveCount(4);
 await expect(flights).toHaveCount(0);
 await expect(page.locator('#opponents .card:visible')).toHaveCount(4);
 await page.evaluate(()=>{
  const card={rank:12,suit:'hearts'};
  window.pushGame({...window.startState,revision:1,held:{card,source:'deck'},deckCount:31,last:{kind:'draw',actor:0,card}});
 });
 await expect(page.locator('.table-flight > .card.back')).toHaveCount(1);
 await expect(page.locator('#cards .original-face')).toHaveCount(1);
 await expect(flights).toHaveCount(0);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(()=>window.pushGame({...window.startState,revision:2,last:{kind:'place',actor:0,target:0,card:{rank:12,suit:'hearts'}}}));
 await expect(page.locator('#cards .original-face')).toHaveCount(0);
 await expect(flights).toHaveCount(0);
 await expect(page.locator('#game.animating')).toHaveCount(0);
});
