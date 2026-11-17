// 図の部品(毎日3分数学・共通)。問題の行に [図の名前, 引数…] を書くと、FIG[名前](引数…) が SVG(線の図)を返す
// 画像ファイルは使わない。中身は、移す前の数学Aのアプリの FIG を写したもの(共通接線の図だけ、解説で使う点 H と垂線 O′H を描き足した)
/* 図(SVG)を作る関数。画像ファイルは使わず、問題ごとに FIG[名前](強調) で描く */
const FIG=(()=>{
const C1='#dc2626',C2='#2563eb',INK='#172033';
const f=n=>Math.round(n*10)/10;
const svg=(w,h,body)=>`<svg class="fig" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" font-family="Georgia,'Times New Roman',serif" font-size="13" stroke-linecap="round">${body}</svg>`;
const line=(a,b,o={})=>`<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke="${o.c||INK}" stroke-width="${o.w||1.4}"${o.dash?' stroke-dasharray="4 3"':''}/>`;
const circ=(c,r,o={})=>`<circle cx="${f(c[0])}" cy="${f(c[1])}" r="${f(r)}" fill="none" stroke="${o.c||INK}" stroke-width="${o.w||1.4}"/>`;
const dot=p=>`<circle cx="${f(p[0])}" cy="${f(p[1])}" r="2" fill="${INK}"/>`;
const txt=(p,s,o={})=>`<text x="${f(p[0])}" y="${f(p[1])}" text-anchor="middle" dominant-baseline="central" fill="${o.c||INK}" font-style="${o.it?'italic':'normal'}">${s}</text>`;
const onC=(c,r,deg)=>[c[0]+r*Math.cos(deg*Math.PI/180),c[1]-r*Math.sin(deg*Math.PI/180)];
const lab=(c,p,s,k=13)=>{const dx=p[0]-c[0],dy=p[1]-c[1],L=Math.hypot(dx,dy)||1;return txt([p[0]+dx/L*k,p[1]+dy/L*k],s)};
const add=(a,b,t=1)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
/* 直線 P+t*u と円の交点(tの小さい順) */
const hit=(P,u,c,r)=>{const dx=P[0]-c[0],dy=P[1]-c[1],b=dx*u[0]+dy*u[1],q=dx*dx+dy*dy-r*r,s=Math.sqrt(b*b-q);return[-b-s,-b+s].map(t=>[P[0]+t*u[0],P[1]+t*u[1]])};
const dir=deg=>[Math.cos(deg*Math.PI/180),-Math.sin(deg*Math.PI/180)];

/* ---- 平面図形 ---- */
const F={};
/* 接線と弦: 円に内接する△ABC、Aでの接線 S−A−T */
F.tangent=(o={})=>{const c=[110,72],r=52,A=onC(c,r,270),B=o.diam?onC(c,r,90):onC(c,r,25),C=o.iso?onC(c,r,140):onC(c,r,155);
 let s=circ(c,r)+line([18,A[1]],[202,A[1]])+line(A,B)+line(B,C)+line(C,A);
 if(o.diam)s+=dot(c)+txt([c[0]+11,c[1]],'O');
 return svg(220,140,s+lab(c,A,'A',0).replace(/y="[^"]+"/,`y="${A[1]+12}"`)+lab(c,B,'B')+lab(c,C,'C')+txt([196,A[1]+12],'T')+txt([24,A[1]+12],'S'))};
/* 方べき(Pが円の内部) */
F.powerIn=()=>{const c=[110,70],r=56,A=onC(c,r,150),B=onC(c,r,-25),Cc=onC(c,r,205),D=onC(c,r,55);
 const d1=[B[0]-A[0],B[1]-A[1]],d2=[D[0]-Cc[0],D[1]-Cc[1]],den=d1[0]*d2[1]-d1[1]*d2[0],t=((Cc[0]-A[0])*d2[1]-(Cc[1]-A[1])*d2[0])/den,P=add(A,B,t);
 return svg(220,140,circ(c,r)+line(A,B)+line(Cc,D)+dot(P)+txt([P[0]+2,P[1]+13],'P')+lab(c,A,'A')+lab(c,B,'B')+lab(c,Cc,'C')+lab(c,D,'D'))};
/* 方べき(Pが円の外部) */
F.powerOut=()=>{const c=[78,70],r=50,P=[205,100],u1=dir(156),u2=dir(178),[A,B]=hit(P,u1,c,r),[Cc,D]=hit(P,u2,c,r);
 return svg(220,140,circ(c,r)+line(P,B)+line(P,D)+dot(P)+txt([P[0]+3,P[1]+13],'P')+txt([A[0]+12,A[1]-12],'A')+lab(c,B,'B')+txt([Cc[0]+10,Cc[1]+12],'C')+lab(c,D,'D'))};
/* 方べき(接線) */
F.powerTan=()=>{const c=[80,64],r=50,P=[205,118],dx=P[0]-c[0],dy=P[1]-c[1],L=Math.hypot(dx,dy),a=Math.atan2(dy,dx)+Math.acos(r/L),T=[c[0]+r*Math.cos(a),c[1]+r*Math.sin(a)],u=dir(165),[A,B]=hit(P,u,c,r);
 return svg(220,140,circ(c,r)+line(P,T)+line(P,add(P,T,1.25))+line(P,B)+dot(P)+txt([P[0]+3,P[1]+12],'P')+lab(c,T,'T')+txt([A[0]+8,A[1]-13],'A')+lab(c,B,'B'))};
/* 2つの円の位置関係 k=1..5(1:外部 2:外接 3:2点で交わる 4:内接 5:内部) */
F.circles=k=>{const r=44,q=24,d=[0,88,68,40,20,9][k],O=[62,62],Q=[62+d,62],ins=k>3;
 return svg(220,124,circ(O,r)+circ(Q,q)+dot(O)+dot(Q)+txt([O[0]-(ins?6:4),O[1]+12],'O')+txt([Q[0]+5,Q[1]+(ins?-12:12)],'O′'))};
/* 共通接線 AB */
F.common=()=>{const O=[60,82],Q=[170,92],r=40,q=16,dx=Q[0]-O[0],dy=Q[1]-O[1],d=Math.hypot(dx,dy),base=Math.atan2(dy,dx),a=base-Math.acos((r-q)/d),n=[Math.cos(a),Math.sin(a)],A=[O[0]+r*n[0],O[1]+r*n[1]],B=[Q[0]+q*n[0],Q[1]+q*n[1]],H=[O[0]+(r-q)*n[0],O[1]+(r-q)*n[1]];
 /* H は、O′から OA に引いた垂線の足(解説で使う) */
 return svg(220,135,circ(O,r)+circ(Q,q)+line(add(A,B,-.35),add(A,B,1.4))+line(O,A,{dash:1})+line(Q,B,{dash:1})+line(O,Q,{dash:1})+line(Q,H,{dash:1})+dot(O)+dot(Q)+txt([O[0]-2,O[1]+13],'O')+txt([Q[0]+3,Q[1]+13],'O′')+txt([A[0]-4,A[1]-11],'A')+txt([B[0]+4,B[1]-11],'B')+txt([H[0]-9,H[1]+1],'H'))};

/* ---- 立体(凸多面体を頂点だけから描く。見えない辺は点線) ---- */
const sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dotp=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function hull(V){const n=V.length,cen=V.reduce((s,v)=>s.map((x,i)=>x+v[i]/n),[0,0,0]),faces=[],seen=new Set;
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){let N=cross(sub(V[j],V[i]),sub(V[k],V[i]));const L=Math.hypot(...N);if(L<1e-9)continue;N=N.map(x=>x/L);let dd=dotp(N,V[i]);if(dotp(N,cen)>dd){N=N.map(x=>-x);dd=-dd}
  if(V.some(v=>dotp(N,v)>dd+1e-6))continue;const on=V.map((v,m)=>Math.abs(dotp(N,v)-dd)<1e-6?m:-1).filter(m=>m>=0),key=on.join(',');if(seen.has(key))continue;seen.add(key);
  const fc=on.reduce((s,m)=>s.map((x,t)=>x+V[m][t]/on.length),[0,0,0]),e1=sub(V[on[0]],fc),e2=cross(N,e1);on.sort((p,q)=>Math.atan2(dotp(sub(V[p],fc),e2),dotp(sub(V[p],fc),e1))-Math.atan2(dotp(sub(V[q],fc),e2),dotp(sub(V[q],fc),e1)));faces.push({v:on,N})}
 return faces}
/* 斜投影: 奥行き(y)を右上へ。view は投影でつぶれる向き */
function solid(V,o={}){const k=o.k??0.5,al=(o.al??35)*Math.PI/180,S=o.s||70,proj=v=>[v[0]+k*v[1]*Math.cos(al),-(v[2]+k*v[1]*Math.sin(al))],view=[-k*Math.cos(al),1,-k*Math.sin(al)];
 const faces=hull(V),vis=faces.map(F=>dotp(F.N,view)<-1e-9),edges=new Map;
 faces.forEach((F,fi)=>F.v.forEach((a,t)=>{const b=F.v[(t+1)%F.v.length],key=Math.min(a,b)+'-'+Math.max(a,b);const e=edges.get(key)||{a:Math.min(a,b),b:Math.max(a,b),v:false};e.v=e.v||vis[fi];edges.set(key,e)}));
 const P2=V.map(proj),xs=P2.map(p=>p[0]),ys=P2.map(p=>p[1]),mx=Math.min(...xs),my=Math.min(...ys),W=(Math.max(...xs)-mx)*S,H=(Math.max(...ys)-my)*S,pad=22,
  sc=p=>[pad+(p[0]-mx)*S,pad+(p[1]-my)*S],P=P2.map(sc);
 const names=o.names||[],idx=s=>names.indexOf(s),cen=P.reduce((s,p)=>[s[0]+p[0]/P.length,s[1]+p[1]/P.length],[0,0]);
 /* 2点を結ぶ線が見える面の上にあるか */
 const segVis=(a,b)=>faces.some((F,fi)=>vis[fi]&&F.v.includes(a)&&F.v.includes(b));
 let body='';
 (o.planes||[]).forEach(([s,c])=>{const pts=[...s].map(ch=>P[idx(ch)]);body+=`<polygon points="${pts.map(p=>f(p[0])+','+f(p[1])).join(' ')}" fill="${c}" fill-opacity=".16" stroke="none"/>`});
 edges.forEach(e=>{body+=line(P[e.a],P[e.b],{dash:!e.v,w:1.3})});
 (o.planes||[]).forEach(([s,c])=>{const L=[...s];L.forEach((ch,t)=>{const a=idx(ch),b=idx(L[(t+1)%L.length]);body+=line(P[a],P[b],{c,w:2.2,dash:!segVis(a,b)})})});
 (o.lines||[]).forEach(([s,c])=>{const a=idx(s[0]),b=idx(s[1]);body+=line(P[a],P[b],{c,w:2.8,dash:!segVis(a,b)})});
 names.forEach((s,m)=>{if(s)body+=lab(cen,P[m],s,11)});
 return svg(f(W+pad*2),f(H+pad*2),body)}

/* 立方体 ABCD−EFGH(上の面ABCD、AとE、BとF…が縦の辺) */
const CUBE=[[0,0,1],[1,0,1],[1,1,1],[0,1,1],[0,0,0],[1,0,0],[1,1,0],[0,1,0]];
F.cube=(lines=[],planes=[])=>solid(CUBE,{names:[...'ABCDEFGH'],s:92,lines:lines.map((s,i)=>[s,i?C2:C1]),planes:planes.map((s,i)=>[s,i?C2:C1])});
/* 角柱・角錐・正多面体 */
const ngon=(n,z,r=.6,ph=0)=>[...Array(n)].map((_,i)=>{const a=ph+2*Math.PI*i/n;return[.6+r*Math.cos(a),.6+r*Math.sin(a),z]});
const rot=(V,ax,ay)=>V.map(([x,y,z])=>{let c=Math.cos(ax),s=Math.sin(ax);[y,z]=[y*c-z*s,y*s+z*c];c=Math.cos(ay);s=Math.sin(ay);[x,y]=[x*c-y*s,x*s+y*c];return[x,y,z]});
const g=(1+Math.sqrt(5))/2;
const SOL={
 box:()=>[[0,0,0],[1.6,0,0],[1.6,1,0],[0,1,0],[0,0,1],[1.6,0,1],[1.6,1,1],[0,1,1]],
 prism3:()=>[...ngon(3,0,.7,-.3),...ngon(3,1.1,.7,-.3)],
 prism5:()=>[...ngon(5,0,.7,.2),...ngon(5,1.1,.7,.2)],
 pyr4:()=>[...ngon(4,0,.75,.35),[.6,.6,1.2]],
 pyr6:()=>[...ngon(6,0,.75,.2),[.6,.6,1.2]],
 tetra:()=>[...ngon(3,0,.8,-.4),[.6,.6,1.15]],
 octa:()=>rot([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],.25,.45),
 dodeca:()=>{const p=[];for(const a of[-1,1])for(const b of[-1,1]){for(const c of[-1,1])p.push([a,b,c]);p.push([0,a/g,b*g],[a/g,b*g,0],[a*g,0,b/g])}return rot(p,.35,.3)},
 icosa:()=>{const p=[];for(const a of[-1,1])for(const b of[-1,1])p.push([0,a,b*g],[a,b*g,0],[a*g,0,b]);return rot(p,.3,.35)}
};
Object.keys(SOL).forEach(key=>{const big=['octa','dodeca','icosa'].includes(key);F[key]=()=>solid(SOL[key](),{s:big?38:80,k:big?.35:.5,al:big?30:35})});
/* 検算用: 図の立体の頂点・辺・面の数 */
F.count=key=>{const V=SOL[key](),fs=hull(V),e=fs.reduce((s,x)=>s+x.v.length,0)/2;return{v:V.length,e,f:fs.length}};
return F})();
