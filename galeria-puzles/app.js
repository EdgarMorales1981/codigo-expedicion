'use strict'
const $=s=>document.querySelector(s),root=$('#root'),layer=$('#layer')
const data=[
 ['dama','La dama del armiño','Lady with an Ermine','Leonardo da Vinci · c. 1490','Leonardo da Vinci · c. 1490',.74363],
 ['sanpedro','Basílica de San Pedro',"St. Peter’s Basilica",'Ciudad del Vaticano','Vatican City',1.4045],
 ['sagrada','Sagrada Familia','Sagrada Família','Barcelona, España','Barcelona, Spain',.667],
 ['notredame','Notre Dame de París','Notre-Dame de Paris','París, Francia','Paris, France',.8633],
 ['milan','Catedral de Milán','Milan Cathedral','Milán, Italia','Milan, Italy',1.3306],
 ['chinita','Basílica de la Chinita','La Chinita Basilica','Maracaibo, Venezuela','Maracaibo, Venezuela',1.0312],
 ['santiago','Catedral de Santiago','Santiago Cathedral','Santiago de Compostela, España','Santiago de Compostela, Spain',.667],
 ['taj','Taj Mahal','Taj Mahal','Agra, India','Agra, India',1.333],
 ['coliseo','Coliseo de Roma','Colosseum','Roma, Italia','Rome, Italy',1.778]
]
const sizes=[24,48,100,250,500],prize=[25,45,90,210,450]
const key='galeria.mc.v1'
let state={lang:/^en/i.test(navigator.language)?'en':'es',coins:0,music:true,sfx:true,owned:[0],frame:0,id:0,n:24,games:{},won:{},days:{},first:true}
let storageOK=true
try{const s=JSON.parse(localStorage.getItem(key)||'{}');if(s&&typeof s==='object')Object.assign(state,s)}catch(e){storageOK=false}
let page='home',board=null,current=null,live=null,tab=0,modal='',doneStop=null,finished=false,animateTimer=null,token=0,noteTimeout,dailyTick=null
const en=()=>state.lang==='en', T=(es,eng)=>en()?eng:es
const title=i=>data[i][en()?2:1],place=i=>data[i][en()?4:3]
const url=(i,big)=> (big?'art/':'thumb/')+data[i][0]+'.jpg'
const chip=(a,b)=>`<button data-do="${a}">${b}</button>`
const btn=(action,symbol,label,css='round')=>`<button class="${css}" data-do="${action}" title="${label}" aria-label="${label}">${ic(symbol)}</button>`
const dateCode=()=>{const d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}
function daily(){
 const d=new Date(),jd=Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000)
 return {idx:(jd*5+4)%data.length,n:[24,48,24,48,100,24,48][jd%7],day:dateCode()}
}
function store(){
 try{localStorage.setItem(key,JSON.stringify(state))}catch(e){storageOK=false}
}
function notify(s){const n=$('#notice');clearTimeout(noteTimeout);n.textContent=s;n.classList.add('show');noteTimeout=setTimeout(()=>n.classList.remove('show'),2150)}
function silence(){clearTimeout(noteTimeout);$('#notice').classList.remove('show')}
const lang=()=>document.documentElement.lang=state.lang
const coin=(amt,css='')=>`<span class="money ${css}">${ic('coin',20)}<b>${amt}</b></span>`
const artwork=i=>`<img alt="${title(i)}" src="${url(i)}" draggable="false">`
const won=i=>sizes.some(n=>state.won[i+'_'+n])
const completed=()=>data.filter((a,i)=>won(i)).length
const levels=i=>sizes.filter(n=>state.won[i+'_'+n]).length
const saved=(i,n)=>state.games[i+'_'+n]
const coinPrize=n=>prize[sizes.indexOf(n)]
const frameNames=()=>[T('Oro antiguo','Antique gold'),T('Plata lunar','Moon silver'),T('Cobre de Siena','Sienna copper'),T('Jade imperial','Imperial jade')]
const prices=[0,25,60,120]
const filterNames=()=>[T('Todas','All'),T('Bordes','Edges'),T('En vista','In view')]
let ctx
const music=$('#music'),coda=$('#coda')
music.volume=.29;coda.volume=.67
function wake(){try{
 if(!ctx)ctx=new (window.AudioContext||window.webkitAudioContext)()
 if(ctx.state==='suspended')ctx.resume().catch(()=>{})
}catch(e){}}
function play(track){try{const p=track.play();if(p)p.catch(()=>{})}catch(e){}}
function audioState(){
 const active=state.music&&!document.hidden
 if(active&&page==='game')play(music);else music.pause()
 if(active&&page==='win'&&!finished)play(coda);else coda.pause()
}
function sound(type){
 if(!state.sfx||!ctx)return
 const on=ctx.currentTime
 function hit(f,vol,off,dur,end,wave){
  const osc=ctx.createOscillator(),amp=ctx.createGain(),start=on+off
  osc.type=wave||'sine';osc.frequency.setValueAtTime(f,start);osc.frequency.exponentialRampToValueAtTime(end||f,start+dur*.78)
  amp.gain.setValueAtTime(.0001,start);amp.gain.exponentialRampToValueAtTime(vol,start+.004)
  amp.gain.exponentialRampToValueAtTime(.0001,start+dur)
  osc.connect(amp);amp.connect(ctx.destination);osc.start(start);osc.stop(start+dur+.02)
 }
 if(type==='put'){
   let k=[587.33,739.99,880,1108.73,880,739.99][current.put.length%6]
   hit(510,.18,0,.046,90,'triangle');hit(1630,.046,.014,.048,640)
   hit(k,.103,.024,.32);hit(k*1.5,.036,.06,.34)
 }else if(type==='win'){[587.33,739.99,880,1174.66].forEach((f,i)=>hit(f,.11,.1*i,.67))}
 else if(type==='wrong')hit(180,.068,0,.12,127)
 else hit(600,.056,0,.064,383)
}
document.addEventListener('pointerdown',wake,{once:false,passive:true})
document.addEventListener('visibilitychange',()=>{store();audioState()})
window.addEventListener('pagehide',()=>{store();music.pause();coda.pause()})
function clean(){
 token++;hide();silence();clearTimeout(animateTimer);clearInterval(dailyTick)
 if(board){board.close();board=null}
 if(doneStop){doneStop();doneStop=null}
 current=null;live=null
}
function header(){
 return `<header><div class="logo">${ic('museum',28)}<span>${T('Galería','Puzzle')} <i>${T('de puzles','Gallery')}</i></span></div><button class="balance" aria-label="${T('Monedas y marcos','Coins and frames')}" data-do="wallet">${coin(state.coins)}</button>${btn('settings','gear',T('Ajustes','Settings'))}</header>`
}
function nav(){
 return '<nav>'+[['home','plays',T('Jugar','Play')],['gallery','gallery',T('Galería','Gallery')],['daily','calendar',T('Reto diario','Daily')],['collection','trophy',T('Colección','Collection')]].map(([s,icon,name])=>`<button data-do="tab:${s}" class="${page===s?'on':''}">${ic(icon,23)}${(s==='daily'&&!state.days[dateCode()])?'<em></em>':''}<span>${name}</span></button>`).join('')+'</nav>'
}
function home(dest='home'){
 clean();page=dest;lang();audioState()
 if(page==='game'||page==='win')page='home'
 document.body.className='theme'+state.frame
 root.innerHTML=`<main id="menu">${header()}<section id="main" class="${page}"></section>${nav()}</main>`
 if(page==='home')showWork()
 else if(page==='daily'){showWork(true);const day=dateCode();dailyTick=setInterval(()=>{if(day!==dateCode())home('daily');else updateClock()},1000)}
 else if(page==='gallery')gallery()
 else collection()
 if(!storageOK)notify(T('No se puede guardar en este dispositivo.','Saving unavailable on this device.'))
}
function updateClock(){
 const node=$('#nextTime')
 if(!node)return
 const d=new Date();const sec=86400-d.getHours()*3600-d.getMinutes()*60-d.getSeconds()
 node.textContent=[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(v=>('0'+v).slice(-2)).join(' · ')
}
function frame(i){
 return `<div class="frame"><div class="inside">${artwork(i)}</div><span></span><span></span><span></span><span></span></div>`
}
function showWork(isDaily=false){
 const day=daily(),i=isDaily?day.idx:state.id,n=isDaily?day.n:state.n
 const todayDone=isDaily&&state.days[day.day],g=isDaily?state.games['day_'+day.day]:saved(i,n)
 const m=$('#main')
 if(!m)return
 const caption=`<div class="caption"><h1 class="${title(i).length>21?'long':''}">${title(i)}</h1><p>${place(i)}</p></div>`
 let controls=''
 if(isDaily){
  controls=`<div class="dayStrip"><strong>${ic('calendar',18)}${T('RETO DIARIO','DAILY PUZZLE')}</strong><span>${n} ${T('piezas','pieces')}</span></div>`
 }
 const text=todayDone?T('Ver en 3D','View in 3D'):g?T('Continuar','Continue')+' · '+g.put.length+'/'+n:T('Jugar','Play')
 const reward=coinPrize(n)+(isDaily?50:0)
 m.innerHTML=controls+`<div id="carousel">
  ${isDaily?'':btn('prev','left',T('Anterior','Previous'),'arrow prev')}
  <button data-do="view:${i}" class="picture" aria-label="${T('Ampliar','Enlarge')} · ${title(i)}">${frame(i)}</button>
  ${isDaily?'':btn('next','right',T('Siguiente','Next'),'arrow next')}
 </div>`+caption+(isDaily?
  `<div class="dayText"><strong>${todayDone?T('¡Reto completado!','Daily complete!'):T('Hoy ganas 50 monedas extra','Earn 50 extra coins today')}</strong><span>${T('Próximo reto en','Next puzzle in')} <b id="nextTime"></b></span></div>`:
  `<div class="dots">${data.map((a,j)=>'<i class="'+(i===j?'active':'')+'"></i>').join('')}</div>
  <div class="legend"><i></i>${T('PIEZAS','PIECES')}<i></i></div><div class="sizes">${sizes.map(v=>`<button data-do="size:${v}" aria-pressed="${v===n}">${v}${state.won[i+'_'+v]?ic('check',11):saved(i,v)?'<b></b>':''}</button>`).join('')}</div>`)
 +`<div class="goRow"><button id="start" class="primary" data-do="${todayDone?'replay:'+i:isDaily?'beginDaily':'begin'}"><span>${ic(todayDone?'cube':'play',19)}${text}</span>${todayDone?'':coin('+'+reward,'prize')}</button></div>`
 const f=m.querySelector('.frame'),q=$('.picture')
 const resize=()=>{
  if(f.isConnected===false)return
  const rw=q.clientWidth-22,rh=q.clientHeight-22,a=data[i][5]
  f.style.width=Math.floor(Math.min(rw,rh*a))+20+'px'
  f.style.height=Math.floor(Math.min(rh,rw/a))+20+'px'
 }
 resize();requestAnimationFrame(resize)
 if(isDaily)updateClock()
 else{
  let x=0,y=0
  const b=$('#carousel')
  b.onpointerdown=e=>{x=e.clientX;y=e.clientY}
  b.onpointerup=e=>{
   const dx=e.clientX-x
   if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(e.clientY-y)){e.preventDefault();swipeTime=Date.now();change(dx<0?1:-1)}
  }
 }
}
let swipeTime=0
function change(n){state.id=(state.id+n+data.length)%data.length;store();showWork()}
function gallery(){
 $('#main').innerHTML=`<div class="scroll"><div class="sectionTitle"><h1>${T('Galería','Gallery')}</h1><small>${T('9 obras','9 works')}</small></div><div class="tiles">${data.map((a,i)=>{
 const g=sizes.map(v=>saved(i,v)).filter(v=>v).sort((a,b)=>b.time-a.time)[0]
 return `<button class="tile" data-do="choose:${i}"><div>${artwork(i)}${won(i)?'<strong>'+ic('check',16)+'</strong>':''}${g?'<small>'+g.put.length+' / '+g.n+'</small>':''}</div><b>${title(i)}</b><p>${place(i)}</p></button>`
 }).join('')}</div></div>`
}
function collection(){
 const c=completed()
 $('#main').innerHTML=`<div class="scroll"><div class="sectionTitle"><h1>${T('Mi colección','My collection')}</h1><small>${c} / 9</small></div>
 <div class="seg">${[T('Obras','Artworks'),T('Marcos','Frames')].map((name,i)=>`<button data-do="sub:${i}" aria-pressed="${i===tab}">${name}</button>`).join('')}</div>
 ${tab===0?`<p class="intro">${T('Completa una obra para añadirla a tu colección y volver a verla en 3D.','Complete a puzzle to collect the artwork and watch it again in 3D.')}</p><div class="tiles">${data.map((a,i)=>`<button class="tile" data-do="${won(i)?'replay':'choose'}:${i}"><div class="${won(i)?'':'locked'}">${artwork(i)}<strong>${ic(won(i)?'cube':'lock',17)}</strong></div><b>${title(i)}</b><div class="stars">${sizes.map((n,j)=>'<span class="'+(state.won[i+'_'+n]?'filled':'')+'">'+ic('star',13)+'</span>').join('')}</div></button>`).join('')}</div>`:
 `<p class="intro">${T('Usa las monedas que ganas jugando para elegir el marco de la galería.','Use the coins you earn to choose your gallery frame.')}</p>
 <div class="frames">${frameNames().map((name,i)=>`<button data-do="buy:${i}" class="theme${i} ${i===state.frame?'equipped':''}">${frame(state.id)}<div><b>${name}</b><span>${i===state.frame?T('En uso','Selected'):state.owned.includes(i)?T('Usar marco','Use frame'):coin(prices[i])}</span></div>${ic(i===state.frame?'check':'right',19)}</button>`).join('')}</div>`}
 </div>`
}
function show(name,content,kind=''){
 silence();modal=name;layer.hidden=false;layer.innerHTML=`<section class="sheet ${kind}" role="dialog" aria-modal="true">${btn('close','close',T('Cerrar','Close'),'round close')}${content}</section>`
}
function hide(){modal='';layer.hidden=true;layer.innerHTML=''}
function settings(){
 const toggle=(prop,label)=>`<button class="option" data-do="toggle:${prop}">${label}<i class="switch ${state[prop]?'yes':''}" role="switch" aria-checked="${state[prop]}"></i></button>`
 show('settings',`<h2>${T('Ajustes','Settings')}</h2><div class="seg">${['Español','English'].map((k,j)=>`<button data-do="language:${j}" aria-pressed="${en()===!!j}">${k}</button>`).join('')}</div>
 ${toggle('music',T('Música','Music'))}${toggle('sfx',T('Efectos de sonido','Sound effects'))}
 <button data-do="help" class="option">${T('Cómo jugar','How to play')}${ic('right',17)}</button>
 <button class="option" data-do="credits">${T('Obras y créditos','Art and credits')}${ic('right',17)}</button>
 <p class="smallText">${T('El progreso se guarda en este dispositivo.','Your progress is saved on this device.')}</p>`)
}
function help(){
 show('help',`<h2>${T('Cómo jugar','How to play')}</h2>${[
 ['plays',T('Arrastra una pieza o toca la pieza y luego su lugar en el tablero.','Drag a piece, or tap it and then its spot on the board.')],
 ['zoom',T('Separa dos dedos para acercar. Desliza el tablero para recorrerlo.','Pinch to zoom. Drag the board to move around.')],
 ['fit',T('Filtra por bordes o por la zona que tienes a la vista. Desliza la bandeja para avanzar.','Filter by edges or visible area. Swipe the tray to browse.')],
 ['hint',T('La pista ilumina el lugar de la pieza seleccionada. Es gratuita.','Hints light up the spot for the selected piece. They are free.')],
 ['coin',T('Completa puzles para conseguir monedas y elegir marcos en tu colección.','Finish puzzles to earn coins and select frames in your collection.')]].map(a=>`<p class="explain">${ic(a[0],22)}${a[1]}</p>`).join('')}<button class="primary" data-do="close">${T('Entendido','Got it')}</button>`)
}
function credits(){
 show('credits',`<h2>${T('Créditos','Credits')}</h2><p>Soluciones Empresariales Morales Castellanos</p>
 <p>${T('Selección de Wikimedia Commons. Cada imagen conserva la licencia indicada. Ajustes de tamaño, orientación y compresión para móvil.','From Wikimedia Commons. Each image retains its stated license. Size, orientation and compression adapted for mobile.')}</p>
 ${data.map((a,i)=>{let s=artSources[a[0]];return `<div class="credit"><b>${title(i)}</b><br>${s.author} · ${s.license==='Public domain'?T('Dominio público','Public domain'):s.license}<small>${s.source}</small><small>${s.licenseUrl}</small></div>`}).join('')}
 <p>Playfair Display · Manrope · SIL OFL 1.1</p><p>${T('Música y efectos originales','Original music and effects')} · 1.0.0</p>`)
}
function view(i){
 show('view',`<div class="detail"><img src="${url(i,true)}" alt="${title(i)}"></div><h2>${title(i)}</h2><p>${place(i)}</p>`,'view')
 const v=$('.detail')
 v.onclick=()=>v.classList.toggle('closer')
}
function confirmAction(text,action,cta){
 show('confirm',`<h2>${text}</h2><button class="primary" data-do="${action}">${cta}</button><button class="plain" data-do="close">${T('Cancelar','Cancel')}</button>`)
}
function selectWork(i){
 state.id=i
 const last=sizes.map(v=>saved(i,v)).filter(o=>o).sort((a,b)=>b.time-a.time)[0]
 if(last)state.n=last.n
 store();home()
}
function start(dayMode=false){
 const d=daily(),i=dayMode?d.idx:state.id,n=dayMode?d.n:state.n,id=dayMode?'day_'+d.day:i+'_'+n
 if(dayMode&&state.days[d.day])return replay(i)
 let s=state.games[id]
 if(!s){
  let seed=(Math.random()*4294967296)>>>0
  if(dayMode){seed=Number(d.day.replace(/-/g,''));for(let k in state.games)if(k.indexOf('day_')===0)delete state.games[k]}
  s={i,n,seed,put:[],guide:true,order:scramble(Array.from({length:n},(_,j)=>j),randomizer(seed+3)),day:dayMode?d.day:null,id}
  // Let the first tray offer details of the sitter and the ermine, even on dark boards.
  if(i===0){
   const layout=carve(n,data[i][5],seed)
   const at=(x,y)=>layout.map[Math.floor(y*layout.R)*layout.C+Math.floor(x*layout.C)]
   const picks=[at(.574,.287),at(.554,.598),at(.36,.718),at(.78,.82)]
   const promo=s.order.filter(v=>picks.includes(v))
   s.order=s.order.filter(v=>!picks.includes(v))
   s.order.splice(0,0,promo[0]);s.order.splice(2,0,promo[1]);s.order.splice(4,0,promo[2]);s.order.splice(6,0,promo[3])
  }
  state.games[id]=s
 }
 s.time=Date.now();store()
 openGame(s)
}
function gameMenu(){
 show('game',`<h2>${title(current.i)}</h2><p>${current.put.length} / ${current.n} · ${T('Guardado automático','Autosave')}</p>
 <button class="primary" data-do="close">${T('Continuar','Continue')}</button>
 <button class="option" data-do="help">${T('Cómo jugar','How to play')}${ic('right',18)}</button>
 <button class="option" data-do="gameAudio">${T('Música','Music')}${ic(state.music?'sound':'muted')}</button>
 <button class="option" data-do="gameSfx">${T('Efectos de sonido','Sound effects')}${ic(state.sfx?'sound':'muted')}</button>
 <button class="option" data-do="restart">${T('Reiniciar este puzle','Restart this puzzle')}${ic('clear')}</button>
 <button class="option" data-do="leave">${T('Guardar y salir','Save and exit')}${ic('back')}</button>`)
}

function openGame(s){
 clean();current=s;page='game';const v=token
 window.scrollTo(0,0)
 const small=(a,icon,label)=>btn(a,icon,label,'utility')
 root.innerHTML=`<main id="game">
  <div class="ghead">${btn('leave','back',T('Guardar y salir','Save and exit'))}<div class="gname"><h3>${title(s.i)}</h3><b id="counter"></b></div>${btn('gameMenu','more',T('Opciones','Options'))}</div>
  <div class="meter"><div id="progress"></div></div>
  <div class="tools">${small('view:'+s.i,'eye',T('Ver original','Original'))}
  ${small('guide','grid',T('Imagen de fondo','Background image'))}
  <i></i>${small('minus','minus',T('Alejar','Zoom out'))}<button id="factor" data-do="fit">1×</button>${small('plus','plus',T('Acercar','Zoom in'))}
  <i></i><button id="helpBtn" data-do="hint">${ic('hint',19)} ${T('Pista','Hint')}</button></div>
  <div id="stage"><canvas id="board" aria-label="${T('Tablero','Board')}"></canvas><span id="load">${T('Preparando las piezas…','Cutting the pieces…')}</span></div>
  <section id="rack">
   <div class="racktop"><div class="cats">${filterNames().map((s,i)=>`<button data-do="filter:${i}">${s}</button>`).join('')}</div>${small('shuffle','shuffle',T('Mezclar','Shuffle'))}</div>
   <div class="rackrow">${btn('prevPage','left',T('Piezas anteriores','Previous pieces'),'pageBtn')}<canvas id="tray"></canvas>${btn('nextPage','right',T('Más piezas','More pieces'),'pageBtn')}</div>
   <div class="rackfoot"><span id="prompt"></span><b id="pageNr"></b></div>
  </section>
 </main>`
 function count(){
  $('#counter').textContent=s.put.length+' / '+s.n+' '+T('piezas','pieces')+(s.day?' · '+T('Reto','Daily'):'')
  $('#progress').style.width=s.put.length*100/s.n+'%'
 }
 count()
 function prompt(on){$('#prompt').textContent=on?T('Toca su lugar en el tablero','Tap its place on the board'):T('Arrastra o toca una pieza','Drag or tap a piece')}
 prompt(false)
 const g=$('[data-do="guide"]')
 g.setAttribute('aria-pressed',s.guide)
 live=new Image()
 live.onload=()=>{
  if(v!==token)return
  $('#load').remove()
  board=mountPuzzle($('#board'),$('#tray'),live,s,{
   zoom(z){$('#factor').textContent=(Math.round(z*10)/10)+'×'},
   tray(m,p,tot,qty){
    document.querySelectorAll('.cats button').forEach((a,i)=>a.setAttribute('aria-pressed',i===m))
    $('#pageNr').textContent=p+' / '+tot
    document.querySelectorAll('.pageBtn').forEach(el=>el.disabled=tot===1)
   },none(){notify(T('No quedan piezas en ese filtro.','No pieces left in this filter.'))},
   put(id,last){
    sound(last?'win':'put');count();prompt(false);s.time=Date.now()
    if(last)complete(s)
    else store()
   },select(isOn){prompt(isOn);sound('tap')},
   empty(){notify(T('Elige una pieza de la bandeja.','Choose a piece from the tray.'))},
   miss(){sound('wrong');$('#rack').classList.remove('wobble');void $('#rack').offsetWidth;$('#rack').classList.add('wobble');prompt(true)}
  })
 }
 live.onerror=()=>{if(v===token){home();notify(T('No se pudo abrir la obra.','Unable to load artwork.'))}}
 live.src=url(s.i,true)
 audioState()
}
function complete(s){
 let bonus=s.day===dateCode()&&!state.days[s.day]?50:0
 const award=coinPrize(s.n)+bonus
 state.coins+=award
 state.won[s.i+'_'+s.n]=(state.won[s.i+'_'+s.n]||0)+1
 if(s.day)state.days[s.day]=true
 delete state.games[s.id]
 store();finished=true
 $('#game').classList.add('assembled')
 const im=live
 animateTimer=setTimeout(()=>victory(s.i,im,award,s.day?'daily':'home'),750)
}
function replay(i){
 const v=token,im=new Image(),prev=page
 im.onload=()=>{if(v===token)victory(i,im,0,prev)}
 im.src=url(i,true)
}
let returnTab='home',filmID=0
function victory(i,im,award,from){
 clean();page='win';live=im;returnTab=from;filmID=i;finished=false
 root.innerHTML=`<main id="win"><canvas id="finalCanvas"></canvas><div class="winTop">${btn('end','close',T('Cerrar','Close'))}<button class="skip" data-do="skip">${T('Saltar','Skip')} ${ic('right',14)}</button></div><section class="results" hidden>
 <small>${award?T('¡PUZLE COMPLETO!','PUZZLE COMPLETE!'):T('TU COLECCIÓN','YOUR COLLECTION')} ${award?coin('+'+award):''}</small>
 <h1>${title(i)}</h1><div>${btn('again','repeat',T('Repetir animación','Replay animation'))}<button data-do="end" class="primary">${T('Continuar','Continue')}</button></div>
 </section></main>`
 const v=token
 function finish(){
  if(v!==token||finished)return
  finished=true;$('.results').hidden=false;$('.skip').hidden=true;audioState()
 }
 coda.currentTime=0;audioState()
 const can=$('#finalCanvas')
 try{doneStop=window.startGallery3D(can,im,{id:data[i][0],onFinish:finish})}
 catch(e){console.error(e);can.outerHTML=`<div class="altArt">${frame(i)}</div>`}
 if(!doneStop)animateTimer=setTimeout(finish,1100)
}
window.atras=function(){
 if(modal){hide();return true}
 if(page==='game'){if(current.put.length!==current.n)home(current.day?'daily':'home');return true}
 if(page==='win'){home(returnTab);return true}
 if(page!=='home'){home();return true}
 return false
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')window.atras()})
document.addEventListener('contextmenu',e=>e.preventDefault())
document.addEventListener('click',e=>{
 if(e.target===layer){hide();return}
 const el=e.target.closest('[data-do]')
 if(!el||el.disabled||Date.now()-swipeTime<270)return
 const [act,t]=el.dataset.do.split(':'),n=Number(t)
 if(page==='game'&&current.put.length===current.n)return
 if(!layer.hidden&&!layer.contains(el))return
 wake()
 if(!['toggle','gameSfx','plus','minus','hint'].includes(act))sound('tap')
 switch(act){
  case 'settings':settings();break
  case 'toggle':state[t]=!state[t];store();settings();audioState();if(t==='sfx')sound('tap');break
  case 'language':state.lang=n===0?'es':'en';store();home(page);settings();break
  case 'prev':change(-1);break
  case 'next':change(1);break
  case 'view':view(n);break
  case 'tab':tab=0;home(t);break
  case 'wallet':tab=1;home('collection');break
  case 'sub':tab=n;collection();break
  case 'buy':if(state.owned.includes(n)){state.frame=n;store();home('collection')}
   else if(prices[n]>state.coins)notify(T('Te faltan ','Earn ')+(prices[n]-state.coins)+T(' monedas.',' more coins.'))
   else confirmAction(T('¿Desbloquear ','Unlock ')+frameNames()[n]+T(' por ',' for ')+prices[n]+T(' monedas?',' coins?'),'unlock:'+n,T('Desbloquear','Unlock'))
   break
  case 'unlock':if(!state.owned.includes(n)&&prices[n]<=state.coins){state.coins-=prices[n];state.owned.push(n);state.frame=n;store();home('collection');sound('win')}break
  case 'close':hide();break
  case 'size':state.n=n;store();showWork();break
  case 'choose':selectWork(n);break
  case 'begin':start();break
  case 'beginDaily':start(true);break
  case 'replay':replay(n);break
  case 'help':help();break
  case 'credits':credits();break
  case 'again':victory(filmID,live,0,returnTab);break
  case 'skip':if(doneStop&&doneStop.finish){doneStop.finish()}else if(doneStop&&doneStop.skip){doneStop.skip()}else{
    if(doneStop){doneStop();doneStop=null}
    const c=$('#finalCanvas')
    if(c)c.outerHTML=`<div class="altArt">${frame(filmID)}</div>`
    finished=true;$('.results').hidden=false;el.hidden=true;audioState()
   }break
  case 'end':home(returnTab);break
  case 'leave':home(current.day?'daily':'home');break
  case 'gameMenu':gameMenu();break
  case 'gameAudio':state.music=!state.music;store();audioState();gameMenu();break
  case 'gameSfx':state.sfx=!state.sfx;store();sound('tap');gameMenu();break
  case 'restart':confirmAction(T('¿Volver a empezar este puzle?','Restart this puzzle?'),'clear',T('Reiniciar','Restart'));break
  case 'clear':delete state.games[current.id];start(!!current.day);break
  case 'guide':if(board){el.setAttribute('aria-pressed',board.guide());store()}break
  case 'hint':if(board)board.hint();break
  case 'minus':case 'fit':case 'plus':if(board)board.adjust(act==='minus'?-1:act==='fit'?0:1);break
  case 'filter':if(board)board.filter(n);break
  case 'shuffle':if(board){board.shuffle();store()}break
  case 'prevPage':case 'nextPage':if(board)board.turn(act==='prevPage'?-1:1);break
 }
})
let resized
window.addEventListener('resize',()=>{clearTimeout(resized);resized=setTimeout(()=>{if(page==='home'||page==='daily')showWork(page==='daily')},90)})
home()

