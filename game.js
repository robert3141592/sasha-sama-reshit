'use strict';
const $=id=>document.getElementById(id), canvas=$('game'),ctx=canvas.getContext('2d');
const storage={get(k,f){try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const roses={x:150,y:1188,letter:'Любимая Саша, ты это видишь, если еще раз играла, я знал что тебе будет приятно, увидеть что то новенькое, наслаждайся)',reference:'Леди и Бродяга - 0:47:30'};
const savedWalk=storage.get('sasha-save',null);
let returnVisit=storage.get('sasha-walk-started',false)===true || savedWalk!==null;
let state=new GameState(CONFIG,savedWalk??{}),settings=Object.assign({music:true,volume:.35,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches},storage.get('sasha-settings',{}));
const audio=$('musicAudio');audio.volume=settings.volume;
let musicAvailable=true,audioReady=false,started=false,paused=false,modal=true,dialog=null,onDialogEnd=null,typing=0,dialogIndex=0,last=0,t=0,camera=0,moving=false,dir=1,toastUntil=0,hugUntil=0,hugCallback=null,celebrateUntil=0,saveTime=0;
let viewH=600,near=null,keys=new Set(),touches=new Map(),lastFocus=null;
function save(){storage.set('sasha-save',state.save())}function saveSettings(){storage.set('sasha-settings',settings)}
audio.src=CONFIG.music;audio.loop=true;audio.preload='auto';
function updateMusicUI(){const b=$('musicToggle');if(!b)return;b.hidden=!musicAvailable;b.textContent=!started?(settings.music?'♫ Музыка после «Начать»':'♫ Музыка выключена'):audio.paused?'♫ Включить музыку':'♫ Выключить музыку';b.setAttribute('aria-pressed',String(!audio.paused))}
function playMusic(fromStart=false){if(!started||paused||document.hidden||!settings.music||!musicAvailable)return;if(fromStart){try{audio.currentTime=0}catch{}}audio.play().catch(()=>updateMusicUI())}
function toggleMusic(){settings.music=!settings.music;saveSettings();if(settings.music)playMusic();else audio.pause();updateMusicUI()}
audio.addEventListener('playing',updateMusicUI);audio.addEventListener('pause',updateMusicUI);audio.addEventListener('error',()=>{musicAvailable=false;updateMusicUI()});
function clearInput(){keys.clear();touches.clear();moving=false}
function showPanel(html){clearInput();modal=true;lastFocus=document.activeElement;$('overlay').hidden=false;$('panel').innerHTML=html;requestAnimationFrame(()=>{updateMusicUI();const b=$('panel').querySelector('button:not([hidden]):not(:disabled),input:not(:disabled)');b?.focus({preventScroll:true})})}
function closePanel(){modal=false;$('overlay').hidden=true;lastFocus?.focus?.({preventScroll:true})}
function announce(text){$('toast').textContent=text;toastUntil=t+4}
function intro(){showPanel(`<div class="eyebrow">ОТ РОБЕРТА · ДЛЯ САШИ</div><canvas id="introArt" class="intro-art" width="400" height="155"></canvas><h1 id="panelTitle">Саша<br>сама решит</h1><p>${CONFIG.subtitle}</p><p class="tiny">Вечерний сад, девять гранатов<br>и один человек, который тебя ждёт.</p><button id="start" class="primary">${state.collected.size?'Продолжить прогулку':'Начать'} <span aria-hidden="true">↗</span></button><p class="tiny">3–5 минут · без спешки · со всей любовью</p>`);drawIntro();pixelHeading($('panelTitle'),['САША','САМА РЕШИТ'],4);$('start').onclick=()=>{storage.set('sasha-walk-started',true);started=true;paused=false;settings.music=true;if(settings.volume===0){settings.volume=.35;audio.volume=.35}closePanel();playMusic(true);announce(state.collected.size?'Сад помнит твою прогулку':'Подойди к Роберту у зеркала. Кнопка ✧ — поговорить.')}}
function showSettings(){showPanel(`<div class="eyebrow">КАК ТЕБЕ УДОБНО</div><h2 id="panelTitle">Настроение сада</h2><button id="musicToggle" class="secondary" ${musicAvailable?'':'disabled'}>${musicAvailable?(settings.music?'♫ Музыка включена':'♫ Включить музыку'):'Тихий сад · без музыки'}</button><label class="setting">Громкость<input id="volume" type="range" min="0" max="1" step="0.01" value="${settings.volume}" aria-label="Громкость музыки"></label><label class="setting">Меньше анимации<input id="reduce" type="checkbox" ${settings.reduced?'checked':''}></label><p class="tiny">Стрелки или WASD — идти.<br>E / пробел — взаимодействовать.<br>Нажми на диалог, чтобы сразу прочитать текст.</p><button id="settingsClose" class="primary">Вернуться</button>`);$('musicToggle').onclick=toggleMusic;$('volume').oninput=e=>{settings.volume=+e.target.value;audio.volume=settings.volume;saveSettings()};$('reduce').onchange=e=>{settings.reduced=e.target.checked;saveSettings()};$('settingsClose').onclick=()=>{if(!started)intro();else if(paused)pauseMenu();else closePanel()};updateMusicUI()}
function pauseMenu(){showPanel('<div class="eyebrow">Я ПОДОЖДУ</div><h2 id="panelTitle">Наш маленький<br>перерыв</h2><p>Сад никуда не торопится.</p><button id="resume" class="primary">Продолжить</button>');$('resume').onclick=()=>{paused=false;closePanel();playMusic()}}
function pause(){if(!started)return;paused=true;audio.pause();clearInput();save();pauseMenu()}
function talk(lines,cb){clearInput();dialog=lines;dialogIndex=0;typing=0;onDialogEnd=cb;$('dialog').hidden=false;renderDialog()}
function renderDialog(){if(!dialog)return;const [who,line]=dialog[dialogIndex];$('speaker').textContent=who||'Вечерний сад';$('dialogText').textContent=line.slice(0,Math.floor(typing));$('nextDialog').textContent=typing<line.length?'Прочитать сразу':'Дальше ↗'}
function advanceDialog(){if(!dialog)return;const line=dialog[dialogIndex][1];if(typing<line.length){typing=line.length;renderDialog();return}if(++dialogIndex<dialog.length){typing=settings.reduced?dialog[dialogIndex][1].length:0;renderDialog()}else{dialog=null;$('dialog').hidden=true;const cb=onDialogEnd;onDialogEnd=null;cb?.()}}
$('nextDialog').onclick=advanceDialog;$('dialogText').onclick=advanceDialog;
function hairGame(){let done=new Set(),startPoint=null;showPanel('<div class="eyebrow">ПАРИКМАХЕРСКАЯ САШИ</div><h2 id="panelTitle">Последний штрих</h2><p>Проведи расчёской: вниз, вправо, влево.<br>Или просто нажми на каждую стрелку.</p><div class="comb-board" id="comb"><span aria-hidden="true">♜</span><br><button data-comb="down" aria-label="Расчесать вниз">↓</button><button data-comb="right" aria-label="Расчесать вправо">→</button><button data-comb="left" aria-label="Расчесать влево">←</button></div><p id="combStatus" role="status">0 из 3 движений</p><button id="combBack" class="secondary">Закончить позже</button>');const mark=d=>{if(done.has(d))return;done.add(d);document.querySelector(`[data-comb="${d}"]`).classList.add('done');$('combStatus').textContent=`${done.size} из 3 движений`;if(done.size===3){state.hair=true;state.neat=true;save();closePanel();celebrateUntil=t+2;talk(CONFIG.dialogues.hairDone,()=>announce('У зеркала появился гранат — красный фрукт с коронкой.'))}};document.querySelectorAll('[data-comb]').forEach(b=>b.onclick=()=>mark(b.dataset.comb));$('comb').onpointerdown=e=>{startPoint={x:e.clientX,y:e.clientY};$('comb').setPointerCapture(e.pointerId)};$('comb').onpointerup=e=>{if(!startPoint)return;const dx=e.clientX-startPoint.x,dy=e.clientY-startPoint.y;if(Math.hypot(dx,dy)>24)mark(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':'down');startPoint=null};$('combBack').onclick=closePanel}
function chooseRoute(){showPanel('<div class="eyebrow">ЗДЕСЬ НЕТ НЕПРАВИЛЬНЫХ ПОВОРОТОВ</div><h2 id="panelTitle">Куда пойдём?</h2><p>Обе дорожки открыты и встретятся дальше.<br>На каждой спрятан гранат.</p><div class="routes"><button id="pretty">Красивой дорогой ↖</button><button id="own">Моей дорогой ↗</button></div>');['pretty','own'].forEach(r=>$(r).onclick=()=>{closePanel();talk(CONFIG.dialogues.route,()=>announce(r==='pretty'?'Красивая дорога — слева от пруда.':'Твоя дорога — справа от пруда.'))})}
function hug(){if(state.collected.size<9)return;state.finished=true;save();closePanel();clearInput();hugUntil=t+(settings.reduced?.7:2.6);hugCallback=letter;announce('Вот ты и здесь. ♥')}
function letter(){showPanel('<div class="eyebrow">ДЕВЯТЬ ГРАНАТОВ. ОДНО ЧУВСТВО.</div><h2 id="panelTitle">Тебе, Саш ♥</h2><p id="letter" class="letter"></p><button id="moreHug" class="primary">Ещё немного обнять</button><button id="walk" class="secondary">Погулять ещё</button><button id="restart" class="secondary">Начать сначала</button>');$('letter').textContent=CONFIG.letter;$('moreHug').onclick=hug;$('walk').onclick=()=>{closePanel();state.x=190;state.y=1990;save()};$('restart').onclick=()=>{showPanel('<h2 id="panelTitle">С самого начала?</h2><p>Собранные гранаты и задания начнутся заново.</p><button id="confirmReset" class="primary">Да, начать сначала</button><button id="cancelReset" class="secondary">Оставить нашу прогулку</button>');$('confirmReset').onclick=()=>{returnVisit=true;state=new GameState(CONFIG);save();closePanel();settings.music=true;playMusic(true);announce('Ещё одна наша прогулка.');};$('cancelReset').onclick=letter}}
function roseLetter(){
 showPanel('<div class="eyebrow">ПИСЬМО В БЕЛЫХ РОЗАХ</div><h2 id="panelTitle">Любимой Саше</h2><p id="roseLetter" class="letter"></p><p id="roseReference"></p><button id="roseClose" class="primary">Вернуться в сад</button>');
 $('roseLetter').textContent=roses.letter;
 $('roseReference').textContent=roses.reference;
 $('roseClose').onclick=closePanel;
}
function nearest(){const candidates=[];const add=(o,kind,label,index)=>{const d=Math.hypot(state.x-o.x,state.y-o.y);if(d<65)candidates.push({...o,kind,label,index,d})};CONFIG.fruits.filter(f=>!state.collected.has(f.id)&&state.unlocked(f)).forEach(f=>add(f,'fruit','Взять гранат'));if(state.zone===0)add(CONFIG.objects.salon,'hair',state.hair?'Сменить причёску':'Причесать Роберта');if(returnVisit)add(roses,'roses','Открыть письмо в розах');add(CONFIG.objects.sign,'sign','Куда пойдём?');CONFIG.objects.lamps.forEach((o,i)=>add(o,'lamp',state.lamps[i]?'Огонёк горит':'Зажечь огонёк',i));add(CONFIG.objects.pants,'pants','Рассмотреть брюки');add(CONFIG.objects.robert,'robert',state.collected.size===9?'Обнять':'Поговорить');return candidates.sort((a,b)=>a.d-b.d)[0]||null}
function interact(){if(!started||paused||modal||hugUntil>t)return;if(dialog){advanceDialog();return}near=nearest();if(!near){announce('Подойди к фрукту или предмету с огоньком ✧.');return}switch(near.kind){case'fruit':if(state.collect(near.id)){save();announce(`Гранат ${state.collected.size} из 9 ♥`)}break;case'hair':if(state.hair){state.neat=!state.neat;save();announce(state.neat?'Твой нердик. ♥':'Снова немного растрёпанный.')}else talk(CONFIG.dialogues.hair,hairGame);break;case'sign':chooseRoute();break;case'lamp':if(!state.lamps[near.index]){state.lamps[near.index]=true;save();announce(state.lamps.every(Boolean)?'Два огонька зажглись. У арки появился гранат.':'Один огонёк горит. Зажги второй на другой стороне.')}break;case'pants':state.secret=true;save();talk(CONFIG.dialogues.secret);celebrateUntil=t+3;break;case'roses':roseLetter();break;case'robert':if(state.collected.size===9)hug();else talk([['Роберт','Я здесь. Собери все девять гранатов — и приходи обниматься.']]);}}
$('interact').onpointerdown=e=>{e.preventDefault();interact()};$('interact').onclick=e=>{if(e.detail===0)interact()};
document.querySelectorAll('[data-dir]').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touches.set(e.pointerId,b.dataset.dir)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{touches.delete(e.pointerId)}});
const map={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right'};
document.addEventListener('keydown',e=>{if(e.target.matches('input'))return;if(map[e.code]&&!modal){e.preventDefault();keys.add(map[e.code])}if((e.code==='KeyE'||e.code==='Space')&&!modal){e.preventDefault();if(!e.repeat)interact()}if(e.code==='Escape'&&!modal)pause()});document.addEventListener('keyup',e=>keys.delete(map[e.code]));
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});window.addEventListener('blur',clearInput);window.addEventListener('pagehide',()=>{if(started)pause();else{save();clearInput()}});window.addEventListener('pageshow',e=>{if(e.persisted&&started)pause()});$('pauseButton').onclick=pause;$('settingsButton').onclick=showSettings;
document.addEventListener('contextmenu',e=>{if(e.target.closest('#controls,canvas'))e.preventDefault()});
// A small local palette, drawn on an integer grid. No personal photos are shipped.
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
function pixelFruit(x,y,s=1){ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(s,s);rect(-8,-6,16,15,'#ad3c55');rect(-6,-9,12,4,'#c75665');rect(-6,9,12,3,'#692f44');rect(-9,-3,3,9,'#813448');rect(-4,-5,3,5,'#f39a89');rect(-5,-14,2,6,'#e5ac75');rect(-1,-13,2,6,'#e5ac75');rect(3,-14,2,6,'#e5ac75');rect(-4,-9,8,2,'#e5ac75');ctx.restore()}
function sprite(x,y,who,walk=false,neat=false,smile=false,scale=3){const c=CONFIG.characters[who],step=walk&&!settings.reduced?Math.sin(t*11):0;ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(scale,scale);ctx.fillStyle='#081a2560';ctx.fillRect(-7,0,14,3);const bob=walk?(Math.abs(step)>.6?-1:0):(!settings.reduced&&Math.sin(t*2)>0.8?-1:0);ctx.translate(0,bob);rect(-5,-10,4,9+Math.round(step),'#232c3e');rect(1,-10,4,9-Math.round(step),'#232c3e');if(who==='sasha'){rect(-6,-10,6,8,c.pants);rect(0,-10,6,8,c.pants)}rect(-6,-2+Math.round(step),5,3,who==='robert'?'#e2e3d3':'#c2b4ad');rect(1,-2-Math.round(step),5,3,who==='robert'?'#e2e3d3':'#c2b4ad');rect(-6,-19,12,10,c.shirt);rect(-8,-17,3,7,c.shirt);rect(5,-17,3,7,c.shirt);rect(-8,-11,3,3,c.skin);rect(5,-11,3,3,c.skin);rect(-4,-27,8,9,c.skin);if(who==='sasha'){rect(-6,-29,12,5,c.hair);rect(-7,-26,4,15,c.hair);rect(4,-26,4,15,c.hair);rect(-5,-30,10,3,c.hair);rect(3,-28,3,7,c.hair)}else{rect(-5,-29,11,5,c.hair);rect(-6,-27,3,5,c.hair);if(!neat){rect(-4,-32,8,4,c.hair);rect(2,-31,5,3,c.hair);rect(-6,-30,3,4,c.hair)}else{rect(-5,-30,11,2,'#45404b');rect(0,-29,5,1,'#727077')}}rect(-3,-24,1,2,'#2b2831');rect(2,-24,1,2,'#2b2831');rect(-1,-20,smile?4:2,1,'#9f5664');if(smile)rect(0,-19,2,1,'#9f5664');ctx.restore()}
function flower(x,y,c){rect(x,y,2,9,'#5c8d6b');rect(x-4,y-3,9,4,c);rect(x-1,y-6,3,9,c);rect(x,y-2,2,2,'#f6d88e')}
function roseBouquet(x,y){
 ctx.save();ctx.translate(x,y);
 rect(-17,1,34,4,'#102b31');
 for(const [a,b] of [[-13,-15],[-7,-23],[2,-26],[12,-22],[16,-14],[-1,-14],[8,-13]]){
   rect(a,b+2,2,Math.max(3,-b-4),'#628469');
   rect(a-3,b+6,5,3,'#496853');
   rect(a-5,b-3,10,7,'#c7c9bd');
   rect(a-3,b-5,6,9,'#eee9d9');
   rect(a-4,b-3,7,3,'#fffaf0');
   rect(a+1,b-2,3,2,'#d7cdb8');
 }
 rect(-14,-10,28,5,'#c09ba6');rect(-10,-5,20,5,'#e1b4b8');rect(-5,0,10,4,'#b88394');
 rect(-12,-7,7,3,'#f2d3cb');rect(-7,-3,4,4,'#f2d3cb');rect(3,-2,7,3,'#875967');
 rect(7,-14,12,8,'#b19070');rect(8,-13,10,6,'#fae6c6');rect(11,-11,4,2,'#b05a72');
 ctx.restore();
}
function glow(x,y,r,c){if(settings.reduced)return;let g=ctx.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,c);g.addColorStop(1,'#eeb96900');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)}
function lamp(x,y,lit=true){rect(x-3,y-31,6,32,'#28333c');rect(x-8,y-42,16,14,'#47515a');rect(x-5,y-39,10,9,lit?'#f4d298':'#6b7371');rect(x-10,y-45,20,4,'#303943');if(lit)glow(x,y-34,65,'#eeb96938')}
function tree(x,y){rect(x-5,y-40,10,42,'#4e4545');rect(x-25,y-76,50,36,'#244b48');rect(x-35,y-65,70,25,'#28564d');rect(x-22,y-87,44,20,'#326251');rect(x-14,y-78,30,8,'#3e7058');rect(x-30,y-46,60,10,'#1b3f3e')}
function bench(x,y){rect(x-39,y-23,78,8,'#ab8067');rect(x-39,y-11,78,10,'#bb9570');rect(x-33,y,5,12,'#344249');rect(x+27,y,5,12,'#344249')}
function label(text,x,y,color='#f1ddbc'){ctx.font='11px monospace';ctx.textAlign='center';ctx.fillStyle='#0b1d26b8';ctx.fillRect(x-ctx.measureText(text).width/2-7,y-12,ctx.measureText(text).width+14,20);ctx.fillStyle=color;ctx.fillText(text,x,y+2)}
function drawWorld(){ctx.imageSmoothingEnabled=false;rect(0,0,480,2160,'#1c3b3c');for(let i=0;i<800;i++){let x=(i*137+31)%480,y=(i*223+71)%2160;rect(x,y,2+(i%3),2,i%3?'#294a43':'#36584b')} // hand-laid paths, then small stone seams
 rect(195,120,90,560,'#877a6d');rect(83,186,155,50,'#877a6d');rect(241,329,117,55,'#877a6d');rect(242,493,150,49,'#877a6d');rect(195,665,90,225,'#877a6d');rect(72,845,170,45,'#877a6d');rect(240,845,168,45,'#877a6d');rect(72,850,58,390,'#877a6d');rect(350,850,58,390,'#877a6d');rect(74,1220,334,55,'#877a6d');rect(195,1240,90,700,'#877a6d');rect(83,1485,157,42,'#877a6d');rect(238,1738,157,44,'#877a6d');rect(85,1610,310,45,'#877a6d');rect(85,1630,42,170,'#877a6d');rect(195,1940,90,160,'#a18a79');
 for(let i=0;i<300;i++){let x=(i*89)%480,y=(i*127)%2160;if((x>200&&x<280)||(y>845&&y<880)||(y>1220&&y<1270))rect(x,y,12,2,'#b19b7b44')}
 // Garden walls and hedges
 for(let y=100;y<2140;y+=28){rect(4,y,20,24,'#284d45');rect(456,y,20,24,'#284d45');rect(8,y,13,5,'#47705a');rect(459,y,13,5,'#47705a')}
 for(const yy of [685,1385,1950]){rect(25,yy,168,14,'#315b4b');rect(286,yy,170,14,'#315b4b');rect(25,yy,168,4,'#5d8160');rect(286,yy,170,4,'#5d8160')}
 rect(180,1900,9,65,'#b8997e');rect(291,1900,9,65,'#b8997e');rect(180,1895,120,9,'#d2b092');for(let i=0;i<6;i++)flower(187+i*20,1896,i%2?'#e4b0b4':'#d0ac91');
 // warm little home and mirror
 rect(75,78,330,81,'#44454c');rect(67,69,346,20,'#6b5261');rect(85,87,310,5,'#96747a');for(let x of [111,308]){rect(x,106,53,40,'#e3ae7c');rect(x+24,106,5,40,'#65505b');rect(x,124,53,4,'#65505b');glow(x+26,128,100,'#f3bb7f28')}
 rect(297,226,65,67,'#c0a983');rect(303,232,53,55,'#718d91');rect(308,237,7,39,'#aec7c0');rect(325,237,23,4,'#9db7b2');rect(313,294,38,37,'#8a6060');rect(316,328,6,15,'#4c4247');rect(342,328,6,15,'#4c4247');
 // pond between the two actual routes
 rect(177,886,126,288,'#8b8b77');rect(183,892,114,276,'#294f61');rect(191,905,98,245,'#315e6e');for(let i=0;i<12;i++){let yy=925+i*18;rect(200+(i%3)*12,yy,26,2,'#6b9b9c');if(!settings.reduced)rect(248+Math.sin(t+i)*6,yy+8,17,2,'#57888c')}for(let yy of [962,1094]){rect(218,yy,15,7,'#568573');flower(225,yy,'#d9a4ac')}
 bench(77,1125);bench(402,1130);label('КРАСИВОЙ',100,916);label('МОЕЙ',380,916);rect(236,758,7,41,'#6e5c4e');rect(192,753,95,23,'#bb9470');label('Куда пойдём?',240,767,'#fff1cf');
 // flower beds, trees and tiny lanterns
 for(const [x,y] of [[55,240],[415,395],[58,590],[426,655],[47,850],[433,1340],[48,1470],[425,1530],[420,1880],[60,1990],[420,2090]])tree(x,y);
 for(let i=0;i<96;i++){const y=180+(i*71)%1890,x=i%2?42+(i*17)%30:410+(i*23)%30;flower(x,y,['#d8a1ad','#c7b980','#a99cbd'][i%3])}
 for(const y of [195,585,810,1315,1475,1890,2055]){lamp(164,y);lamp(316,y)}
 CONFIG.objects.lamps.forEach((o,i)=>lamp(o.x,o.y,state.lamps[i]));bench(240,2070);
 if(returnVisit)roseBouquet(roses.x,roses.y);
 // little folded trousers: always a clothed, comic scene
 rect(70,1780,38,20,'#ac8b73');rect(74,1775,30,8,'#777a88');rect(78,1770,24,6,'#9696a0');rect(87,1776,2,6,'#4b5265');
 for(const [y,n] of [[691,3],[1391,6],[1956,9]])if(state.collected.size<n){rect(194,y-8,91,12,'#725561');rect(194,y-8,91,3,'#c18d92');label(`${n} ${n===3?'граната':'гранатов'} ♥`,240,y-20)}
 CONFIG.fruits.filter(f=>!state.collected.has(f.id)&&state.unlocked(f)).forEach(f=>{let bob=settings.reduced?0:Math.sin(t*2+f.y)*2;glow(f.x,f.y,29,'#f5c48435');pixelFruit(f.x,f.y+bob,1.3)});
 if(state.zone===0)sprite(330,322,'robert',false,state.neat,true);sprite(240,2020,'robert',false,state.neat,state.secret||state.finished);
 if(hugUntil>t){sprite(229,2015,'sasha',false,false,true);sprite(252,2015,'robert',false,state.neat,true);rect(233,1964,26,7,'#e8e2cf');if(!settings.reduced)for(let i=0;i<12;i++){let a=t*1.3+i*6.28/12;rect(240+Math.cos(a)*65,1975+Math.sin(a)*45,4,4,'#f5d295')}}else sprite(state.x,state.y,'sasha',moving,false,celebrateUntil>t);
 if(near&&!dialog&&!modal){label(near.kind==='fruit'?'✧ гранат':'✧',near.x,near.y-(near.kind==='roses'?43:99),'#ffddb1')}
 if(!settings.reduced)for(let i=0;i<22;i++){let y=(i*101+Math.sin(t*.5+i)*17)%2160,x=40+(i*83)%400+Math.sin(t+i)*9;rect(x,y,2,2,`rgba(247,216,144,${.25+Math.sin(t+i)*.2})`)}
}
function resize(){const r=canvas.getBoundingClientRect();canvas.width=480;canvas.height=Math.max(180,Math.round(r.height/r.width*480));viewH=canvas.height;ctx.imageSmoothingEnabled=false}new ResizeObserver(resize).observe(canvas);
function drawIntro(){const c=$('introArt'),ic=c.getContext('2d');ic.fillStyle='#1d3d40';ic.fillRect(0,0,400,155);ic.fillStyle='#8c8170';ic.fillRect(0,113,400,42);for(let i=0;i<30;i++){ic.fillStyle=['#396052','#d2a4a9','#b3aa7a'][i%3];ic.fillRect((i*67)%400,40+(i*31)%70,4,5)}ic.fillStyle='#edd094';for(let x of [40,350]){ic.fillRect(x,36,3,85);ic.fillRect(x-5,30,13,15)}ctx.save();ctx.setTransform(1,0,0,1,0,0);sprite(190,120,'sasha');sprite(240,120,'robert',false,state.neat,true);ic.drawImage(canvas,140,20,150,120,145,16,150,120);ctx.restore();
}
function frame(now){const dt=Math.min((now-last)/1000||0,.035);last=now;if(!paused&&!document.hidden)t+=dt;
 if(started&&!paused&&!modal&&!dialog&&hugUntil<=t){const dirs=new Set([...keys,...touches.values()]);let dx=Number(dirs.has('right'))-Number(dirs.has('left')),dy=Number(dirs.has('down'))-Number(dirs.has('up'));moving=!!(dx||dy);state.move(dx,dy,dt);if(dx)dir=dx;near=nearest();if(state.zone===1&&state.y>940&&state.y<1160){let route=state.x<175?'pretty':state.x>305?'own':null;if(route&&!state.routes.includes(route)){state.routes.push(route);save();talk(CONFIG.dialogues[route])}}if(t-saveTime>2){saveTime=t;save()}}
 else moving=false;
 if(dialog&&!paused&&!modal){typing+=dt*(settings.reduced?10000:42);renderDialog()}
 if(hugCallback&&t>=hugUntil){let cb=hugCallback;hugCallback=null;cb()}
 if(toastUntil<t)$('toast').textContent='';
 $('count').textContent=state.collected.size;$('zoneTitle').textContent=`0${state.zone+1} · ${CONFIG.zones[state.zone]}`;
 $('quest').textContent=state.zone===0?(state.hair?'Собери три граната и иди по дорожке вниз':'Два граната в саду. Третий — за причёску Роберта.'):state.zone===1?'На каждой дорожке есть гранат. Третий — у выхода.':state.collected.size===9?'Все девять! Роберт ждёт за аркой внизу.':'Зажги два огонька ✧ и собери гранаты во дворике.';
 $('actionHint').textContent=dialog?'Продолжить разговор':near?.label||'Подойди поближе';$('interact').querySelector('span').textContent=near?.kind==='robert'&&state.collected.size===9?'Обнять':near?.kind==='roses'?'Письмо':'Действие';
 let target=Math.max(0,Math.min(2160-viewH,state.y-viewH*.55));camera=settings.reduced?target:camera+(target-camera)*Math.min(1,dt*9);ctx.setTransform(1,0,0,1,0,-Math.round(camera));ctx.clearRect(0,camera,480,viewH);drawWorld();requestAnimationFrame(frame)}
// Original 5×7 Cyrillic lettering, rendered without a network font.
function pixelHeading(el,lines,s){const letters={
 'С':['01111','10000','10000','10000','10000','10000','01111'],
 'А':['01110','10001','10001','11111','10001','10001','10001'],
 'Ш':['10101','10101','10101','10101','10101','10101','11111'],
 'М':['10001','11011','10101','10101','10001','10001','10001'],
 'Р':['11110','10001','10001','11110','10000','10000','10000'],
 'Е':['11111','10000','10000','11110','10000','10000','11111'],
 'И':['10001','10001','10011','10101','11001','10001','10001'],
 'Т':['11111','00100','00100','00100','00100','00100','00100']};if(lines.some(l=>[...l].some(ch=>ch!==' '&&!letters[ch])))return;const c=document.createElement('canvas');c.width=(Math.max(...lines.map(l=>l.length))*6-1)*s;c.height=(lines.length*11-4)*s;c.style.cssText='max-width:100%;height:auto;image-rendering:pixelated';c.setAttribute('aria-hidden','true');const g=c.getContext('2d');g.fillStyle='#f5d6ca';lines.forEach((line,j)=>[...line].forEach((ch,i)=>(letters[ch]||[]).forEach((row,y)=>[...row].forEach((px,x)=>{if(px==='1')g.fillRect((i*6+x)*s,(j*11+y)*s,s,s)}))));el.setAttribute('aria-label',el.textContent);el.replaceChildren(c)}
document.title=CONFIG.title+' · от '+CONFIG.characters.robert.name;document.querySelector('.brand strong').textContent=CONFIG.title;document.querySelector('footer').firstChild.textContent=CONFIG.characters.robert.name.toUpperCase()+' + '+CONFIG.characters.sasha.name.toUpperCase()+' ';resize();pixelHeading(document.querySelector('.brand strong'),[CONFIG.title.toUpperCase()],2);intro();requestAnimationFrame(frame);




