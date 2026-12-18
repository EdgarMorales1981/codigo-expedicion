'use strict'
function randomizer(seed){
 let s=seed|0;return function(){s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296}
}
function scramble(list,rand){
 for(let i=list.length-1;i>0;i--){let j=Math.floor(rand()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
 return list
}
function carve(n,ratio,seed){
 const rand=randomizer(seed)
 let best=Infinity,C,R
 for(let r=2;r<=Math.min(40,n);r++){
  let c=Math.ceil(n/r),m=c*r-n
  if(c<2||m>r*Math.floor(c/2))continue
  let cost=Math.abs(Math.log(ratio*r/c))+m/n*2.1
  if(cost<best){best=cost;C=c;R=r}
 }
 const min=Math.min(1,ratio*R/C),w=ratio*R/C,h=1
 // All boundaries are shared cubic curves. Reversing their control points makes a perfect mating edge.
 function edge(x0,y0,x1,y1,flat){
  const dx=x1-x0,dy=y1-y0,sign=rand()<.5?-1:1,dep=(.166+rand()*.055)*min*sign
  const mid=.41+.18*rand(),lean=.022*(rand()-.5),u=(.94+.15*rand())*min/Math.hypot(dx,dy)
  function pt(a,b){return [x0+dx*(mid+a*u+lean*b)-Math.sign(dy)*dep*b,y0+dy*(mid+a*u+lean*b)+Math.sign(dx)*dep*b]}
  let A=[x0,y0],B=[x1,y1]
  if(flat)return [A,B]
  return [A,pt(-.185,-.075),pt(-.04,-.08),pt(-.067,.18),
   pt(-.15,.56),pt(-.118,1),pt(0,1),
   pt(.118,1),pt(.15,.56),pt(.067,.18),
   pt(.04,-.08),pt(.185,-.075),B]
 }
 const hor=Array.from({length:R+1},(_,y)=>Array.from({length:C},(_,x)=>edge(x*w,y,(x+1)*w,y,!y||y===R)))
 const ver=Array.from({length:R},(_,y)=>Array.from({length:C+1},(_,x)=>edge(x*w,y,x*w,y+1,!x||x===C)))
 // A few double cells avoid stretched jigsaw pieces on wide and very tall works.
 const joins=new Set(scramble(Array.from({length:R*Math.floor(C/2)},(_,i)=>Math.floor(i/Math.floor(C/2))*C+2*(i%Math.floor(C/2))),rand).slice(0,C*R-n))
 const parts=[], map=[]
 for(let y=0;y<R;y++)for(let x=0;x<C;x++){
   const span=joins.has(y*C+x)?2:1,id=parts.length
   const p=new Path2D(),px=x*w,py=y
   p.moveTo(px,py)
   function trace(pts,rev){
    let a=rev?pts.slice().reverse():pts
    if(a.length===2)p.lineTo(a[1][0],a[1][1])
    else for(let i=1;i<a.length;i+=3)p.bezierCurveTo(a[i][0],a[i][1],a[i+1][0],a[i+1][1],a[i+2][0],a[i+2][1])
   }
   for(let j=0;j<span;j++){map[y*C+x+j]=id;trace(hor[y][x+j])}
   trace(ver[y][x+span])
   for(let j=span-1;j>=0;j--)trace(hor[y+1][x+j],true)
   trace(ver[y][x],true);p.closePath()
   parts.push({p,id,x:px,y:py,cx:px+w*span/2,cy:py+.5,w:w*span,h:1,edge:!x||!y||x+span===C||y===R})
   x+=span-1
 }
 return {C,R,parts,map,w,h,min,W:w*C,H:R}
}
function mountPuzzle(canvas,tray,image,save,opt){
 const {parts,map,C,R,w,min,W,H}=carve(save.n,image.naturalWidth/image.naturalHeight,save.seed)
 const fixed=new Set(save.put), ct=canvas.getContext('2d'),tctx=tray.getContext('2d')
 const mcanvas=document.createElement('canvas'), mc=mcanvas.getContext('2d'), ink='#f2d99c'
 let zoom=1,ox=0,oy=0,ratio=1,cw,ch,tw,th,base,maxZ,count,page=0,mode=0,guide=save.guide!==false
 let avail=[],slots=[],sel=null,tip=null,drag=null,pan=null,multi=null,touch=new Map(),dead=false
 let stamp=0,good=[],frameID=0,done=false,trstart=null
 let bgW,bgH,originX,originY
 const now=()=>performance.now(),clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
 function getRect(e,node){let r=node.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
 function initCanvas(el,W,H){el.width=Math.round(W*ratio);el.height=Math.round(H*ratio)}
 function resize(){
  const r=canvas.getBoundingClientRect(),a=tray.getBoundingClientRect()
  if(!r.width||!r.height||!a.height||dead)return
  if(cw===r.width&&ch===r.height&&tw===a.width&&th===a.height)return
  ratio=Math.min(2.5,window.devicePixelRatio||1)
  cw=r.width;ch=r.height;tw=a.width;th=a.height
  initCanvas(canvas,cw,ch);initCanvas(tray,tw,th)
  count=clamp(Math.floor(tw/65),4,7)
  base=Math.min((cw-24)/W,(ch-22)/H);maxZ=Math.max(2.4,Math.min(12,99/(base*min)))
  setZoom(1)
  buildTray()
 }
 function fit(){
  bgW=W*base*zoom;bgH=H*base*zoom
  ox=bgW<=cw?0:clamp(ox,-(bgW-cw)/2-15,(bgW-cw)/2+15)
  oy=bgH<=ch?0:clamp(oy,-(bgH-ch)/2-15,(bgH-ch)/2+15)
  originX=(cw-bgW)/2+ox;originY=(ch-bgH)/2+oy
 }
 function setZoom(z,X=cw/2,Y=ch/2){
  let next=clamp(z,1,maxZ)
  ox=(ox-X+cw/2)*next/zoom+X-cw/2;oy=(oy-Y+ch/2)*next/zoom+Y-ch/2
  zoom=next
  if(zoom===1){ox=oy=0}
  fit();request()
  opt.zoom(zoom)
 }
 function visible(p){
  let x=originX+p.cx*base*zoom,y=originY+p.cy*base*zoom
  return x>=0&&x<=cw&&y>=0&&y<=ch
 }
 function buildTray(force){
  if(dead||done)return
  let all=save.order.filter(i=>!fixed.has(i))
  avail=all.filter(i=>mode===0||(mode===1?parts[i].edge:visible(parts[i])))
  if(!avail.length&&all.length){mode=0;avail=all;opt.none()}
  if(sel!==null&&!avail.includes(sel)){sel=null;tip=null}
  if(force&&sel!==null)page=Math.floor(avail.indexOf(sel)/count)
  page=clamp(page,0,Math.max(0,Math.ceil(avail.length/count)-1))
  slots=avail.slice(page*count,(page+1)*count)
  opt.tray(mode,page+1,Math.max(1,Math.ceil(avail.length/count)),avail.length)
  trayDraw();request()
 }
 function light(c,p,scale,color){
  c.strokeStyle=color;c.lineWidth=1.05/scale;c.stroke(p.p)
 }
 function stampPiece(g,p,scale){
  g.save();g.clip(p.p)
  let m=.26*min,fx=Math.max(0,p.x-m),fy=Math.max(0,p.y-m),dw=Math.min(p.x+p.w+m,W)-fx,dh=Math.min(p.y+1+m,H)-fy
  g.drawImage(image,fx/W*image.naturalWidth,fy/H*image.naturalHeight,dw/W*image.naturalWidth,dh/H*image.naturalHeight,fx,fy,dw,dh)
  g.restore()
 }
 function sprite(g,p,x,y,sc,active){
  g.save();g.translate(x,y);g.scale(sc,sc);g.translate(-p.cx,-p.cy)
  g.save();g.translate(0,2.8/sc);g.fillStyle='#080c0a';g.shadowColor='#000a';g.shadowBlur=ratio*4;g.shadowOffsetY=ratio*1.4;g.fill(p.p);g.restore()
  stampPiece(g,p,sc);light(g,p,sc,active?ink:'rgba(255,250,226,.62)')
  g.restore()
 }
 function trayDraw(){
  if(dead||!tw)return
  const g=tctx
  g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,tw,th)
  slots.forEach((id,i)=>{
   let p=parts[id],x=tw/count*(i+.5),y=th*.48,active=id===sel
   let scale=Math.min((tw/count-6)/(p.w+.46*min),(th-10)/(1+.46*min))
   if(active){
    const grad=g.createRadialGradient(x,y,0,x,y,tw/count*.63)
    grad.addColorStop(0,'rgba(249,206,119,.4)');grad.addColorStop(1,'rgba(240,189,88,0)')
    g.fillStyle=grad;g.fillRect(tw/count*i,0,tw/count,th)
    g.beginPath();g.moveTo(x-10,th-2);g.lineTo(x+10,th-2);g.strokeStyle=ink;g.lineWidth=2;g.stroke()
   }
   if(drag&&drag.id===id)g.globalAlpha=.32
   sprite(g,p,x,y-(active?2:0),scale,active)
   g.globalAlpha=1
  })
 }
 function request(){if(!frameID&&!dead)frameID=requestAnimationFrame(paint)}
 function drawFixed(){
  const side=Math.min(2280,Math.max(1200,Math.max(bgW,bgH)*ratio*1.08))
  const scale=side/Math.max(W,H)
  if(mcanvas.width!==Math.round(W*scale))mcanvas.width=Math.round(W*scale)
  if(mcanvas.height!==Math.round(H*scale))mcanvas.height=Math.round(H*scale)
  mc.setTransform(mcanvas.width/W,0,0,mcanvas.height/H,0,0)
  mc.fillStyle='#132824';mc.fillRect(0,0,W,H)
  if(guide){mc.globalAlpha=.29;mc.drawImage(image,0,0,W,H);mc.globalAlpha=1}
  const mask=new Path2D()
  for(const id of fixed)mask.addPath(parts[id].p)
  if(fixed.size){mc.save();mc.clip(mask,'nonzero');mc.drawImage(image,0,0,W,H);mc.restore()}
  let lw=Math.max(.88/scale,Math.min(1.35/Math.max(base*zoom,1),.04*min))
  mc.lineWidth=lw*.76
  for(const p of parts){
   if(!fixed.has(p.id)){
    mc.strokeStyle=guide?'rgba(244,227,188,.41)':'rgba(230,209,160,.46)'
    mc.stroke(p.p)
   }
  }
  if(fixed.size){mc.lineWidth=lw*.46;mc.strokeStyle='#180f0760';mc.stroke(mask)}
  stamp=zoom
 }
 function paint(t){
  frameID=0;if(dead||!cw)return
  let g=ct,sc=base*zoom
  g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,cw,ch)
  if(!stamp||(!multi&&(zoom>stamp*1.35||zoom<stamp*.75)))drawFixed()
  g.save();g.translate(originX,originY)
  g.fillStyle='#a58655';g.fillRect(-2,-2,bgW+4,bgH+4)
  g.fillStyle='#0b1512';g.fillRect(-1,-1,bgW+2,bgH+2)
  g.drawImage(mcanvas,0,0,bgW,bgH)
  g.scale(sc,sc)
  if(tip!==null){
    let p=parts[tip];g.fillStyle='rgba(252,210,104,.36)';g.fill(p.p);g.lineWidth=2.3/sc;g.strokeStyle='#ffe19b';g.stroke(p.p)
  }
  if(drag){
   const p=parts[drag.id]
   if(accepted(p,drag.x,drag.y)){
    g.fillStyle='#ffe69072';g.fill(p.p);light(g,p,sc,'#fff4b8')
   }
  }
  g.restore()
  if(drag){sprite(g,parts[drag.id],drag.x,drag.y,sc,true)}
  good=good.filter(b=>t-b.t<610)
  for(const b of good){
   const p=parts[b.id],u=clamp((t-b.t)/610,0,1)
   g.save();g.globalAlpha=(1-u)**1.25;g.translate(originX,originY);g.scale(sc,sc)
   g.strokeStyle=ink;g.lineWidth=2/sc;g.stroke(p.p);g.restore()
   g.fillStyle='#ffdf8e'
   for(let j=0;j<11;j++){
    let a=j*2.4,r=(.24+.45*u+u*(j%3)*.12)*sc*min
    g.globalAlpha=(1-u)*.95;g.beginPath();g.arc(originX+p.cx*sc+Math.cos(a)*r,originY+p.cy*sc+Math.sin(a)*r+u*u*13,1.9*(1-u)+.2,0,Math.PI*2);g.fill()
   }
   g.globalAlpha=1
  }
  if(good.length)request()
 }
 function accepted(p,x,y){
  if(x<0||y<0||x>cw||y>ch)return false
  let xx=(x-originX)/(base*zoom),yy=(y-originY)/(base*zoom)
  let col=Math.floor(xx/w),row=Math.floor(yy)
  if(col>=0&&row>=0&&col<C&&row<R&&map[row*C+col]===p.id)return true
  return Math.hypot((xx-p.cx)/p.w,yy-p.cy)<.53||ct.isPointInPath(p.p,xx*ratio,yy*ratio)
 }
 function place(id,x,y){
  if(id===null||fixed.has(id)||done)return
  let p=parts[id]
  if(accepted(p,x,y)){
   sel=null;tip=null;fixed.add(id);save.put.push(id);stamp=0
   good.push({id,t:now()});done=fixed.size===parts.length
   if(done){slots=[];trayDraw();request()}else buildTray()
   opt.put(id,done)
  }else {opt.miss();trayDraw();request()}
 }
 function down(e){
  if(dead||done||e.button>0)return
  const onTray=e.currentTarget===tray
  const {x,y}=getRect(e,canvas)
  const eid=e.pointerId
  e.currentTarget.setPointerCapture(eid)
  if(onTray){
   if(touch.size||trstart)return
   const r=getRect(e,tray),ix=Math.floor(r.x/(tw/count)),id=slots[ix]
   trstart={x,y,id,pointer:eid,ix}
  }else{
   if(trstart)return
   touch.set(eid,{x,y})
   if(touch.size===1)pan={x,y,ox,oy,move:false}
   else if(touch.size===2){
    pan=null
    const f=Array.from(touch.values())
    multi={d:Math.max(10,Math.hypot(f[1].x-f[0].x,f[1].y-f[0].y)),zoom,ox,oy,x:(f[0].x+f[1].x)/2,y:(f[0].y+f[1].y)/2}
   }
  }
 }
 function move(e){
  if(dead||done)return
  let {x,y}=getRect(e,canvas)
  if(trstart&&trstart.pointer===e.pointerId){
   const first=trstart
   if(!drag&&first.id!==undefined&&(first.y-y>10||y<ch)){
    sel=first.id;if(tip!==sel)tip=null
    drag={id:sel,x,y};trayDraw()
   }
   if(drag){
    drag.x=x;drag.y=y
    request()
   }
   return
  }
  if(!touch.has(e.pointerId))return
  touch.set(e.pointerId,{x,y})
  if(multi&&touch.size>=2){
   const f=Array.from(touch.values())
   let z=Math.hypot(f[1].x-f[0].x,f[1].y-f[0].y)/multi.d
   zoom=multi.zoom;ox=multi.ox;oy=multi.oy
   setZoom(multi.zoom*z,multi.x,multi.y)
   ox+=(f[0].x+f[1].x)/2-multi.x;oy+=(f[0].y+f[1].y)/2-multi.y
   fit()
  }else if(pan&&touch.size===1){
    if(Math.hypot(x-pan.x,y-pan.y)>7)pan.move=true
    if(pan.move&&zoom>1){
     ox=pan.ox+x-pan.x;oy=pan.oy+y-pan.y;fit();request()
    }
  }
 }
 function up(e){
  if(dead||done)return
  const {x,y}=getRect(e,canvas),cancel=e.type==='pointercancel'
  if(trstart&&e.pointerId===trstart.pointer){
   const prev=trstart;trstart=null
   let dropping=drag;drag=null
   if(!cancel){
    if(dropping){
     if(y<ch+2)place(dropping.id,x,y)
    }else if(Math.abs(x-prev.x)>30)turn(x<prev.x?1:-1)
    else if(prev.id!==undefined){
     sel=prev.id===sel?null:prev.id
     if(sel!==tip)tip=null
     opt.select(sel!==null)
    }
   }
   trayDraw();request();return
  }
  if(!touch.has(e.pointerId))return
  touch.delete(e.pointerId)
  if(!cancel&&!multi&&pan&&!pan.move&&Math.hypot(x-pan.x,y-pan.y)<9){
   if(sel!==null)place(sel,x,y)
   else opt.empty()
  }
  if(!touch.size){pan=null;multi=null;if(mode===2&&!done)buildTray();request()}
 }
 function turn(n){
  let pages=Math.ceil(avail.length/count)
  if(!pages||pages===1)return
  page=(page+pages+n)%pages;tip=null;sel=null;buildTray()
 }
 function hint(){
  if(done||!slots.length)return
  if(sel===null)sel=slots[0]
  let p=parts[sel]
  tip=sel
  setZoom(Math.max(zoom,Math.min(maxZ,52/(base*min))))
  ox=(W/2-p.cx)*base*zoom;oy=(H/2-p.cy)*base*zoom
  fit();trayDraw();request();if(mode===2)buildTray(true)
  opt.select(true)
 }
 function adjust(n){
  if(!n)setZoom(1)
  else setZoom(zoom*(n>0?1.48:1/1.48))
  if(mode===2)buildTray()
 }
 function wheel(e){
  e.preventDefault()
  let p=getRect(e,canvas)
  setZoom(zoom*(e.deltaY<0?1.22:.82),p.x,p.y);if(mode===2)buildTray()
 }
 const observer=window.ResizeObserver?new ResizeObserver(resize):null
 for(let v of [canvas,tray]){
  v.addEventListener('pointerdown',down);v.addEventListener('pointermove',move)
  v.addEventListener('pointerup',up);v.addEventListener('pointercancel',up)
 }
 canvas.addEventListener('wheel',wheel,{passive:false})
 if(observer)observer.observe(canvas)
 window.addEventListener('resize',resize)
 resize()
 return {
  adjust,turn,hint,
  filter(v){mode=v;sel=null;tip=null;page=0;buildTray()},
  guide(){guide=!guide;save.guide=guide;stamp=0;request();return guide},
  shuffle(){scramble(save.order,Math.random);sel=null;tip=null;page=0;buildTray()},
  close(){dead=true;cancelAnimationFrame(frameID);window.removeEventListener('resize',resize);if(observer)observer.disconnect();mcanvas.width=1;mcanvas.height=1}
 }
}
