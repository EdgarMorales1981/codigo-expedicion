/* Galleria · miniature 3D gallery. Original procedural meshes and shaders.
   No runtime dependencies. Coordinates are in portrait half-heights. */
(function (global) {
  'use strict';
  const TAU=2*Math.PI, sin=Math.sin, cos=Math.cos, abs=Math.abs;
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
  const mix=(a,b,t)=>a+(b-a)*t;
  const vsub=(a,b)=>a.map((x,i)=>x-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n)};
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  function random(seed){return function(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}

  // Matching tabs on either side of every join. The same outline supplies the
  // front texture triangles, the cut edge and the back of each wood fragment.
  function cuts(w,h) {
    const nx=w<h?4:6, ny=w<h?6:4, sx=2*w/nx,sy=2*h/ny, size=Math.min(sx,sy);
    const rnd=random(331), pieces=[];
    const profile=[[-.22,0],[-.10,.01],[-.082,.038],[-.122,.088],[-.12,.15],[-.069,.207],[0,.22],[.069,.207],[.12,.15],[.122,.088],[.082,.038],[.1,.01],[.22,0]];
    function edge(x,y,dx,dy,isEdge){
      const e=[[x,y]],d=Math.hypot(dx,dy),side=rnd()<.5?-1:1,ctr=.44+rnd()*.12;
      if (!isEdge) for(const [a,b] of profile) e.push([x+dx*(ctr+a*size/d)-side*b*size*dy/d,y+dy*(ctr+a*size/d)+side*b*size*dx/d]);
      e.push([x+dx,y+dy]);return e;
    }
    const rows=[],cols=[];
    for(let i=0;i<=nx;i++){rows[i]=[];cols[i]=[];
      for(let j=0;j<=ny;j++){
        rows[i][j]=edge(-w+i*sx,-h+j*sy,sx,0,!j||j===ny);
        cols[i][j]=edge(-w+i*sx,-h+j*sy,0,sy,!i||i===nx);
      }
    }
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const outline=[].concat(...[rows[i][j],cols[i+1][j],rows[i][j+1].slice().reverse(),cols[i][j].slice().reverse()].map(e=>e.slice(0,-1)));
      const x=(i+.5)*sx-w,y=(j+.5)*sy-h;
      pieces.push({x,y,sx,sy,outline,r:rnd()-.5,s:rnd()-.5,d:rnd(),delay:(.22+(j/ny)*.7+rnd()*.56)});
    }
    return pieces;
  }
  function triangulate(points,cb){
    const cc=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const p=points.slice();
    while(p.length>=3){
      let clipped=false;
      for(let i=0;i<p.length;i++){
        const a=p[(i+p.length-1)%p.length], b=p[i], c=p[(i+1)%p.length];
        if(cc(a,b,c)<=1e-10)continue;
        if(p.some(q=>q!==a&&q!==b&&q!==c&&cc(a,b,q)>-1e-10&&cc(b,c,q)>-1e-10&&cc(c,a,q)>-1e-10))continue;
        cb(a,b,c);p.splice(i,1);clipped=true;break;
      }
      if(!clipped)break;
    }
  }
  function pose(p,t){
    const k=1-ease((t-p.delay)/2.13),phase=t*1.35+p.d*TAU;
    const az=k*(p.s*.95+.11*sin(phase)),ay=k*(p.r*1.6+.12*cos(phase)),ax=k*(-.42+p.s*.8);
    const x=[cos(ay)*cos(az),cos(ay)*sin(az),-sin(ay)],y=[-sin(az)*cos(ax)+sin(ay)*cos(az)*sin(ax),cos(az)*cos(ax)+sin(ay)*sin(az)*sin(ax),cos(ay)*sin(ax)];
    const z=cross(x,y),pos=[p.x+k*(.49*p.x+.18*p.s),p.y+k*(.40*p.y+.07*sin(phase)),k*(.5+p.d*.91)];
    return {x,y,z,pos,a:new Float32Array([...x,0,...y,0,...z,0,...pos,1])};
  }
  function camera(t,aspect,d,drag){
    const {w,h,ow,oh,dama}=d;
    const f=.398,fit=Math.max(oh/.59,ow/(aspect*.83))/f;
    const a=ease(t/3.7),b=ease((t-3.15)/2.92),c=ease((t-5.66)/3.4),e=ease((t-8.45)/4.55),end=ease((t-10)/3);
    const dx=dama ? .115 : -.19,dy=dama ? .465 : .212;
    const px=mix(mix(0,dx,b),dama?.068:.19,c)*w*(1-e);
    const py=mix(mix(0,dy,b),dama?-.253:-.08,c)*h*(1-e);
    const dist=fit*mix(mix(mix(1.44,1.02,a),dama ? .439 : .51,b),1,e);
    const pitch=mix(mix(.115,-.075,a),.048,c)*(1-end)+drag.y;
    const yaw=-.34+.11*a+.52*ease((t-3.0)/6.65)-.29*ease((t-9.3)/3.7)+drag.x;
    const right=[cos(yaw),0,-sin(yaw)],back=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)],up=cross(back,right);
    const eye=[px+dist*back[0],py+dist*back[1],dist*back[2]];
    const y0=.022+.128*e;
    const proj=[1/(aspect*f),1/f,y0,0];
    function project(q){
      const r=vsub(q,eye),z=Math.max(.01,-dot(r,back));
      return [.5+.5*dot(r,right)*proj[0]/z,.5-.5*(y0+dot(r,up)*proj[1]/z)];
    }
    return {eye,basis:[...right,...up,...back],proj,project};
  }

  // Physical profiles, fillets, relief details, columns, arch and perspective floor.
  function mesh(d){
    const {w,h,ow,oh,fw,floor,pieces}=d;
    const raw=[];
    const vertex=(p,n,mat,t,u=0,v=0)=>raw.push(...p,...n,mat,t,u,v);
    function quad(a,b,c,d,m,t=1,n){
      n=n||unit(cross(vsub(b,a),vsub(c,a)));
      for(const p of [a,b,c,a,c,d])vertex(p,n,m,t);
    }
    function rect(x,y,z,a,b,m,t=1){
      quad([x-a,y-b,z],[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z],m,t);
    }
    function block(x,y,z,a,b,c,m,t){
      rect(x,y,z,a,b,m,t);
      quad([x-a,y+b,z],[x+a,y+b,z],[x+a,y+b,z-c],[x-a,y+b,z-c],m,t);
      quad([x-a,y-b,z-c],[x+a,y-b,z-c],[x+a,y-b,z],[x-a,y-b,z],m,t);
      for(const i of [-1,1])quad([x+i*a,y-b,z],[x+i*a,y-b,z-c],[x+i*a,y+b,z-c],[x+i*a,y+b,z],m,t,[i,0,0]);
    }
    function molding(profile){
      for(let i=1;i<profile.length;i++){
        const [r0,z0]=profile[i-1],[r,z,mat,k]=profile[i];
        const corners=(r,z)=>[[-w-r,-h-r,z],[w+r,-h-r,z],[w+r,h+r,z],[-w-r,h+r,z]];
        const p=corners(r0,z0),q=corners(r,z);
        for(let j=0;j<4;j++)quad(p[j],q[j],q[(j+1)%4],p[(j+1)%4],mat,k);
      }
    }
    function cabochon(x,y,z,rx,ry,rz,rot,m,t,steps=7){
      const point=(q,s)=>[x+q*(cos(rot)*rx*cos(s)-sin(rot)*ry*sin(s)),y+q*(sin(rot)*rx*cos(s)+cos(rot)*ry*sin(s)),z+rz*(1-q*q)];
      for(let i=0;i<steps;i++){
        const a=TAU*i/steps,b=TAU*(i+1)/steps;
        const p=point(1,a),q=point(1,b),r=point(0,0),n=unit(cross(vsub(q,p),vsub(r,p)));
        for(const u of [p,q,r])vertex(u,n,m,t);
      }
    }
    function arch(x,y,r0,r1,h0,h1,z0,z1,m,k){
      function v(r,h,z,a){return [x+cos(a)*r,y+sin(a)*h,z]}
      for(let i=0;i<48;i++){
        const a=TAU*i/96,b=TAU*(i+1)/96;
        quad(v(r0,h0,z0,a),v(r1,h1,z1,a),v(r1,h1,z1,b),v(r0,h0,z0,b),m,k);
      }
    }
    const wall=-.38, archRadius=ow+.232, base=oh-.112;
    rect(0,0,wall,15,10,0);
    quad([-15,floor,12],[15,floor,12],[15,floor,wall],[-15,floor,wall],5);
    const archBands=[[0,-.365],[.017,-.351,1,.62],[.026,-.351,1,.98],[.04,-.371,1,.7],[.1,-.371,2,.67],[.11,-.345,1,.58],[.118,-.342,1,.82],[.13,-.36,2,1],[.146,-.372,2,.48]];
    for(let i=1;i<archBands.length;i++){
      const [a,z]=archBands[i-1],[b,l,m,t]=archBands[i];
      arch(0,base,archRadius+a,archRadius+b,.68+a,.68+b,z,l,m,t);
    }
    // The arch finishes in a carved keystone below the entablature.
    const archTop=base+.756;
    block(0,archTop+.271,-.332,15,.054,.055,2,.76);
    block(0,archTop+.201,-.29,15,.009,.096,1,.64);
    block(0,archTop+.15,-.355,15,.005,.05,1,.72);
    quad([-.062,archTop-.084,-.308],[.062,archTop-.084,-.308],[.092,archTop+.109,-.29],[-.092,archTop+.109,-.29],2,1.12);
    for(let i=0;i<8;i++){
      const a=i*TAU/8;
      cabochon(.028*cos(a),archTop+.028*sin(a),-.284,.03,.008,.014,a,1,.84);
    }
    cabochon(0,archTop,-.276,.014,.014,.016,0,1,1.18,10);
    for(const [rise,z,b,m,k] of [[.12,-.26,.125,2,.7],[.253,-.24,.016,1,.48],[.30,-.276,.033,2,.8],[.345,-.252,.008,1,.75],[.64,-.35,.006,1,.62],[.675,-.33,.012,1,.4]])
      block(0,floor+rise,z,12,b,.125,m,k);
    // Fluted marble pilasters with cast brass bases and capitals.
    for(let side of [-1,1]){
      const x=side*(archRadius+.065);
      const shaft=[[floor+.24,.179],[floor+.3,.179],[floor+.352,.144],[floor+.372,.156],[floor+.409,.145],[floor+.427,.128],[base-.187,.112],[base-.164,.133],[base-.15,.133],[base-.145,.113],[base-.084,.152],[base-.05,.162],[base-.04,.18]];
      for(let u=1;u<shaft.length;u++){
        const [Y,R]=shaft[u-1],[yt,rt]=shaft[u],brass=[2,3,4,7,8,9,11,12].includes(u);
        const v=(y,r,i)=>[x+r*cos(Math.PI*i/40),y,-.208+r*sin(Math.PI*i/40)];
        for(let n=0;n<40;n++){
          const q=(n%4===1||n%4===2)&&u===6?.66:1;
          quad(v(Y,R,n),v(yt,rt,n),v(yt,rt,n+1),v(Y,R,n+1),brass?1:2,q*(brass?.7:.92));
        }
      }
      block(x,base-.022,-.024,.19,.018,.34,2,.85);
      block(x,base+.004,-.016,.201,.009,.352,1,.84);
      block(x,floor+.118,-.014,.192,.118,.34,2,.77);
      for(let i=0;i<6;i++)
        block(side*(ow+.66+i*.505),floor+.476,-.326,.242,.117,.05,2,.7);
    }
    // The carved portrait frame, from the inner sight edge to the outside back.
    block(0,0,-.13,ow-.012,oh-.012,.226,3,.55);
    molding([[0,-.124],[0,.006,3,.62],[.051,.019,1,1.08],[.112,.023,1,.95],[.151,.014,1,.75],[.176,.014,3,.77],[.18,.024,1,.93],[.222,.03,1,1.12],[.268,.03,1,.94],[.296,.019,1,.62],[.307,.009,3,.51],[.381,.009,3,1.05],[.42,.019,1,.8],[.495,.032,1,.9],[.558,.042,1,.82],[.59,.048,1,1.06],[.641,.054,1,1],[.68,.052,1,.97],[.737,.054,1,.84],[.81,.052,1,.77],[.825,.056,1,1.1],[.89,.06,1,.92],[.94,.058,1,.86],[.978,.046,1,.75],[1,.012,1,.74],[1,-.04,3,.83],[1,-.05,1,.91],[1,-.113,3,.55],[.935,-.147,3,.66]].map(a=>[a[0]*fw,a[1]*fw/.11,a[2],a[3]]));
    const s=fw/.11;
    for(let j=0;j<4;j++){
      const flat=j%2===0,side=j<2?1:-1,span=(flat?w:h)+.16*fw, n=Math.ceil(span/(.048*s));
      for(let i=-n;i<=n;i++){
        const a=i*span/n,b=side*((flat?h:w)+.721*fw);
        cabochon(flat?a:b,flat?b:a,.053*s,.025*s,.007*s,.0054*s,(flat?.0:Math.PI/2)+.24*side,1,.94,6);
      }
      for(let i=-2*n;i<=2*n;i++){
        const a=i*span/n*.5,b=side*((flat?h:w)+.24*fw);
        cabochon(flat?a:b,flat?b:a,.03*s,.0055*s,.0055*s,.005*s,0,1,.84,5);
      }
      // Eight petals and palmette sprays at every mitre.
      const sx=j<2?-1:1,sy=j%2===0?1:-1,cx=sx*(w+.605*fw),cy=sy*(h+.605*fw);
      for(let i=0;i<8;i++){
        const a=TAU*i/8;
        cabochon(cx+.016*s*cos(a),cy+.016*s*sin(a),.058*s,.019*s,.009*s,.009*s,a,1,1,8);
      }
      cabochon(cx,cy,.066*s,.013*s,.013*s,.012*s,0,1,1.16,10);
      for(let i=1;i<=4;i++){
        const a=(.02+i*.033)*s, b=(.005+(i%2)*.021)*s;
        cabochon(cx-sx*a,cy-sy*b,.055*s,.026*s,.008*s,.009*s,sx*sy*(i%2?.4:-.5),1,1.08);
        cabochon(cx-sx*b,cy-sy*a,.055*s,.026*s,.008*s,.009*s,Math.PI/2-sx*sy*(i%2?.4:-.5),1,1.08);
      }
    }
    const plate=-oh-.139;
    if(d.dama){
      // A Renaissance sunburst, as an embossed, shadow-casting ornament.
      for(let i=0;i<16;i++){
        const a=TAU*i/16, v=i%2?.044:.05;
        cabochon(v*cos(a),plate+v*sin(a),-.314,i%2?.023:.037,.006,.035,a,1,1.1);
      }
      cabochon(0,plate,-.298,.039,.039,.037,0,1,.91,20);
      for(let side of [-1,1])for(let i=0;i<6;i++){
        const u=i*.032+.104;
        for(let k of [-1,1])cabochon(side*u,plate+(.005*i-.008+k*.014),-.326,.026,.007,.013,side*k*.47,1,.79);
      }
    }
    const envCount=raw.length/10;
    const front=(p,dx,dy,z)=>vertex([p[0]-dx,p[1]-dy,z],[0,0,1],4,1,.5+.5*p[0]/w,.5-.5*p[1]/h);
    for(const p of [[-w,-h],[w,-h],[w,h],[-w,-h],[w,h],[-w,h]])front(p,0,0,0);
    for(const p of pieces){
      const {x,y,outline}=p;p.start=raw.length/10;
      triangulate(outline,(a,b,c)=>{
        for(const q of [a,b,c])front(q,x,y,0);
        for(const q of [a,c,b])vertex([q[0]-x,q[1]-y,-.033],[0,0,-1],3,.85);
      });
      const at=(u,z)=>[u[0]-x,u[1]-y,z];
      for(let i=0;i<outline.length;i++){
        const a=outline[i],b=outline[(i+1)%outline.length];
        quad(at(a,0),at(a,-.033),at(b,-.033),at(b,0),1,.75);
      }
      p.count=raw.length/10-p.start;
    }
    return {data:new Float32Array(raw),envCount};
  }
  const VS=`
  attribute vec3 aPos;
  attribute vec3 aNormal;
  attribute vec4 aAttr;
  uniform mat4 uModel;
  uniform mat3 uBasis;
  uniform vec3 uEye;
  uniform vec4 uProj;
  varying vec3 P,N;
  varying vec4 A;
  void main(){
    P=(uModel*vec4(aPos,1.)).xyz;
    N=mat3(uModel)*aNormal;
    A=aAttr;
    vec3 q=(P-uEye)*uBasis;
    gl_Position=vec4(q.x*uProj.x,q.y*uProj.y-q.z*uProj.z,-q.z*1.00501253-.160401,-q.z);
  }`;
  const FS=`
  #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
  #else
    precision mediump float;
  #endif
  varying vec3 P,N;
  varying vec4 A;
  uniform vec3 uEye;
  uniform vec4 uDims;
  uniform sampler2D painting;
  uniform sampler2D patina;
  uniform float clock;
  float sat(float v){return clamp(v,0.,1.);}
  float sq(float v){return v*v;}
  float rnd(vec2 uv){return texture2D(patina,uv).r;}
  vec3 metal(vec3 n,vec3 v,vec3 l,float r){
    vec3 h=normalize(l+v);
    vec3 q=reflect(-v,n);
    float edge=1.-sat(dot(n,v));
    float bright=0.26+0.59*sat(dot(n,l))+.21*sat(dot(n,normalize(vec3(.6,.21,.6))));
    float glint=.50*pow(sat(dot(n,h)),24.)+.21*pow(sat(dot(n,h)),125.);
    glint+=.57*pow(sat(dot(n,normalize(normalize(vec3(.84,.15,.46))+v))),52.);
    glint+=.19*pow(sat(1.-abs(q.y-.52)),12.)+.22*pow(sat(1.-abs(q.x+.66)),16.);
    float focus=exp(-sq(2.4*(P.x-.55*P.y+1.9-4.1*smoothstep(2.,4.45,clock))));
    float shade=.73+.29*sat(P.y*.45+.54)+.27*focus;
    vec3 c=mix(vec3(.24,.11,.043),vec3(1.06,.746,.323),sat(bright*.886+glint*.21+.20*(r-.5)));
    c*=bright*.51+.49;
    return shade*(c+(.52*glint+.07*edge+focus*.12)*vec3(1.,.93,.77));
  }
  vec3 plaster(vec2 uv,float grain){
    float ht=uv.y/uDims.w;
    float beam=exp(-sq((uv.x+.21*ht)/(.85+.16*(1.-ht))));
    float high=exp(-sq(ht-.73)*1.18);
    vec3 c=vec3(.031,.102,.108)+vec3(.044,.087,.073)*high;
    c+=vec3(.126,.098,.043)*beam*high;
    c+=vec3(.093,.089,.063)*exp(-sq((uv.x+.34*ht-.64)/.44))*exp(-sq(ht-1.6));
    vec2 p=uv*vec2(12.6,10.);
    float damask=abs(cos(p.y*2.)-cos(p.x*2.)+sin(p.y)*.45);
    float glow=.009*(1.-smoothstep(.1,.36,damask));
    c+=(glow+.044*(grain-.5))*vec3(1.,.93,.67);
    float ao=max(abs(uv.x-.033)-uDims.z,abs(uv.y+.07)-uDims.w);
    c*=.31+.69*smoothstep(-.03,.24,ao);
    c*=1.-.54*(1.-smoothstep(.02,.28,abs(abs(uv.x-.05)-uDims.z-.3)));
    c*=.4+.60*sat(2.+ht);
    c*=mix(1.,.58,smoothstep(.87,1.89,length(vec2(uv.x/uDims.z,uv.y/(uDims.w+.5)))));
    return c;
  }
  void main(){
    vec3 v=normalize(uEye-P);
    vec3 n=normalize(N);
    vec3 l=normalize(vec3(-.52,1.94,1.51)-P);
    vec2 uv=P.xy+P.z*vec2(.31,.85);
    float r=.62*rnd(uv*.64)+.38*rnd(uv*2.31);
    vec3 col;
    if(A.x<.5){col=plaster(uv-vec2(-.118,-.323),r);}
    else if(A.x<1.5){col=metal(n,v,l,r);}
    else if(A.x<2.5){
      float m=rnd(uv*.87);
      float vein=pow(sat(sin(uv.x*19.+uv.y*8.2+4.*m)),12.);
      float light=.49+.64*sat(dot(n,l))+.23*sat(n.z);
      col=(vec3(.053,.122,.12)+vec3(.107,.106,.077)*(r+.235*vein-.3))*light;
    }
    else if(A.x<3.5){col=vec3(.151,.083,.036)*(.61+r*.6)*(.57+.52*sat(dot(n,l)));}
    else if(A.x<4.5){
      col=texture2D(painting,A.zw).rgb;
      if(clock<3.68){
        float rim=pow(1.-sat(dot(n,v)),2.);
        col+=vec3(.41,.30,.16)*rim*(1.-smoothstep(2.35,3.68,clock));
      }
    } else {
      vec2 tile=P.xz*2.04;
      vec2 b=abs(fract(tile)-.5);
      float mark=smoothstep(.485,.50,max(b.x,b.y));
      float parity=mod(floor(tile.x)+floor(tile.y),2.);
      float a=rnd(P.xz*.86);
      vec3 ink=vec3(.054,.092,.10)+vec3(.063,.064,.056)*(parity+a-.5);
      vec3 refl=vec3(0.);
      if(v.z>.0 && P.z>.0){
        vec2 m=P.xy+P.z*vec2(-v.x,v.y)/max(.01,v.z);
        m+=.013*(a-.5);
        vec2 tc=m/uDims.xy;
        refl=texture2D(painting,tc*vec2(.5,-.5)+.5).rgb;
        if(max(abs(tc.x),abs(tc.y))>1.) refl=vec3(.65,.40,.146);
        if(max(abs(m.x)-uDims.z,abs(m.y)-uDims.w)>.0)refl=vec3(.085,.15,.13);
      }
      col=ink*(1.-.33*mark)+refl*.19;
      col*=.54+.37*exp(-sq(P.x))+.11*sat(1.-.38*P.z);
    }
    if(A.x<3.5||A.x>4.5){
      col*=A.y;
      float u=smoothstep(1.00,2.3,length(P.xy/uDims.zw));
      col=mix(col,vec3(.013,.033,.039),.47*u);
    }
    gl_FragColor=vec4(col*(.42+.58*smoothstep(.0,1.16,clock)),1.);
  }`;
  const dustVS=`
    attribute vec4 aDust;
    varying float shine;
    uniform mat3 uBasis;
    uniform vec3 uEye;
    uniform vec4 uProj;
    uniform float clock;
    void main(){
      vec3 p=aDust.xyz;
      p.x+=.080*sin(aDust.w*102.+.85*clock);
      p.y+=.084*cos(37.*aDust.w+.55*clock);
      float blast=1.-smoothstep(1.4,5.,clock);
      p.xy*=1.+blast*.4;
      vec3 q=(p-uEye)*uBasis;
      gl_Position=vec4(q.x*uProj.x,q.y*uProj.y-q.z*uProj.z,-q.z*1.00501253-.160401,-q.z);
      gl_PointSize=min(14.,uProj.w*(1.7+3.*aDust.w)*(1.+blast*.8)/max(.45,-q.z*.24));
      shine=(.13+.17*aDust.w+.25*blast)*(.6+.38*sin(2.*clock+aDust.w*73.));
      shine*=smoothstep(.12,.65,-q.z);
    }`;
  const dustFS=`
    precision mediump float;
    varying float shine;
    void main(){
      vec2 p=gl_PointCoord-.5;
      float g=max(0.,1.-4.*dot(p,p));
      gl_FragColor=vec4(vec3(1.,.76,.41)*shine*g*g*g,1.);
    }`;

  function renderer(gl,img,d){
    const buffers=[],programs=[],textures=[];
    function dispose(){
      for(const b of buffers)gl.deleteBuffer(b);
      for(const p of programs)gl.deleteProgram(p);
      for(const t of textures)gl.deleteTexture(t);
    }
    try{
      function program(vs,fs,attribs){
        const p=gl.createProgram();programs.push(p);
        for(const [id,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
          const s=gl.createShader(id);gl.shaderSource(s,src);gl.compileShader(s);
          if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){
            const issue=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(issue);
          }
          gl.attachShader(p,s);gl.deleteShader(s);
        }
        attribs.forEach((k,i)=>gl.bindAttribLocation(p,i,k));gl.linkProgram(p);
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
        const loc={program:p};
        for(const k of ['uProj','uEye','uBasis','uModel','uDims','clock','painting','patina'])loc[k]=gl.getUniformLocation(p,k);
        return loc;
      }
      function buffer(array){
        const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);
        gl.bufferData(gl.ARRAY_BUFFER,array,gl.STATIC_DRAW);return b;
      }
      function texture(i,tile){
        const t=gl.createTexture();textures.push(t);
        gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,tile?gl.REPEAT:gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,tile?gl.REPEAT:gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      }
      const std=program(VS,FS,['aPos','aNormal','aAttr']),dust=program(dustVS,dustFS,['aDust']);
      const {data,envCount}=mesh(d),vertices=buffer(data);
      const rand=random(190),motes=new Float32Array(4*170);
      for(let i=0;i<motes.length;i+=4){
        motes[i]=(rand()-.5)*3.68;motes[i+1]=(rand()-.5)*4.1;
        motes[i+2]=.04+rand()*2.1;motes[i+3]=rand();
      }
      const particles=buffer(motes);
      let photo=img;
      const cap=Math.min(3072,gl.getParameter(gl.MAX_TEXTURE_SIZE));
      const ratio=cap/Math.max(img.naturalWidth||img.width,img.naturalHeight||img.height);
      if(ratio<1){
        photo=document.createElement('canvas');
        photo.width=Math.round((img.naturalWidth||img.width)*ratio);photo.height=Math.round((img.naturalHeight||img.height)*ratio);
        photo.getContext('2d').drawImage(img,0,0,photo.width,photo.height);
      }
      texture(0,false);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,0);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,photo);
      if(photo!==img){photo.width=photo.height=1;}
      const noise=new Uint8Array(256*256);
      for(let i=0;i<noise.length;i++)noise[i]=rand()*255;
      texture(1,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,256,256,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,noise);
      gl.activeTexture(gl.TEXTURE0);
      gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
      gl.clearColor(.016,.039,.044,1);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Texture');
      function set(p,t,c){
        gl.useProgram(p.program);gl.uniform3fv(p.uEye,c.eye);
        gl.uniformMatrix3fv(p.uBasis,false,c.basis);gl.uniform4fv(p.uProj,c.proj);
        gl.uniform1f(p.clock,t);
      }
      function draw(t,c,W,H){
        c.proj[3]=clamp(W/760,.55,1.6);
        gl.viewport(0,0,W,H);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        set(std,t,c);gl.uniform1i(std.painting,0);gl.uniform1i(std.patina,1);
        gl.uniform4f(std.uDims,d.w,d.h,d.ow,d.oh);
        gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
        for(let i=0;i<3;i++){
          gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===2?4:3,gl.FLOAT,false,40,12*i);
        }
        gl.uniformMatrix4fv(std.uModel,false,identity);
        gl.drawArrays(gl.TRIANGLES,0,envCount+(t<3.65?0:6));
        if(t<3.65)for(const p of d.pieces){
          gl.uniformMatrix4fv(std.uModel,false,pose(p,t).a);
          gl.drawArrays(gl.TRIANGLES,p.start,p.count);
        }
        gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);
        gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);
        set(dust,t,c);gl.bindBuffer(gl.ARRAY_BUFFER,particles);
        gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);gl.drawArrays(gl.POINTS,0,motes.length/4);
        gl.depthMask(true);gl.disable(gl.BLEND);
      }
      return {draw,dispose};
    }catch(e){dispose();throw e;}
  }
  // Canvas fallback keeps the piece trajectories and camera tour when a
  // WebView has no GPU context. No external images or APIs are needed.
  function fallback(canvas,img,d){
    let replacement=null,ctx=canvas.getContext('2d');
    if(!ctx){
      replacement=canvas.cloneNode(false);
      replacement.removeAttribute('id');replacement.setAttribute('aria-hidden','true');
      replacement.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
      canvas.parentNode.insertBefore(replacement,canvas.nextSibling);
      ctx=replacement.getContext('2d');
    }
    const {w,h,fw}=d,rand=random(40);
    const specks=Array.from({length:65},()=>[rand(),rand(),rand()]);
    function draw(t,c,W,H){
      if(replacement&&(replacement.width!==W||replacement.height!==H)){replacement.width=W;replacement.height=H;}
      const screen=p=>{const q=c.project(p);return [q[0]*W,q[1]*H]};
      const o=screen([0,0,0]),rx=screen([.01,0,0]),uy=screen([0,.01,0]);
      const local=(x,y)=>[o[0]+100*((rx[0]-o[0])*x+(uy[0]-o[0])*y),o[1]+100*((rx[1]-o[1])*x+(uy[1]-o[1])*y)];
      function polygon(pts,fill){
        ctx.beginPath();
        pts.forEach((p,i)=>{const q=local(p[0],p[1]);if(i)ctx.lineTo(...q);else ctx.moveTo(...q)});
        ctx.closePath();ctx.fillStyle=fill;ctx.fill();
      }
      const g=ctx.createRadialGradient(.45*W,H*.22,0,W*.5,.36*H,.72*H);
      g.addColorStop(0,'#40544a');g.addColorStop(.55,'#123237');g.addColorStop(1,'#031117');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
      const gold=ctx.createLinearGradient(0,0,W,H);
      for(const [x,y] of [[0,'#98602d'],[.31,'#fff1ae'],[.47,'#b87e35'],[.74,'#e7c176'],[1,'#614423']])gold.addColorStop(x,y);
      const outline=(m,z,clr)=>polygon([[-w-m,-h-m,z],[w+m,-h-m,z],[w+m,h+m,z],[-w-m,h+m,z]],clr);
      ctx.shadowColor='#000';ctx.shadowBlur=20;ctx.shadowOffsetY=H*.023;outline(fw,-.06,'#412308');ctx.shadowBlur=0;ctx.shadowOffsetY=0;
      for(const [q,color] of [[1,gold],[.88,'#69451c'],[.81,gold],[.62,'#8d5724'],[.47,'#241b0d'],[.26,gold],[.20,'#b5792c'],[.13,gold],[0,'#130e0b']])outline(fw*q,0,color);
      function affine(ori,x,y,factor){
        const point=p=>{const q=screen(p),v=local(p[0],p[1]);return [mix(q[0],v[0],factor),mix(q[1],v[1],factor)]};
        const e=point(ori),a=point(x),b=point(y);
        ctx.setTransform(a[0]-e[0],a[1]-e[1],b[0]-e[0],b[1]-e[1],e[0],e[1]);
      }
      if(t<3.65){
        const list=d.pieces.map(p=>[p,pose(p,t)]).sort((a,b)=>a[1].pos[2]-b[1].pos[2]);
        for(const [p,m] of list){
          ctx.save();
          const a=m.pos,ex=a.map((q,i)=>q+m.x[i]*.01),ey=a.map((q,i)=>q+m.y[i]*.01);
          affine(a,ex,ey,ease((t-p.delay)/2.13));ctx.scale(100,100);
          ctx.beginPath();for(const q of p.outline)ctx.lineTo(q[0]-p.x,q[1]-p.y);
          ctx.closePath();ctx.lineWidth=.013*(1-ease((t-p.delay)/2.07));ctx.strokeStyle='#bc8738';if(t<p.delay+2.07)ctx.stroke();
          ctx.clip();ctx.scale(1,-1);ctx.drawImage(img,-w-p.x,p.y-h,2*w,2*h);
          ctx.restore();
        }
      } else {
        // Affine view around the optical centre. Account for off-axis viewing.
        const a=screen([.01,0,0]),b=screen([0,-.01,0]);
        ctx.save();ctx.setTransform((a[0]-o[0])*100,(a[1]-o[1])*100,(b[0]-o[0])*100,(b[1]-o[1])*100,o[0],o[1]);
        ctx.drawImage(img,-w,-h,2*w,2*h);ctx.restore();
      }
      ctx.fillStyle='#ffd785';
      for(const [x,y,q] of specks){
        ctx.globalAlpha=.22+.21*cos(6*y+1.3*t);
        ctx.beginPath();ctx.arc(W*(x+.026*cos(y*TAU+t*.61)),H*(y+.013*sin(x*TAU+t)),(1.1+q)*W/890,0,TAU);ctx.fill();
      }
      ctx.globalAlpha=1;
    }
    return {draw,dispose(){if(replacement)replacement.remove()}};
  }
  global.startGallery3D=function(canvas,img,opts){
    opts=opts||{};
    const a=(img.naturalWidth||img.width)/(img.naturalHeight||img.height);
    const h=Math.min(1,1.09/a),w=h*a,fw=Math.min(.111,Math.min(w,h)*.18);
    const oh=h+fw,ow=w+fw,d={w,h,fw,ow,oh,pieces:cuts(w,h),floor:-oh-.91,dama:opts.id==='dama'};
    let gl=null,view=null,dead=false,done=false,raf=0,frame=-1,sizeDirty=true;
    let tm=0,prev=-1,W=0,H=0,hold=null,idle=0;
    const drag={x:0,y:0},oldTouch=canvas.style.touchAction;
    canvas.style.touchAction='none';
    try{
      gl=canvas.getContext('webgl',{antialias:true,alpha:false,stencil:false,depth:true,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
      if(gl)view=renderer(gl,img,d);
    }catch(e){console.warn('Gallery fallback',e);}
    if(!view)view=fallback(canvas,img,d);
    function resize(){
      const ww=canvas.clientWidth||global.innerWidth||360,hh=canvas.clientHeight||global.innerHeight||720;
      const px=Math.min(2.5,global.devicePixelRatio||1,Math.sqrt((gl?1700000:970000)/(ww*hh)));
      W=Math.max(1,Math.round(ww*px));H=Math.max(1,Math.round(hh*px));
      if(canvas.width!==W)canvas.width=W;if(canvas.height!==H)canvas.height=H;sizeDirty=false;
    }
    function queue(){if(!dead&&!document.hidden&&!raf)raf=global.requestAnimationFrame(tick)}
    function tick(ms){
      raf=0;
      if(dead||document.hidden)return;
      if(prev<0)prev=ms;
      const dt=Math.max(0,(ms-prev)/1000);prev=ms;tm+=dt;
      idle+=dt;
      if(!hold){
        const k=Math.exp(-dt*3.15);
        drag.x*=k;drag.y*=k;
      }
      if(sizeDirty)resize();
      if(ms-frame>=(done&&!hold?47:22)||frame<0||(!done&&tm>=13)){
        frame=ms;
        const c=camera(tm,W/H,d,drag);
        view.draw(tm,c,W,H);
      }
      if(!done&&tm>=13){
        done=true;
        if(typeof opts.onFinish==='function')opts.onFinish();
      }
      if(!done||idle<26||hold)queue();
    }
    function wake(){if(!raf)prev=-1;idle=0;frame=-1;queue()}
    function changed(){sizeDirty=true;wake()}
    function visible(){
      prev=-1;
      if(document.hidden){global.cancelAnimationFrame(raf);raf=0;}else wake();
    }
    function down(ev){
      if(!done||hold)return;
      hold={id:ev.pointerId,x:ev.clientX,y:ev.clientY,a:drag.x,b:drag.y};
      try{canvas.setPointerCapture(ev.pointerId)}catch(e){}
      wake();
    }
    function move(ev){
      if(!hold||ev.pointerId!==hold.id)return;
      drag.x=clamp(hold.a-(ev.clientX-hold.x)/Math.max(200,canvas.clientWidth)*1.7,-.69,.69);
      drag.y=clamp(hold.b+(ev.clientY-hold.y)/Math.max(300,canvas.clientHeight)*1.3,-.31,.31);
      wake();
    }
    function up(ev){if(hold&&hold.id===ev.pointerId){hold=null;wake()}}
    function lost(ev){
      ev.preventDefault();
      if(dead||!gl)return;
      view.dispose();gl=null;view=fallback(canvas,img,d);wake();
    }
    const bindings=[[global,'resize',changed],[document,'visibilitychange',visible],[canvas,'pointerdown',down],[canvas,'pointermove',move],[canvas,'pointerup',up],[canvas,'pointercancel',up],[canvas,'lostpointercapture',up],[canvas,'webglcontextlost',lost]];
    for(const [el,event,fn] of bindings)el.addEventListener(event,fn);
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(changed):null;
    if(observer)observer.observe(canvas);
    queue();
    function dispose(){
      if(dead)return;
      dead=true;global.cancelAnimationFrame(raf);
      if(observer)observer.disconnect();
      for(const [el,event,fn] of bindings)el.removeEventListener(event,fn);
      canvas.style.touchAction=oldTouch;hold=null;view.dispose();view=null;
      canvas.width=canvas.height=1;
    }
    dispose.finish=function(){
      if(dead||done)return;
      tm=13;prev=-1;frame=-1;wake();
    };
    return dispose;
  };
})(window);
