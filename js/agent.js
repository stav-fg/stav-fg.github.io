/* The paper agent: a small folded-paper figure built from flat planes and drawn in code, so he can really turn, bend his knees and sit, with sharp creases at any size.
   Units: the top of his head is 410; (0,0) is the ground under him. In his own space x is to his left, y is up, z is forward. */
const Agent=(()=>{
const FULL=410,R=Math.PI/180,mix=(a,b,k)=>a+(b-a)*k,clamp=(v,a,b)=>v<a?a:v>b?b:v;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(a[0],a[1],a[2]),unit=a=>mul(a,1/(len(a)||1));
/* 3 x 3 turns, kept as three columns */
const rx=a=>{const c=Math.cos(a*R),s=Math.sin(a*R);return[[1,0,0],[0,c,s],[0,-s,c]]},ry=a=>{const c=Math.cos(a*R),s=Math.sin(a*R);return[[c,0,-s],[0,1,0],[s,0,c]]},rz=a=>{const c=Math.cos(a*R),s=Math.sin(a*R);return[[c,s,0],[-s,c,0],[0,0,1]]};
const ap=(m,p)=>[m[0][0]*p[0]+m[1][0]*p[1]+m[2][0]*p[2],m[0][1]*p[0]+m[1][1]*p[1]+m[2][1]*p[2],m[0][2]*p[0]+m[1][2]*p[1]+m[2][2]*p[2]],mm=(a,b)=>b.map(c=>ap(a,c));
/* paper colours: in the light, in the shade */
const INK={lilac:[[223,211,242],[160,141,203]],pale:[[231,221,249],[178,160,219]],violet:[[126,97,187],[74,49,134]],deep:[[96,68,158],[52,32,102]],apricot:[[250,190,136],[222,138,84]]};
const LIGHT=unit([-.42,.74,.55]);
/* solids: points and faces. A ring is a rounded rectangle cut to eight corners */
const ring=(w,h,cx,cy,k=.42)=>{const a=w*(1-k),b=h*(1-k);return[[-a,-h],[a,-h],[w,-b],[w,b],[a,h],[-a,h],[-w,b],[-w,-b]].map(p=>[p[0]+cx,p[1]+cy])};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const loft=(rings,axis,fold=1)=>{const P=[],F=[],n=rings[0].p.length;rings.forEach(r=>r.p.forEach(q=>P.push(axis==='z'?[q[0],q[1],r.at]:[q[0],r.at,-q[1]])));
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n;if(fold&&(rings[i].fold??1)&&j%2)(j%4===1)===(i%2===0)?F.push([a,b,c],[a,c,d]):F.push([a,b,d],[b,c,d]);else F.push([a,b,c,d])}
  F.push([...Array(n).keys()]);F.push([...Array(n).keys()].map(j=>(rings.length-1)*n+j));return solid(P,F)};
const solid=(P,F)=>{const c=mul(P.reduce(add),1/P.length);return{P,F:F.map(f=>{const n=cross(sub(P[f[1]],P[f[0]]),sub(P[f[2]],P[f[1]])),m=mul(f.map(i=>P[i]).reduce(add),1/f.length);return dot(n,sub(m,c))<0?[...f].reverse():f}),T:F.map(()=>rnd()-.5),c}};
const HEAD=loft([{at:-76,p:ring(58,44,0,6,.5)},{at:4,p:ring(106,84,0,1,.46)},{at:70,p:ring(88,67,0,-2,.3),fold:0}],'z');
const TORSO=loft([{at:-6,p:ring(36,28,0,0,.45)},{at:38,p:ring(62,49,0,0,.45)},{at:118,p:ring(36,30,0,0,.45)}],'y');
const disc=(r,x0,x1,n=8)=>{const P=[],F=[];for(const x of[x0,x1])for(let i=0;i<n;i++)P.push([x,r*Math.cos(i/n*2*Math.PI+.26),r*Math.sin(i/n*2*Math.PI+.26)]);for(let i=0;i<n;i++)F.push([i,(i+1)%n,(i+1)%n+n,i+n]);F.push([...Array(n).keys()],[...Array(n).keys()].map(i=>i+n));return solid(P,F)};
const EAR=[disc(43,92,113),disc(33,110,119)],EARR=[disc(43,-113,-92),disc(33,-119,-110)];
/* the boot: an oval sole, folded up to the ankle */
const BOOT=(()=>{const n=8,sole=(k,y,cz=0)=>[...Array(n).keys()].map(i=>{const a=(i+.5)/n*2*Math.PI,z=Math.cos(a);return[(z>0?27:24)*k*Math.sin(a),y,8+cz+40*k*z]}),A=sole(.93,-31),B=sole(1,-25),C=B.map(q=>{const z=q[2];return[q[0]*.9,z>18?-9-(z-18)*.22:-6,z>18?z*.93:z*.95]}),D=[...Array(n).keys()].map(i=>{const a=(i+.5)/n*2*Math.PI;return[20*Math.sin(a),6,-6+19*Math.cos(a)]}),P=[...A,...B,...C,...D],F=[[...Array(n).keys()],[...Array(n).keys()].map(i=>i+3*n)];for(let k=0;k<3;k++)for(let i=0;i<n;i++){const q=[k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i];k===2?F.push([q[0],q[1],q[2]],[q[0],q[2],q[3]]):F.push(q)}return solid(P,F)})();
const BALL=(()=>{const t=1.618,P=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(p=>mul(unit(p),1)),F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]],Q=[...P],G=[];F.forEach(g=>G.push(g));return solid(Q.map(p=>mul(p,21)),G)})();
/* a limb between two points: a folded paper tube, wider in the middle */
const tube=(A,B,a,b,up,mid=1.18)=>{const d=unit(sub(B,A));let s=cross(up,d);s=len(s)<.05?[1,0,0]:unit(s);const t=cross(d,s),P=[],F=[],n=4;const M=add(A,mul(sub(B,A),.55));for(const[o,r]of[[A,a],[M,(a+b)/2*mid],[B,b]])for(let i=0;i<n;i++){const g=(i+.5)/n*2*Math.PI;P.push(add(o,add(mul(s,r*Math.cos(g)*1.22),mul(t,r*Math.sin(g)*1.16))))}
  for(let k=0;k<2;k++)for(let i=0;i<n;i++)F.push([k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i]);F.push([0,1,2,3],[8,9,10,11]);return{P,F}};
const MITT=solid([[-15,-2,-17],[15,-2,-17],[17,-2,14],[-17,-2,14],[-15,22,-19],[15,22,-19],[17,24,16],[-17,24,16],[-11,42,-14],[11,42,-14],[12,42,8],[-12,42,8]],[[0,1,2,3],[8,9,10,11],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,9,8],[5,6,10,9],[6,7,11,10],[7,4,8,11]]);
const THUMB=solid([[-6,4,10],[6,4,10],[7,10,24],[-7,10,24],[-5,22,12],[5,22,12],[5,30,24],[-5,30,24]],[[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]);
/* elbow or knee: where the middle joint goes */
const bend=(A,B,a,b,hint)=>{let d=sub(B,A),L=len(d);const m=(a+b)*.995;if(L>m){B=add(A,mul(d,m/L));d=sub(B,A);L=m}const x=(a*a-b*b+L*L)/(2*L),h=Math.sqrt(Math.max(0,a*a-x*x)),u=unit(d);let v=sub(hint,mul(u,dot(hint,u)));v=len(v)<.01?[0,0,-1]:unit(v);return[add(add(A,mul(u,x)),mul(v,h)),B]};
/* poses. yaw: how far he is turned to the side; lean, roll of the body; head turn, nod, tilt; hips; each hand: side, height, forward; feet: forward, height, tip; eyes */
const BASE={yaw:58,lean:2,roll:0,hy:-8,hp:4,hr:0,hip:119,back:0,Rs:70,Ry:122,Rf:16,Ls:70,Ly:122,Lf:16,Fr:0,Fl:0,Yr:0,Yl:0,Tr:0,Tl:0,gap:27,fs:0,fy:0,re:0,ex:0,ey:0};
const P=o=>({...BASE,...o});
const POSE={
 stand:P({}),
 walk:P({yaw:62,lean:7,Rs:66,Ls:66}),
 look:P({yaw:44,lean:4,hy:-22,hp:2,hr:-5}),
 push:P({yaw:64,lean:22,hip:108,back:-34,re:18,hp:-2,hy:-14,Rs:30,Ry:158,Rf:170,Ls:34,Ly:186,Lf:160,Fr:-22,Fl:-22}),
 low:P({yaw:64,lean:32,hip:102,back:-38,re:18,hp:6,hy:-12,Rs:30,Ry:104,Rf:172,Ls:34,Ly:128,Lf:160,Fr:-22,Fl:-22}),
 fly:P({yaw:58,lean:30,hip:120,hp:-10,hy:-6,Rs:92,Ry:150,Rf:-34,Ls:92,Ly:158,Lf:-26,Fr:-62,Fl:-38,Yr:46,Yl:30,Tr:-48,Tl:-40}),
 leap:P({yaw:56,lean:-6,hip:122,hp:-12,Rs:84,Ry:208,Rf:46,Ls:84,Ly:204,Lf:40,Fr:-26,Fl:16,Yr:18,Yl:30,Tr:-34,Tl:-20}),
 land:P({yaw:58,lean:14,hip:84,back:-8,hp:6,Rs:96,Ry:120,Rf:6,Ls:96,Ly:124,Lf:10}),
 crouch:P({yaw:44,lean:20,hip:62,back:-26,hp:4,hy:-6,Rs:84,Ry:64,Rf:-14,Ls:70,Ly:112,Lf:66,Fr:14,Fl:22}),
 /* sitting beside her: legs out in front, one hand over her knee at the keyboard, both looking at the screen */
 sit:P({yaw:36,lean:7,roll:-5,hip:32,hy:2,hp:6,hr:-10,Rs:-60,Ry:108,Rf:112,Ls:66,Ly:62,Lf:44,Fr:58,Fl:66,Yr:4,Yl:5,Tr:-70,Tl:-72,gap:44,fs:-40,fy:-30,re:16}),
 type:P({yaw:36,lean:10,roll:-7,hip:32,hy:4,hp:9,hr:-11,Rs:-70,Ry:116,Rf:116,Ls:66,Ly:62,Lf:44,Fr:58,Fl:66,Yr:4,Yl:5,Tr:-70,Tl:-72,gap:44,fs:-40,fy:-30,re:19}),
 /* behind the edge of a picture: only his head and his two hands show */
 peek:P({yaw:14,lean:4,hy:6,hp:5,hr:-5,Rs:104,Ry:176,Rf:52,Ls:104,Ly:176,Lf:52,re:8}),
 /* straightening a picture: both hands on its low corner */
 lift:P({yaw:62,lean:6,hy:-12,hp:-9,Rs:38,Ry:270,Rf:92,Ls:44,Ly:258,Lf:88,re:14}),
 hello:P({yaw:24,lean:0,hy:4,hp:2,hr:4,Rs:76,Ls:76}),
 /* leaning in from the side of the page, one hand up */
 wave:P({yaw:-14,lean:0,hy:-4,hp:3,hr:7,Rs:162,Ry:326,Rf:30,Ls:76,Ly:130,Lf:20,re:26}),
 up:P({yaw:40,lean:-4,hip:116,hp:-14,hy:4,Rs:60,Ry:214,Rf:66,Ls:60,Ly:210,Lf:66})};
const KEYS=Object.keys(BASE);
/* paper grain, made once */
let GR;const grain=()=>{if(GR)return GR;const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d'),d=x.createImageData(160,160);let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647,n=Float32Array.from({length:25600},r);for(let i=0;i<25600;i++){const q=(n[i]*1.2+n[(i+1)%25600]+n[(i+160)%25600]+n[(i+161)%25600]*.8)/4-.5,v=q>0?255:40;d.data.set([v,v,v>200?255:80,Math.min(70,Math.abs(q)*150)],i*4)}x.putImageData(d,0,0);return GR=c};
return class{
 static loaded=Promise.resolve();static POSE=POSE;static FULL=FULL;
 constructor(h){this.c=document.createElement('canvas');this.c.className='agent';this.x=this.c.getContext('2d');this.p={...POSE.stand};this.v=Object.fromEntries(KEYS.map(k=>[k,0]));this.to='stand';this.ph=.25;this.f=1;this.fv=0;this.ft=1;this.gait=0;this.blink=0;this.tap=0;this.sm=0;this.tp=0;this.wv=0;this.wt=0;this.o={};this.air=0;this.w=11;this.an=0;this.av=0;this.px=0;this.ao=0;this.size(h);this.draw()}
 size(h){const d=Math.min(3,Math.max(2,devicePixelRatio||1)),w=Math.ceil(h*1.5),t=Math.ceil(h*1.42);if(this.h===h&&this.d===d)return;this.h=h;this.d=d;this.k=h/FULL;for(const c of[this.c,this.c2].filter(Boolean)){c.width=w*d;c.height=t*d;c.style.cssText=`width:${w}px;height:${t}px;left:${-w/2}px;top:${-h*1.28}px`}this.dirty=1}
 /* a second sheet for the arm that lies in front of her knee */
 front(){this.c2=document.createElement('canvas');this.c2.className='agent';this.x2=this.c2.getContext('2d');const h=this.h;this.h=0;this.size(h);return this.c2}
 pose(n){this.to=n}
 face(d){this.ft=d}
 set(n){this.to=n;Object.assign(this.p,POSE[n],this.o);for(const k of KEYS)this.v[k]=0;this.f=this.ft;this.fv=0;this.gait=0;this.dirty=1}
 copy(o){Object.assign(this.p,o.p);Object.assign(this.v,o.v);for(const k of['to','ph','f','fv','ft','gait','blink','air','an','av'])this[k]=o[k];this.dirty=1}
 /* he moved dx pixels along the ground: his feet go back exactly that far */
 walk(dx){if(!dx)return;const s=Math.sin(Math.max(30,this.p.yaw)*R);this.ph+=dx*Math.sign(this.f||1)/this.k/s/168;this.gait=Math.min(1,this.gait+Math.abs(dx)/this.k/60);this.moved=1;this.dirty=1}
 /* sideways speed, for the antenna: it trails a little and settles */
 drift(v){this.ao=Number.isFinite(v)?clamp(-v*.02,-16,16):0}
 tick(dt){let live=this.dirty;const w=this.w,T={...POSE[this.to],...this.o};for(const k of KEYS){const d=T[k]-this.p[k];this.v[k]+=(w*w*d-2*w*this.v[k])*dt;this.p[k]+=this.v[k]*dt;if(Math.abs(d)>.05||Math.abs(this.v[k])>.3)live=1}
  {const q=9.5,d=this.ft-this.f;this.fv+=(q*q*d-2*q*this.fv)*dt;this.f+=this.fv*dt;if(Math.abs(d)>.004||Math.abs(this.fv)>.01)live=1;else this.f=this.ft}
  {const a=this.ao-this.v.lean*.05;this.av+=((a-this.an)*190-this.av*13)*dt;this.an+=this.av*dt;if(Math.abs(a-this.an)>.08||Math.abs(this.av)>.3)live=1}
  if(!this.moved&&this.gait>0){this.gait=Math.max(0,this.gait-dt*4.5);live=1}this.moved=0;
  if(this.blink>0){this.blink=Math.max(0,this.blink-dt);live=1}
  if(this.tap>0){this.tap=Math.max(0,this.tap-dt);this.tp+=dt;live=1}
  if(live)this.draw();this.dirty=0;return!!live}
 draw(){const{p,k,d,h}=this,f=this.f,yaw=p.yaw*f,m=f<0?-1:1,side=clamp(Math.abs(f)*3,0,1),W=this.c.width,g=this.gait,list=[];
  /* turned to the left, his other side faces us: swap the two sides so that the near hand stays the near hand */
  const near=f>=0?['R',-1]:['L',1],far=f>=0?['L',1]:['R',-1],A=(n,q)=>p[(n===near[0]?'R':'L')+q],ft=(n,q)=>p[q+(n===near[0]?'r':'l')];
  const Y=ry(yaw),CAM=rx(9),bob=g*-2.2*(1-Math.cos(this.ph*4*Math.PI))*.5,step=Math.sin(this.ph*2*Math.PI)*g;
  const hipY=p.hip+bob,B=mm(Y,mm(rx(p.lean+g*1.2),rz(p.roll*m+step*1.6))),O=ap(Y,[0,hipY,p.back]),atB=q=>add(O,ap(B,q)),atY=q=>ap(Y,q),V=q=>ap(CAM,q);
  const put=(P,F,T,ink,z=0,o={})=>{const Q=P.map(V);list.push({Q,F,T,ink,z:Q.reduce((s,q)=>s+q[2],0)/Q.length+z,...o})};
  const wear=(S,M,at,ink,z,o)=>put(S.P.map(q=>add(at,ap(M,q))),S.F,S.T,ink,z,o);
  /* legs */
  for(const[n,s]of[near,far]){const u=(((this.ph+(s>0?.5:0))%1)+1)%1;let F,U=0,T=0;const amp=42;if(u<.5)F=amp*(1-4*u);else{const q=(u-.5)*2,e=q*q*(3-2*q);F=amp*(-1+2*e);U=17*Math.sin(Math.PI*q);T=q<.55?-20*Math.sin(Math.PI*q/.55):12*Math.sin(Math.PI*(q-.55)/.45)}
   F=F*g+ft(n,'F');U=U*g+ft(n,'Y');T=T*g+ft(n,'T');const hip=atB([s*25,0,0]),tip=mm(ry(p.fy*m),rx(T)),BM=mm(Y,tip),ank=atY([s*p.gap+p.fs*m,32+U,F]),[kn,an]=bend(hip,ank,46,46,atY([s*.12,.12,1])),up=atY([1,0,0]);
   const th=tube(hip,kn,22,21,up,1);put(th.P,th.F,null,'lilac',s===near[1]?0:-6);const sh=tube(add(kn,mul(unit(sub(hip,an)),5)),an,21,23,up,1);put(sh.P,sh.F,null,'lilac',(s===near[1]?0:-6)+2);
   wear(BOOT,BM,add(an,ap(BM,[0,-2,0])),'violet',s===near[1]?10:2)}
  /* body */
  wear(disc(27,-31,31,8),B,atB([0,2,0]),'deep',-14);wear(TORSO,B,O,'lilac',0,{shade:q=>q});
  {const t=tube(atB([0,112,0]),atB([0,130,3]),25,25,atY([0,0,1]),1);put(t.P,t.F,null,'deep',4)}
  /* arms: shoulder, elbow, wrist, hand */
  for(const[n,s]of[near,far]){const sh=atB([s*55,94,0]),sw=-step*s*20,tp=this.tap>0&&n===near[0]?Math.min(1,this.tap*5)*Math.max(0,Math.sin(this.tp*2*Math.PI*3.1))*7*(.6+.4*Math.sin(this.tp*4.3)):0;const wv=n===near[0]?this.wv*Math.sin(this.wt*2*Math.PI*1.9)*34:0;let H=add(atY([s*(A(n,'s')+wv),A(n,'y')+bob-tp,A(n,'f')+sw+p.back*.5]),[0,0,0]);
   const wrist=add(sh,mul(sub(H,sh),Math.min(1,(108+2*p.re)/Math.max(1,len(sub(H,sh)))))),[el,wr]=bend(sh,wrist,55+p.re,54+p.re,add(atY([s*.75,-.75,-.55]),[0,0,0])),up=atY([1,0,0]),z=n===near[0]?26:-18,o=n===near[0]?{arm:1}:{};
   const j=tube(add(sh,mul(unit(sub(sh,el)),7)),add(sh,mul(unit(sub(el,sh)),9)),20,20,up,1.05);put(j.P,j.F,null,'violet',z-6,o);const a=tube(add(sh,mul(unit(sub(el,sh)),6)),el,17,19,up);put(a.P,a.F,null,'pale',z,o);
   const e=tube(add(el,mul(unit(sub(sh,el)),6)),add(el,mul(unit(sub(wr,el)),6)),15,15,up,1.1);put(e.P,e.F,null,'violet',z-2,o);const b=tube(add(el,mul(unit(sub(wr,el)),4)),wr,18,16,up);put(b.P,b.F,null,'pale',z+4,o);
   /* the hand carries on from the forearm; when he pushes, the palm stands up flat */
   let dir=unit(sub(wr,el));const flat=clamp((p.lean-10)/8,0,1)*clamp((A(n,'f')-70)/30,0,1);if(flat)dir=unit(add(mul(dir,1-flat),mul(add([0,1,0],mul(atY([0,0,1]),.18)),flat)));const sx=unit(cross(dir,atY([0,0,1]).map((q,i)=>q+(i===1?.01:0)))),M=[len(sx)?sx:[1,0,0],dir,cross(len(sx)?sx:[1,0,0],dir)];
   {const at=flat?add(wr,mul(dir,-16*flat)):wr;wear(MITT,M,at,'violet',z+8,o);wear(THUMB,M,at,'violet',z+(M[2][2]>0?9:7),o)}}
  /* head: stays level while the body leans; ears, antenna */
  const HM=mm(ry(yaw+p.hy*m),mm(rx(p.hp+p.lean*.12),rz(p.hr*m-step*1.1))),N=atB([0,124,4]),HO=add(N,ap(HM,[0,78,6])),L=60;
  const bl=this.blink>0?1-Math.sin(Math.PI*Math.min(1,this.blink/.22))*.92:1;
  for(const[E,s]of[[EAR,1],[EARR,-1]]){const zf=ap(CAM,ap(HM,[s,0,0]))[2],o={dz:zf};wear(E[0],HM,HO,'violet',L+zf*30,{arm:1});wear(E[1],HM,HO,'pale',L+zf*30+.6,{arm:1})}
  wear(HEAD,HM,HO,'lilac',L,{arm:1,face:{HM,HO,bl,sm:this.sm,ex:p.ex,ey:p.ey}});
  {const a=add(HO,ap(HM,[0,76,-4])),tilt=mm(HM,mm(rz((-9*1)*1-this.an*m*side),rx(-6))),b=add(a,ap(tilt,[0,34,0])),t=tube(a,b,8,5,atY([0,0,1]),1);put(t.P,t.F,null,'violet',L+4,{arm:1});wear(BALL,tilt,add(a,ap(tilt,[0,49,0])),'apricot',L+5,{arm:1})}
  list.sort((a,b)=>a.z-b.z);
  const xs=[this.x,this.x2].filter(Boolean),S=k*d;xs.forEach(x=>{x.setTransform(1,0,0,1,0,0);x.globalCompositeOperation='source-over';x.clearRect(0,0,W,this.c.height);x.setTransform(S,0,0,S,W/2,h*1.28*d);x.lineJoin='round'});
  /* the shadow under him */
  if(this.air<.98){const x=this.x,c=ap(Y,[0,0,(p.Fr+p.Fl)*.3+p.back*.4]);x.fillStyle=`rgb(60 36 110/${(.17*(1-this.air)).toFixed(3)})`;x.beginPath();x.ellipse(c[0],2,74+Math.abs(p.Fr)*.28,8,0,0,7);x.fill()}
  const lw=Math.max(1.3,.8/k),edge=clamp(k*.7,.2,.42);
  const paint=(x,o)=>{const[hi,lo]=INK[o.ink],Q=o.Q;o.F.forEach((f,i)=>{const a=Q[f[0]],n0=cross(sub(Q[f[1]],a),sub(Q[f[2]],Q[f[1]]));let n=n0;if(o.T==null){const c=mul(Q.reduce(add),1/Q.length),mid=mul(f.map(j=>Q[j]).reduce(add),1/f.length);if(dot(n,sub(mid,c))<0)n=mul(n,-1)}if(n[2]<=0)return;n=unit(n);
    let l=.5+.5*dot(n,LIGHT);l=clamp((l-.28)/.7,0,1);l=l*l*(3-2*l)*.6+l*.4;if(o.T)l+=o.T[i]*.2;if(o.shade){const my=f.reduce((s,j)=>s+Q[j][1],0)/f.length;l-=clamp((my-(hipY+66))/60,0,1)*.3}l=clamp(l,0,1);
    x.beginPath();f.forEach((j,q)=>q?x.lineTo(Q[j][0],-Q[j][1]):x.moveTo(Q[j][0],-Q[j][1]));x.closePath();const c=hi.map((q,j)=>Math.round(mix(lo[j],q,l)));x.fillStyle=`rgb(${c})`;x.fill();x.lineWidth=lw;x.strokeStyle=`rgb(${c.map(q=>Math.round(mix(q,255,edge*(o.ink==='lilac'||o.ink==='pale'?1:.45))))})`;x.stroke()});
   if(o.face){const{HM,HO,bl,sm,ex,ey}=o.face,nz=ap(CAM,ap(HM,[0,0,1]))[2];if(nz>.02){const at=(u,v,z=70.6)=>V(add(HO,ap(HM,[u,v-2,z]))),poly=(pts,fill)=>{x.beginPath();pts.forEach((q,i)=>i?x.lineTo(q[0],-q[1]):x.moveTo(q[0],-q[1]));x.closePath();x.fillStyle=fill;x.fill()};
     const rr=(w,h,r,z,oy=0)=>{const o=[];for(const[cx,cy,a]of[[w-r,h-r,0],[-w+r,h-r,90],[-w+r,-h+r,180],[w-r,-h+r,270]])for(let i=0;i<=1;i++)o.push(at(cx+r*Math.cos((a+i*90)*R),cy+oy+r*Math.sin((a+i*90)*R),z));return o};
     poly(rr(78.5,56.5,27,70.5),'rgb(238 231 252/.85)');poly(rr(76,54,26,70.6),'#2b2731');
     x.save();x.beginPath();rr(76,54,26,70.6).forEach((q,i)=>i?x.lineTo(q[0],-q[1]):x.moveTo(q[0],-q[1]));x.closePath();x.clip();poly([at(-80,60),at(-6,60),at(-46,-60),at(-80,-60)],'rgb(255 255 255/.035)');x.restore();
     for(const s of[-1,1]){const o=[];for(let i=0;i<20;i++){const a=i/20*2*Math.PI;o.push(at(s*34+ex*8+mix(12.5,15.5,sm)*Math.cos(a),1+ey*6+(Math.sin(a)<0?mix(Math.max(1.6,19.5*bl),-6,sm):mix(Math.max(1.6,19.5*bl),15,sm))*Math.sin(a)-4*sm,71))}poly(o,'#f7b47c')}}}};
  for(const o of list)paint(o.arm&&this.x2?this.x2:this.x,o);
  xs.forEach(x=>{x.setTransform(1,0,0,1,0,0);x.globalCompositeOperation='source-atop';const q=x.createPattern(grain(),'repeat');q.setTransform&&q.setTransform(new DOMMatrix().scale(d*.36));x.fillStyle=q;x.globalAlpha=.44;x.fillRect(0,0,W,this.c.height);x.globalAlpha=1;x.globalCompositeOperation='source-over'})}
 }})();
