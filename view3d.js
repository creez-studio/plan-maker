// The plan as a drawn axonometric: white solids, thin inner lines, a heavy outline, one soft shadow.
// Model space is x right, y up the page, z up. The plan's y is flipped once, in P().
(function(PM){
'use strict';
const G=PM.geo,H0=3,BASE=-.15,CUT=1.2,hyp=Math.hypot;
const area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0)/2;
function ears(p){                                       // triangles of a simple counter-clockwise polygon
  const id=p.map((_,i)=>i),out=[],cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);let guard=p.length*p.length;
  while(id.length>3&&guard-->0){
    let hit=false;
    for(let k=0;k<id.length;k++){
      const i=id[(k+id.length-1)%id.length],j=id[k],l=id[(k+1)%id.length],a=p[i],b=p[j],c=p[l];if(cr(a,b,c)<=1e-12)continue;
      if(id.some(m=>m!==i&&m!==j&&m!==l&&cr(a,b,p[m])>=-1e-12&&cr(b,c,p[m])>=-1e-12&&cr(c,a,p[m])>=-1e-12))continue;
      out.push([i,j,l]);id.splice(k,1);hit=true;break;
    }
    if(!hit)id.splice(0,1);
  }
  if(id.length===3)out.push([...id]);return out;
}
const half=(p,n,c)=>{const o=[],d=q=>q[0]*n[0]+q[1]*n[1]-c;p.forEach((a,i)=>{const b=p[(i+1)%p.length],x=d(a),y=d(b);if(x>=0)o.push(a);if((x>0&&y<0)||(x<0&&y>0)){const t=x/(x-y);o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}});return o};

class Mesh{                                            // per corner: position, normal, tone, line group, object, rib position
  constructor(){this.v=[];this.g=[];this.gap=[];this.bills=[];this.folk=[];this.refs=[null];this.part=1;this.box=[1e9,1e9,1e9,-1e9,-1e9,-1e9]}
  ref(r){this.refs.push(r);return this.refs.length-1}
  next(){this.part=this.part>=199?2:this.part+1;return this.part}
  tri(a,b,c,n,o,to){const many=Array.isArray(n[0]);[a,b,c].forEach((p,i)=>{const m=many?n[i]:n;to.push(p[0],p[1],p[2],m[0],m[1],m[2],o.tone??1,o.part??1,o.ref||0,o.rib?o.rib(p):o.round?-1:0);const x=this.box;for(let k=0;k<3;k++){x[k]=Math.min(x[k],p[k]);x[k+3]=Math.max(x[k+3],p[k])}})}
  // poly in model space; z0 and z1 are numbers or functions of a point
  prism(poly,z0,z1,o={}){
    if(poly.length<3)return;if(area(poly)<0)poly=[...poly].reverse();if(Math.abs(area(poly))<1e-7)return;
    const lo=typeof z0==='function'?z0:()=>z0,hi=typeof z1==='function'?z1:()=>z1,to=o.gap?this.gap:o.glass?this.g:this.v,n=poly.length,flat={...o,round:false};
    const face=(f,s,oo)=>{for(const t of ears(poly)){const q=t.map(i=>[poly[i][0],poly[i][1],f(poly[i])]);if(s<0)q.reverse();const u=[q[1][0]-q[0][0],q[1][1]-q[0][1],q[1][2]-q[0][2]],v=[q[2][0]-q[0][0],q[2][1]-q[0][1],q[2][2]-q[0][2]],m=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=hyp(...m)||1;this.tri(...q,m.map(x=>x/l),oo,to)}};
    face(hi,1,{...flat,tone:o.cap??o.tone});face(lo,-1,{...flat,rib:null});
    for(let i=0;i<n;i++){const a=poly[i],b=poly[(i+1)%n],l=hyp(b[0]-a[0],b[1]-a[1]);if(l<1e-6)continue;const m=[(b[1]-a[1])/l,-(b[0]-a[0])/l,0],A=[...a,lo(a)],B=[...b,lo(b)],C=[...b,hi(b)],D=[...a,hi(a)],s={...o,rib:null};this.tri(A,B,C,m,s,to);this.tri(A,C,D,m,s,to)}
  }
  // Skins a stack of outlines. Sides are shaded smoothly; flat rims and ends keep a crisp edge.
  skin(rings,o,ends=true){
    const n=rings[0].length,to=o.glass?this.g:this.v,sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>{const c=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],l=hyp(...c)||1;return c.map(x=>x/l)};
    let s=0;for(let i=0;i<n;i++){const a=rings[0][i],b=rings[0][(i+1)%n];s+=a[0]*b[1]-b[0]*a[1]}const f=o.flip??(s<0?-1:1);
    for(let k=0;k+1<rings.length;k++){
      const A=rings[k],B=rings[k+1],m=(R,Q,i,up)=>cross(sub(R[(i+1)%n],R[(i+n-1)%n]),up?sub(Q[i],R[i]):sub(R[i],Q[i])).map(x=>x*f);
      for(let i=0;i<n;i++){const j=(i+1)%n,a=m(A,B,i,true),b=m(A,B,j,true),c=m(B,A,j,false),d=m(B,A,i,false),flat=Math.abs(a[2])>.985&&Math.abs(A[i][2]-B[i][2])<1e-6,q={...o,round:!flat},z=flat?[0,0,Math.sign(a[2])]:null;this.tri(A[i],A[j],B[j],z||[a,b,c],q,to);this.tri(A[i],B[j],B[i],z||[a,c,d],q,to)}
    }
    if(ends)for(const[R,k]of[[rings[0],-1],[rings.at(-1),1]]){const c=[0,1,2].map(t=>R.reduce((x,p)=>x+p[t],0)/n),w=cross(sub(R[1],R[0]),sub(R[Math.floor(n/3)],R[0])).map(x=>x*f*k);for(let i=0;i<n;i++)this.tri(c,R[i],R[(i+1)%n],w,{...o,round:false},to)}
  }
  parts(list,place,base,ref,top=1e9,tall=1){            // library solids, placed by place(); tall stretches heights
    const ids=new Map(),id=g=>{if(!g)return this.next();if(!ids.has(g))ids.set(g,this.next());return ids.get(g)};
    for(const s of list){
      const at=s.xf?p=>place(s.xf(p)):place,Z=z=>base+z*tall;
      if(s.bill){const p=at([s.x,s.y]);const q=s.person&&at([0,1]);(s.seated?this.folk:this.bills).push({side:s.seated&&at([1,0]),front:s.seated&&at([0,1]),tall,kind:s.bill,x:p[0],y:p[1],z:Z(s.z||0),w:s.w,h:s.h*tall,ref,person:s.person,near:s.near,real:s.real,face:q&&[q[0]-p[0],q[1]-p[1]],tops:s.tops?.map(t=>t.map(at))});continue}
      if(s.line||s.leaf||s.flat||s.star)continue;const o={tone:s.tone,glass:s.glass,part:id(s.g),ref};
      if(s.hull){                                      // a free skin, with its own materials and panel lines
        const G=s.hull.map(R=>R.map(p=>[...at(p),Math.min(Z(p[2]),top)])),K=G.length,n=G[0].length,m=s.close?n:n-1,sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
        const c0=G[0].reduce((a,p)=>a.map((x,k)=>x+p[k]/n),[0,0,0]);const nrm=(k,i)=>{const a=sub(G[Math.min(K-1,k+1)][i],G[Math.max(0,k-1)][i]),b=sub(G[k][s.close?(i+1)%n:Math.min(n-1,i+1)],G[k][s.close?(i+n-1)%n:Math.max(0,i-1)]),x=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],l=hyp(...x)||1;return x.map(y=>y/l)};
        const mid=G[K>>1],tp=nrm(K>>1,(n-1)>>1),sg=tp[2]<0?-1:1,N=G.map((R,k)=>R.map((_,i)=>nrm(k,i).map(x=>x*sg)));
        for(let k=0;k+1<K;k++)for(let i=0;i<m;i++){const j=(i+1)%n,[g,tone]=s.look(k,i),e={tone,part:id(g),ref,round:true};this.tri(G[k][i],G[k][j],G[k+1][j],[N[k][i],N[k][j],N[k+1][j]],e,this.v);this.tri(G[k][i],G[k+1][j],G[k+1][i],[N[k][i],N[k+1][j],N[k+1][i]],e,this.v)}
        for(const k of[0,K-1]){const c=G[k].reduce((a,p)=>a.map((x,t)=>x+p[t]/n),[0,0,0]),z=sub(G[k][0],G[k?K-2:1][0]),l=hyp(z[0],z[1])||1,w=[z[0]/l,z[1]/l,0],e={tone:1,part:id('body'),ref};for(let i=0;i<n;i++)this.tri(c,G[k][i],G[k][(i+1)%n],w,e,this.v)}
      }
      else if(s.loft)this.skin(s.loft.map(q=>PM.lib.section(q).map(p=>[...at(p),Math.min(Z(q[4]),top)])),o,!s.loop);
      else if(s.peak){const p=s.peak.map(at),n=p.length,c=p.reduce((a,q)=>[a[0]+q[0]/n,a[1]+q[1]/n],[0,0]);for(let i=0;i<n;i++){const a=[...p[i],Z(s.z0)],b=[...p[(i+1)%n],Z(s.z0)],t=[...c,Z(s.z1)],u=[b[0]-a[0],b[1]-a[1],0],w=[t[0]-a[0],t[1]-a[1],t[2]-a[2]];let m=[u[1]*w[2],-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];const l=hyp(...m)*(m[2]<0?-1:1);this.tri(a,b,t,m.map(x=>x/l),o,this.v);this.tri(a,b,[...c,Z(s.z0)],[0,0,-1],o,this.v)}}
      else if(s.tube){
        const w=s.tube.map(q=>[...at(q),Z(q[2])]);if(Math.min(w[0][2],w[1][2])>=top)continue;const d=[0,1,2].map(k=>w[1][k]-w[0][k]),l=hyp(...d);if(l<1e-6)continue;const e=d.map(x=>x/l),h=Math.abs(e[2])>.9?[1,0,0]:[0,0,1],a=[e[1]*h[2]-e[2]*h[1],e[2]*h[0]-e[0]*h[2],e[0]*h[1]-e[1]*h[0]],k=hyp(...a),u=a.map(x=>x/k),v=[e[1]*u[2]-e[2]*u[1],e[2]*u[0]-e[0]*u[2],e[0]*u[1]-e[1]*u[0]];
        const n=s.r>.12?28:s.r>.03?16:8,ring=(p,r)=>Array.from({length:n},(_,i)=>{const t=i/n*2*Math.PI,c=Math.cos(t)*r,q=Math.sin(t)*r;return[0,1,2].map(j=>p[j]+u[j]*c+v[j]*q)}).map(p=>[p[0],p[1],Math.min(p[2],top)]);
        if(s.ring){const i=s.r-s.ring;this.skin([ring(w[0],i),ring(w[0],s.r),ring(w[1],s.r),ring(w[1],i),ring(w[0],i)],{...o,flip:1},false)}
        else this.skin([ring(w[0],s.r),ring(w[1],s.r2)],{...o,flip:1});
      }else if(s.poly){if(Z(s.z0)>=top)continue;this.prism(s.poly.map(at),Z(s.z0),Math.min(Z(s.z1),top),o)}
    }
  }
}
const P=p=>[p[0],-p[1]];

function build(plan){
  const m=new Mesh(),v3=plan.view3,cut=v3.cut,B=G.bounds(plan);if(!B)return m;
  const height=r=>r.height||H0,capOf=h=>cut?Math.min(h,CUT):h,black=cut?.08:undefined;
  const wall=(h,w,L,inn,out,Hh,ref,skip)=>{                   // one wall with its openings cut out
    const T=capOf(Hh),put=(a,b,z0,z1)=>{if(skip){const[x,y]=skip;if(a>=x-.01&&b<=y+.01)return;if(a<x-.01&&b>x)return put(a,x,z0,z1),b>y+.01?put(Math.max(y,x),b,z0,z1):0;if(b>y+.01&&a<y)return put(y,b,z0,z1)}if(b-a>.0005&&Math.min(z1,T)-z0>.001)m.prism([inn(a),inn(b),out(b),out(a)].map(P),z0,Math.min(z1,T),{part:1,ref,cap:z1>=T?black:undefined})};
    const e=G.hostEdge(h,{wall:w}),t=G.hostThick(h,plan,{wall:w});let s=0;
    for(const x of G.along(plan,h,w)){
      const o=x.o,a=Math.max(0,x.pos),b=Math.min(L,x.pos+o.width),sill=o.type==='window'?o.sill:0;if(b<=s)continue;
      put(s,a,0,Hh);put(Math.max(a,s),b,0,sill);put(Math.max(a,s),b,sill+o.height,Hh);if(T>sill)m.prism([inn(a+.02),inn(b-.02),out(b-.02),out(a+.02)].map(P),sill,Math.min(sill+o.height,T),{part:254,gap:true});s=b;
      if(!x.back)m.parts(PM.lib.openParts(o,t),([q,d])=>P([e.a[0]+e.u[0]*(o.pos+q)+e.out[0]*d,e.a[1]+e.u[1]*(o.pos+q)+e.out[1]*d]),sill,m.ref({kind:'opening',[h.pts?'room':'item']:h.id,id:o.id}),T);
    }
    put(s,L,0,Hh);
  };
  const mix=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
  for(const r of plan.rooms){
    const o=G.outer(r,plan.wall),n=r.pts.length,rr=m.ref({kind:'room',room:r.id});
    m.prism(o.map(P),BASE,0,{part:1,ref:rr,tone:.97});
    r.pts.forEach((_,i)=>{
      const e=G.edge(r,i),t=r.walls[i].thick||plan.wall,inn=s=>[e.a[0]+e.u[0]*s,e.a[1]+e.u[1]*s];
      const out=s=>s<=0?o[i]:s>=e.len?o[(i+1)%n]:[e.a[0]+e.u[0]*s+e.out[0]*t,e.a[1]+e.u[1]*s+e.out[1]*t];
      const pr=G.partner(plan,r,i),j=pr?.j,twin=j&&j.b===r.id&&height(pr.room)>=height(r)?G.facing(e,G.edge(pr.room,pr.i)):null;   // drawn once, by the first room
      wall(r,i,e.len,inn,out,height(r),m.ref({kind:'wall',room:r.id,i}),twin&&[twin.start,e.len+twin.end]);
    });
  }
  const roomAt=p=>plan.rooms.find(r=>G.inside(p,r.pts));
  for(const i of plan.items){
    const ref=m.ref({kind:'item',item:i.id});
    if(i.type==='wall'){
      const b=G.wallBox(i,plan),e=G.hostEdge(i,{}),at=(p,q,x,y)=>s=>s<=0?p:s>=e.len?q:[x[0]+e.u[0]*s,x[1]+e.u[1]*s];
      const mid=[(i.a[0]+i.b[0])/2,(i.a[1]+i.b[1])/2],r=roomAt(mid),q=[e.a[0]+e.out[0]*i.thick,e.a[1]+e.out[1]*i.thick];
      if(!r)m.prism(b.map(P),BASE,0,{part:1,ref});
      wall(i,0,e.len,at(b[0],b[1],e.a),at(b[3],b[2],q),r?height(r):H0,ref);
    }else if(i.type==='column'){const r=roomAt(i.p);m.prism(G.boxPts(i).map(P),BASE,capOf(r?height(r):H0),{part:1,ref,cap:black})}
    else if(i.type==='stairs'){
      const f=G.place(i),r=roomAt(i.p),rise=Math.min(.18,(r?height(r):H0)/i.steps),d=i.l/i.steps,z=r?0:BASE,p=m.next();
      for(let k=0;k<i.steps;k++){const y=i.l/2-k*d;m.prism([[-i.w/2,y-d],[i.w/2,y-d],[i.w/2,y],[-i.w/2,y]].map(q=>P(f(...q))),z,z+(k+1)*rise,{part:p,ref})}
    }else if(i.type==='furniture'&&plan.show.furniture){const f=G.place(i);m.parts(PM.lib.solids(v3.people?i:{...i,who:null}).filter(s=>v3.people||!s.person),([x,y])=>P(f(x,y)),roomAt(i.p)?0:BASE,ref,1e9,i.tall||1)}
  }
  if(v3.roof!=='open'&&!cut)roof(m,plan,height);
  scenery(m,plan,B);
  return m;
}
const grow=(plan,r,d)=>G.outer({...r,walls:r.walls.map(w=>({thick:(w.thick||plan.wall)+d}))},plan.wall).map(P);
function roof(m,plan,height){
  const T=.16,over=.4,ref=m.ref(null);
  const cover=(rooms,poly,z,o)=>{for(const r of rooms){const h=height(r);for(const n of o.sides){
    const cutp=p=>n?half(p,n.n,n.c):p,f=n?n.z:z;
    m.prism(cutp(grow(plan,r,0)),h,q=>Math.max(h+.001,f(q)),{part:1,ref});m.prism(cutp(grow(plan,r,over)),f,q=>f(q)+T,{part:2,ref,rib:o.rib});
  }}};
  for(const g of G.groups(plan)){
    const top=Math.max(...g.map(height)),size=rs=>{const p=rs.flatMap(r=>grow(plan,r,0)),x=p.map(q=>q[0]),y=p.map(q=>q[1]);return[Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)]},b=size(g);
    if(plan.view3.roof==='flat'){for(const r of g)m.prism(grow(plan,r,over),height(r),height(r)+T+.02,{part:2,ref});continue}
    if(plan.view3.roof==='slope'){const wide=b[2]-b[0]>b[3]-b[1],k=Math.tan(9*Math.PI/180);cover(g,null,q=>top+.02+k*(wide?q[1]-b[1]:q[0]-b[0]),{sides:[null],rib:p=>100+(wide?p[0]:p[1])});continue}
    const full=g.reduce((s,r)=>s+Math.abs(area(grow(plan,r,0))),0)/((b[2]-b[0])*(b[3]-b[1]))>.8;
    for(const set of full?[g]:g.map(r=>[r])){
      const c=size(set),wide=c[2]-c[0]>=c[3]-c[1],a=wide?1:0,mid=(c[a]+c[a+2])/2,w=(c[a+2]-c[a])/2,k=Math.tan(28*Math.PI/180),h=Math.max(...set.map(height)),z=q=>h+.02+k*(w-Math.abs(q[a]-mid)),n=wide?[0,1]:[1,0];
      cover(set,null,z,{sides:[{n,c:mid,z},{n:n.map(x=>-x),c:-mid,z}],rib:p=>100+(wide?p[0]:p[1])});
    }
  }
}
function scenery(m,plan,B){
  if(plan.view3.quiet)return;
  let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,cx=(B[0]+B[2])/2,cy=(B[1]+B[3])/2,W=(B[2]-B[0])/2,Hh=(B[3]-B[1])/2;
  if(plan.view3.trees)for(let i=0;i<15;i++){
    const a=(i+rnd()*.7)/15*2*Math.PI,k=1.35+rnd()*.75,x=cx+Math.cos(a)*(W*k+4.5),y=cy+Math.sin(a)*(Hh*k+4.5),h=3.6+rnd()*2.6;
    if(y>B[3]&&y<B[3]+7&&Math.abs(x-cx)<W+2)continue;             // keeps the view of the front open
    m.bills.push({kind:i%4===3?'shrub':['oak','birch','oak','birch','pine'][i%5],x,y:-y,z:BASE,w:i%4===3?1.7:h*.78,h:i%4===3?1.2:h*1.17,far:true});
  }
  if(!plan.view3.people||!plan.rooms.length)return;
  const add=(k,x,y,deg)=>m.parts(PM.lib.solids({piece:k,w:.5,l:.5}),([a,b])=>{const c=Math.cos(deg*Math.PI/180),n=Math.sin(deg*Math.PI/180);return[x+a*c-b*n,-(y+a*n+b*c)]},roomFor([x,y])?0:BASE,0),roomFor=p=>plan.rooms.some(r=>G.inside(p,r.pts));
  const boxes=plan.items.filter(G.isBox).map(i=>{const f=i.type==='furniture'?PM.lib.foot(i.piece,i.w,i.l):[-i.w/2,-i.l/2,i.w/2,i.l/2],q=G.place(i);return[q(f[0]-.35,f[1]-.35),q(f[2]+.35,f[1]-.35),q(f[2]+.35,f[3]+.35),q(f[0]-.35,f[3]+.35)]});
  const clear=p=>!boxes.some(b=>G.inside(p,b));
  const out=[['Pair',W*.3,1.7],['Dog',-W*.5,2.9]];for(const[k,dx,dy]of out){const p=[cx+dx,B[3]+dy];if(clear(p))add(k,p[0],p[1],k==='Dog'?300:0)}
  if((plan.view3.roof==='open'||plan.view3.cut)&&!plan.items.some(i=>i.who)){   // one person inside, only where there is room to stand
    let best=null;for(const r of plan.rooms){const x=r.pts.map(p=>p[0]),y=r.pts.map(p=>p[1]),a=Math.min(...x),b=Math.min(...y),w=Math.max(...x)-a,h=Math.max(...y)-b;for(let i=1;i<12;i++)for(let j=1;j<12;j++){const p=[a+w*i/12,b+h*j/12];if(!G.inside(p,r.pts)||!clear(p))continue;let d=Math.min(...r.pts.map((q,n)=>G.segDist(p,q,r.pts[(n+1)%r.pts.length])),...plan.items.filter(q=>q.type==='wall').map(q=>G.segDist(p,q.a,q.b)));if(d>.6&&(!best||d+G.area(r.pts)*.02>best.d))best={p,d:d+G.area(r.pts)*.02}}}
    if(best)add('Stand',best.p[0],best.p[1],0);
  }
}

// ---- Drawn trees and people ----
let art=null;const CW=384,CH=576,PW=288,PH=384,AW=2048,NAMES=Object.keys(PM.lib.FOLK),AH=CH+Math.ceil(NAMES.length/7)*PH;
const CELL={};['oak','birch','pine','palm','shrub'].forEach((k,i)=>{CELL[k]=[i*CW,0,CW,CH]});NAMES.forEach((k,i)=>{CELL[k]=[(i%7)*PW,CH+Math.floor(i/7)*PH,PW,PH]});
function sprites(){
  if(art)return art;const c=document.createElement('canvas');c.width=AW;c.height=AH;let x=c.getContext('2d');let s=11;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,R=(a,b)=>a+(b-a)*rnd();x.lineCap=x.lineJoin='round';
  const cell=(k,fn)=>{const[a,b,w,h]=CELL[k];x.save();x.beginPath();x.rect(a+1,b+1,w-2,h-2);x.clip();x.translate(a+w/2,b+h-6);fn();x.restore()};
  // trees grow branch by branch; every twig carries its own leaves
  const grey=v=>`rgb(${v},${v},${v-1})`,leaf=(a,b,r,v)=>{const t=R(0,3.14);x.fillStyle=grey(v);x.beginPath();x.ellipse(a,b,r,r*R(.4,.65),t,0,7);x.fill()};
  const grow=(a,b,ang,len,w,depth,o,tips)=>{
    const bend=R(-.12,.12),mx=a+Math.sin(ang+bend)*len*.5,my=b-Math.cos(ang+bend)*len*.5,ex=a+Math.sin(ang)*len,ey=b-Math.cos(ang)*len;x.strokeStyle=grey(o.wood);x.lineWidth=Math.max(.7,w);x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(mx,my,ex,ey);x.stroke();
    if(depth<=o.leafy)for(let i=0;i<3;i++)tips.push([a+(ex-a)*R(.3,1),b+(ey-b)*R(.3,1)]);if(!depth)return;
    const n=depth>o.leafy+1?2+(rnd()<.45):2+(rnd()<.6);for(let i=0;i<n;i++)grow(ex,ey,ang*(o.up||.86)+(i-(n-1)/2)*o.spread*R(.75,1.25)+R(-.12,.12),len*R(o.k-.07,o.k+.06),w*.64,depth-1,o,tips);
    if(depth>3&&rnd()<o.side)grow(mx,my,ang+(rnd()<.5?-1:1)*R(.7,1.1),len*.6,w*.45,depth-2,o,tips);
  };
  const crown=(tips,o)=>{tips.sort((p,q)=>p[1]-q[1]);for(const pass of[0,1])for(const[a,b]of tips)for(let i=0;i<o.per;i++)leaf(a+R(-1,1)*o.cloud,b+R(-1,1)*o.cloud*.75,R(2,o.size),pass?R(o.lo+8,o.hi):R(o.lo,o.lo+12)|0)};
  // grown at full size on a loose sheet, then fitted into its cell
  const tree=(k,fn)=>{const N=1500,q=document.createElement('canvas');q.width=q.height=N;const g=q.getContext('2d',{willReadFrequently:true}),keep=x;x=g;x.lineCap=x.lineJoin='round';x.translate(N/2,N-10);fn();x=keep;
    const d=g.getImageData(0,0,N,N).data;let l=N,r=0,t=N;for(let y=0;y<N;y+=3)for(let i=0;i<N;i+=3)if(d[(y*N+i)*4+3]>40){if(i<l)l=i;if(i>r)r=i;if(y<t)t=y}const half=Math.max(N/2-l,r-N/2)+8,h=N-10-t+8,z=Math.min((CW/2-3)/half,(CH-12)/h);cell(k,()=>x.drawImage(q,N/2-half,N-10-h,half*2,h+4,-half*z,-h*z,half*2*z,(h+4)*z))};
  tree('oak',()=>{const t=[],o={wood:168,leafy:2,spread:.5,k:.8,side:1,per:4,cloud:17,size:5.2,lo:188,hi:214,up:.74};grow(0,0,0,150,17,7,o,t);crown(t,o)});
  tree('birch',()=>{const t=[],o={wood:160,leafy:1,spread:.42,k:.8,side:1,per:5,cloud:12,size:4,lo:184,hi:210};grow(0,0,.02,150,9,6,o,t);crown(t,o)});
  cell('pine',()=>{x.strokeStyle=grey(165);x.lineWidth=7;x.beginPath();x.moveTo(0,0);x.lineTo(2,-548);x.stroke();for(let y=-85;y>-552;y-=9){const f=(y+560)/475,l=(20+112*f)*R(.72,1.08);for(const k of[-1,1]){const d=l*R(.16,.3);x.lineWidth=1.3;x.strokeStyle=grey(172);x.beginPath();x.moveTo(0,y);x.quadraticCurveTo(k*l*.5,y+d*.3,k*l,y+d);x.stroke();for(let i=0;i<l*.75;i++){const q=rnd(),a=k*l*q,b=y+d*q*q*.9;x.strokeStyle=grey(R(182,208)|0);x.lineWidth=R(1,2);x.beginPath();x.moveTo(a,b);x.lineTo(a+k*R(1,6),b+R(5,14));x.stroke()}}}});
  cell('palm',()=>{x.strokeStyle=grey(166);for(let i=0;i<46;i++){const f=i/46;x.lineWidth=15-6*f;x.strokeStyle=grey(i%2?164:178);x.beginPath();x.moveTo(38*f*f-10,-f*395);x.lineTo(38*(f+.022)**2-10,-(f+.022)*395);x.stroke()}
    const cx=28,cy=-398;for(let k=0;k<17;k++){const a=-Math.PI*(-.1+1.2*k/16)+R(-.08,.08),l=R(125,165),dr=48+50*Math.abs(Math.cos(a)),q=t=>[cx+Math.cos(a)*l*t,cy+Math.sin(a)*l*t*.85+dr*t*t];x.strokeStyle=grey(170);x.lineWidth=2.4;x.beginPath();x.moveTo(cx,cy);for(let t=.1;t<=1;t+=.1)x.lineTo(...q(t));x.stroke();for(let t=.12;t<1;t+=.028){const[p,b]=q(t),h=34*Math.sin(Math.PI*Math.min(1,t*.8+.16));for(const k2 of[-1,1]){x.strokeStyle=grey(R(180,204)|0);x.lineWidth=1.7;x.beginPath();x.moveTo(p,b);x.lineTo(p+k2*h*.42+Math.cos(a)*9,b+h*.8);x.stroke()}}}for(let i=0;i<7;i++){x.fillStyle=grey(158);x.beginPath();x.arc(cx+R(-15,15),cy+R(4,20),7,0,7);x.fill()}});
  tree('shrub',()=>{const t=[],o={wood:170,leafy:2,spread:.5,k:.76,per:5,cloud:12,size:5,lo:178,hi:206,side:.6};for(let i=-3;i<=3;i++)grow(i*12,0,i*.17,86-Math.abs(i)*7,3.5,4,{...o,up:.7},t);crown(t,o)});
  // each figure is drawn on its own sheet first, because the sketched ones are scratched through
  for(const k of NAMES){const q=document.createElement('canvas');q.width=PW;q.height=PH;const g=q.getContext('2d');g.translate(PW/2,PH-4);PM.people.draw(g,(PH-8)/195,k);x.drawImage(q,CELL[k][0],CELL[k][1])}
  return art=c;
}

// ---- Drawing it ----
const HEAD='#version 300 es\nprecision highp float;precision highp int;\n';
const ATT='layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aX;';
const SH={
  shadow:[ATT+'uniform mat4 uL;void main(){gl_Position=uL*vec4(aP,1);}','void main(){}'],
  solid:[ATT+'uniform mat4 uV,uL;out vec3 vN;out vec4 vL;out float vR;flat out vec4 fG;flat out vec2 fT;void main(){gl_Position=uV*vec4(aP,1);vL=uL*vec4(aP,1);vN=aN;vR=aX.w;float az=floor(mod(atan(aN.y,aN.x)/6.2831853*48.+.5,48.));float code=aX.w<0.?250.:abs(aN.z)>.999?(aN.z>0.?1.:2.):3.+az+floor((aN.z+1.)*2.49)*48.;fG=vec4(code,aX.y,mod(aX.z,256.),floor(aX.z/256.))/255.;fT=vec2(aX.x,aX.y);}',
    'in vec3 vN;in vec4 vL;in float vR;flat in vec4 fG;flat in vec2 fT;uniform highp sampler2DShadow uS;uniform vec3 uD;layout(location=0)out vec4 oC;layout(location=1)out vec4 oG;void main(){vec3 l=vL.xyz*.5+.5;float lam=max(dot(normalize(vN),uD),0.),sh=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)sh+=texture(uS,vec3(l.xy+vec2(i,j)*.0006,l.z-.0011));sh/=9.;if(lam<.03)sh=0.;float c=fT.y<.5?.955*mix(.80,1.,sh):fT.x*(.845+.19*lam*sh);if(vR>1.){float f=abs(fract(vR/.32)-.5),w=fwidth(vR/.32);c*=1.-.16*(1.-smoothstep(0.,w*1.3,.5-f))*clamp(1.6-w*4.,0.,1.);}oC=vec4(vec3(min(c,1.)),1);oG=fG;}'],
  glass:[ATT+'uniform mat4 uV;out vec3 vN;void main(){gl_Position=uV*vec4(aP,1);vN=aN;}','in vec3 vN;out vec4 oC;void main(){oC=vec4(.80,.835,.85,.36);}'],
  line:['layout(location=0)in vec3 aP;uniform mat4 uV;void main(){gl_Position=uV*vec4(aP,1);}','out vec4 oC;void main(){oC=vec4(.74,.74,.735,1);}'],
  bill:['layout(location=0)in vec3 aP;layout(location=1)in vec3 aT;layout(location=2)in float aZ;uniform mat4 uV;out vec2 vT;flat out float vR;void main(){gl_Position=uV*vec4(aP,1);gl_Position.z=aZ;vT=aT.xy;vR=aT.z;}','in vec2 vT;flat in float vR;uniform sampler2D uT;uniform int uM;layout(location=0)out vec4 oC;layout(location=1)out vec4 oG;void main(){vec4 t=texture(uT,vT);if(uM==1&&t.a<.4)discard;if(t.a<.02)discard;oC=t;oG=vec4(0.,1.,mod(vR,256.)/255.,floor(vR/256.)/255.);}'],
  ink:['out vec2 vT;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vT=p;gl_Position=vec4(p*2.-1.,0,1);}',
    `in vec2 vT;uniform sampler2D uC,uG;uniform highp sampler2D uZ;uniform vec2 uP;uniform float uW,uR;uniform vec2 uSel;out vec4 oC;
    vec4 g(vec2 o){return floor(texture(uG,vT+o*uP)*255.+.5);}float z(vec2 o){return texture(uZ,vT+o*uP).r*uR;}
    bool sel(vec4 a){return uSel.x>0.&&a.z==uSel.x&&a.w==uSel.y;}
    void main(){vec3 c=texture(uC,vT).rgb;vec4 m=g(vec2(0));float d=z(vec2(0)),thin=0.,thick=0.;bool red=sel(m);
    if(m.y!=255.){for(int k=0;k<2;k++){vec2 o=(k==0?vec2(1,0):vec2(0,1))*max(1.,uW*.5);vec4 a=g(o),b=g(-o);if(a.y==255.||b.y==255.)continue;
      if(m.y>0.||a.y>0.||b.y>0.){if(a.y!=m.y||b.y!=m.y)thin=1.;else if(a.x!=m.x||b.x!=m.x)thin=1.;else if(m.y>0.&&abs(z(o)+z(-o)-2.*d)>.035)thin=1.;}red=red||sel(a)||sel(b);}
    for(int k=0;k<12;k++){float t=float(k)*.5235988;vec4 a=g(vec2(cos(t),sin(t))*uW*1.35);if(a.y==255.)continue;if((a.y>199.&&a.y<251.)||(m.y>199.&&m.y<251.))continue;if((a.y>0.)!=(m.y>0.))thick=1.;red=red||sel(a);}}
    vec3 ink=red?vec3(.88,.07,.18):vec3(.04);if(red&&sel(m))c=mix(c,vec3(1.,.86,.88),.35);c=mix(c,ink,thin*(red?.9:.62));c=mix(c,ink,thick);oC=vec4(c,1);}`],
};
const mat=(r,u,e,c,sx,sy,D)=>{const t=(v)=>-(v[0]*c[0]+v[1]*c[1]+v[2]*c[2]);return new Float32Array([r[0]*sx,u[0]*sy,-e[0]/D,0,r[1]*sx,u[1]*sy,-e[1]/D,0,r[2]*sx,u[2]*sy,-e[2]/D,0,t(r)*sx,t(u)*sy,-t(e)/D,1])};
const basis=(yaw,pitch)=>{const c=Math.cos(yaw),s=Math.sin(yaw),p=Math.cos(pitch),q=Math.sin(pitch);return{r:[c,s,0],u:[-s*q,c*q,p],e:[s*p,-c*p,q]}};
const SUN=basis(.72,.86);                               // shadows fall up and to the left, as on the plan

class View{
  constructor(canvas){
    this.c=canvas;const gl=this.gl=canvas.getContext('webgl2',{antialias:false,alpha:false});if(!gl)throw Error('This browser cannot show 3D');
    this.yaw=-.62;this.pitch=.62;this.zoom=1;this.pan=[0,0];this.sel=0;this.mesh=new Mesh();this.p={};
    for(const k in SH){
      const pr=gl.createProgram();for(const[t,src]of[[gl.VERTEX_SHADER,SH[k][0]],[gl.FRAGMENT_SHADER,SH[k][1]]]){const s=gl.createShader(t);gl.shaderSource(s,HEAD+src);gl.compileShader(s);gl.attachShader(pr,s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(k+': '+gl.getShaderInfoLog(s))}
      gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS)&&!gl.isContextLost())throw Error(k+': '+gl.getProgramInfoLog(pr));this.p[k]={id:pr,u:new Proxy({},{get:(o,n)=>o[n]??(o[n]=gl.getUniformLocation(pr,n))})};
    }
    const buf=(fmt)=>{const v=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b);const n=fmt.reduce((a,x)=>a+x,0);let o=0;fmt.forEach((x,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,x,gl.FLOAT,false,n*4,o*4);o+=x});return{v,b,n,count:0}};
    this.b={solid:buf([3,3,4]),ground:buf([3,3,4]),glass:buf([3,3,4]),gap:buf([3,3,4]),line:buf([3]),bill:buf([3,3,1]),folk:buf([3,3,4]),tops:buf([3,3,4])};
    this.sh={t:gl.createTexture(),f:gl.createFramebuffer(),n:2048};gl.bindTexture(gl.TEXTURE_2D,this.sh.t);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,2048,2048,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE]])gl.texParameteri(gl.TEXTURE_2D,a,b);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.sh.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.sh.t,0);
    this.art=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.art);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sprites());gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    this.fb=null;
  }
  fill(b,data){const gl=this.gl;gl.bindBuffer(gl.ARRAY_BUFFER,b.b);gl.bufferData(gl.ARRAY_BUFFER,data instanceof Float32Array?data:new Float32Array(data),gl.DYNAMIC_DRAW);b.count=data.length/b.n}
  load(mesh,{land=true}={}){
    this.mesh=mesh;const x=mesh.box[0]>1e8?(mesh.box=[-3,-3,0,3,3,3]):mesh.box;this.fill(this.b.solid,mesh.v);this.high=mesh;this.seat(mesh.folk);this.fill(this.b.glass,mesh.g);this.fill(this.b.gap,mesh.gap||[]);
    const z=mesh.ground??BASE,c=[(x[0]+x[3])/2,(x[1]+x[4])/2],R=200;this.mid=[...c,(x[2]+x[5])/2];
    const q=[[c[0]-R,c[1]-R,z],[c[0]+R,c[1]-R,z],[c[0]+R,c[1]+R,z],[c[0]-R,c[1]-R,z],[c[0]+R,c[1]+R,z],[c[0]-R,c[1]+R,z]];this.fill(this.b.ground,q.flatMap(p=>[...p,0,0,1,1,0,0,0]));
    this.fill(this.b.line,land?this.land(c,z+.004,Math.max(x[3]-x[0],x[4]-x[1])*1.6+14):[]);
  }
  land(c,z,R){                                          // the same site contours as on the plan
    const s=.9,o=[],key=[Math.round(c[0]/6),Math.round(c[1]/6),Math.ceil(R/8)].join();if(this.lk===key)return this.ld;
    const x0=Math.round(c[0]/6)*6-R,y0=Math.round(c[1]/6)*6-R,n=Math.ceil(2*R/s),v=[];for(let i=0;i<=n;i++){v.push([]);for(let j=0;j<=n;j++)v[i].push(PM.draw.land(x0+i*s,-(y0+j*s))/.75)}
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){const q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],h=q.map(p=>v[p[0]][p[1]]);for(let l=Math.ceil(Math.min(...h));l<Math.max(...h);l++){const m=[];for(let a=0;a<4;a++){const d=(a+1)%4;if((h[a]<l)!==(h[d]<l)){const t=(l-h[a])/(h[d]-h[a]);m.push(x0+(q[a][0]+(q[d][0]-q[a][0])*t)*s,y0+(q[a][1]+(q[d][1]-q[a][1])*t)*s,z)}}if(m.length>=6)o.push(...m.slice(0,6))}}
    this.lk=key;return this.ld=new Float32Array(o);
  }
  seat(l){                                              // seated people, kept until somebody moves
    const key=JSON.stringify(l.map(b=>[b.kind,b.x,b.y,b.z,b.side,b.tall,b.ref]));if(key===this.sat)return;this.sat=key;
    const m=l.map(b=>PM.seated.mesh(b.kind)),o=new Float32Array(m.reduce((n,x)=>n+x.length/3*10,0));let k=0;
    l.forEach((b,n)=>{const p=m[n],ax=b.side[0]-b.x,ay=b.side[1]-b.y,fx=b.front[0]-b.x,fy=b.front[1]-b.y;for(let i=0;i<p.length;i+=3){o[k]=b.x+p[i]*ax+p[i+1]*fx;o[k+1]=b.y+p[i]*ay+p[i+1]*fy;o[k+2]=b.z+p[i+2]*b.tall;o[k+5]=1;o[k+6]=.05;o[k+7]=198;o[k+8]=b.ref||0;k+=10}});
    this.fill(this.b.folk,o);
  }
  above(mesh){
    const m=new Mesh();let id=200;const fine=()=>(id=id>=250?200:id+1);for(const b of[...mesh.bills,...mesh.folk]){
      if(b.tops){let z=b.z+(b.real||1.7);for(const p of b.tops){m.prism(p,z,z+.004,{tone:1,part:fine(),ref:b.ref});z+=.005}}
      else{const r=b.w*.42,n=40,z=b.z+b.h*.6;m.prism(Array.from({length:n},(_,i)=>{const a=i/n*2*Math.PI,q=r*(.9+.08*Math.sin(i*2.6)+.05*Math.sin(i*1.1));return[b.x+q*Math.cos(a),b.y+q*Math.sin(a)]}),z,z+.01,{tone:.9,part:255,ref:b.ref})}
    }
    return m.v;
  }
  size(w,h,scale){
    const W=Math.max(2,Math.round(w*scale)),H=Math.max(2,Math.round(h*scale)),gl=this.gl;this.scale=scale;if(this.c.width!==W||this.c.height!==H){this.c.width=W;this.c.height=H}
    if(this.fb&&this.fb.W===W&&this.fb.H===H)return;if(this.fb){gl.deleteFramebuffer(this.fb.f);this.fb.t.forEach(t=>gl.deleteTexture(t))}
    const tex=(a,b,c)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,a,W,H,0,b,c,null);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return t};
    const t=[tex(gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),tex(gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),tex(gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT)],f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);
    [gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1,gl.DEPTH_ATTACHMENT].forEach((a,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,a,gl.TEXTURE_2D,t[i],0));this.fb={f,t,W,H};
  }
  camera(){
    const b=basis(this.yaw,this.pitch),x=this.mesh.box,dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2],W=this.c.width,H=this.c.height;let mx=.3,my=.3;
    for(let i=0;i<8;i++){const p=[x[i&1?3:0]-this.mid[0],x[i&2?4:1]-this.mid[1],x[i&4?5:2]-this.mid[2]];mx=Math.max(mx,Math.abs(dot(p,b.r)));my=Math.max(my,Math.abs(dot(p,b.u)))}
    const k=Math.min(W/2/(mx*1.18),H/2/(my*1.24))*this.zoom,c=this.mid.map((m,i)=>m+b.r[i]*this.pan[0]+b.u[i]*this.pan[1]),D=260;this.k=k/this.scale;
    return{...b,V:mat(b.r,b.u,b.e,c,2*k/W,2*k/H,D),D:D*2};
  }
  render(){
    const gl=this.gl,cam=this.camera(),x=this.mesh.box,R=hyp(x[3]-x[0],x[4]-x[1],x[5]-x[2])/2+1.5,L=mat(SUN.r,SUN.u,SUN.e,this.mid,1/R,1/R,R*3),B=this.b,over=this.pitch>1.2;if(over&&this.high){this.fill(B.tops,this.above(this.high));this.high=null}const draw=(b,m=gl.TRIANGLES)=>{if(b.count){gl.bindVertexArray(b.v);gl.drawArrays(m,0,b.count)}},use=p=>{gl.useProgram(p.id);return p.u};let u;
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.sh.f);gl.viewport(0,0,2048,2048);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,2);u=use(this.p.shadow);gl.uniformMatrix4fv(u.uL,false,L);draw(B.solid);draw(B.folk);gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb.f);gl.viewport(0,0,this.fb.W,this.fb.H);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);gl.clearBufferfv(gl.COLOR,0,[.955,.955,.95,1]);gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]);gl.clearBufferfv(gl.DEPTH,0,[1]);
    u=use(this.p.solid);gl.uniformMatrix4fv(u.uV,false,cam.V);gl.uniformMatrix4fv(u.uL,false,L);gl.uniform3fv(u.uD,SUN.e);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.sh.t);gl.uniform1i(u.uS,0);draw(B.ground);draw(over?B.tops:B.folk);gl.depthMask(false);gl.drawBuffers([gl.NONE,gl.COLOR_ATTACHMENT1]);draw(B.glass);draw(B.gap);gl.depthMask(true);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);draw(B.solid);   // glass marks what is behind it as part of the building
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.NONE]);u=use(this.p.line);gl.uniformMatrix4fv(u.uV,false,cam.V);draw(B.line,gl.LINES);
    const e=cam.e,above=this.pitch>1.2,V=cam.V,stand=Math.max(Math.cos(this.pitch),.74),v=[];
    const bills=(above?[]:this.mesh.bills).map(b=>({...b,d:b.x*e[0]+b.y*e[1]+b.z*e[2]})).sort((a,b)=>a.d-b.d);
    for(const b of bills){
      const[ax,ay,aw,ah]=CELL[b.kind],d=.6,shr=b.kind==='shrub'?1:0,hw=b.w/2*(shr?1.1:1),H=b.h*(shr?1.55:1),turn=b.face&&b.face[0]*cam.r[0]+b.face[1]*cam.r[1]<-.02,near=b.person?b.near??.42:0;
      const at=(s,t)=>{const p=[0,1,2].map(k=>[b.x,b.y,b.z][k]+cam.r[k]*s*hw+cam.u[k]*t*H*stand),z=b.z+t*H,q=V[2]*b.x+V[6]*b.y+V[10]*z+V[14]-near/260;return[...p,(ax+((turn?-s:s)>0?aw-d:d))/AW,(ay+(t?d:ah-d))/AH,b.ref||0,q]};
      v.push(...at(-1,0),...at(1,0),...at(1,1),...at(-1,0),...at(1,1),...at(-1,1));
    }
    this.fill(B.bill,v);
    if(v.length){gl.bindTexture(gl.TEXTURE_2D,this.art);u=use(this.p.bill);gl.uniformMatrix4fv(u.uV,false,cam.V);gl.uniform1i(u.uT,0);gl.drawBuffers([gl.NONE,gl.COLOR_ATTACHMENT1]);gl.uniform1i(u.uM,1);draw(B.bill);gl.depthFunc(gl.LEQUAL);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.NONE]);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.uniform1i(u.uM,0);draw(B.bill)}
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.NONE]);u=use(this.p.glass);gl.uniformMatrix4fv(u.uV,false,cam.V);draw(B.glass);gl.depthMask(true);gl.disable(gl.BLEND);gl.depthFunc(gl.LESS);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,this.fb.W,this.fb.H);gl.disable(gl.DEPTH_TEST);u=use(this.p.ink);this.fb.t.forEach((t,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t)});gl.uniform1i(u.uC,0);gl.uniform1i(u.uG,1);gl.uniform1i(u.uZ,2);gl.uniform2f(u.uP,1/this.fb.W,1/this.fb.H);gl.uniform1f(u.uW,this.scale*(this.weight||1));gl.uniform1f(u.uR,cam.D);gl.uniform2f(u.uSel,this.sel%256,Math.floor(this.sel/256));
    gl.bindVertexArray(B.line.v);gl.drawArrays(gl.TRIANGLES,0,3);gl.activeTexture(gl.TEXTURE0);
  }
  pick(x,y){                                            // the object under a point, in screen pixels
    if(!this.fb)return null;const gl=this.gl,p=new Uint8Array(4);gl.bindFramebuffer(gl.FRAMEBUFFER,this.fb.f);gl.readBuffer(gl.COLOR_ATTACHMENT1);gl.readPixels(Math.round(x*this.scale),this.fb.H-1-Math.round(y*this.scale),1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);gl.bindFramebuffer(gl.FRAMEBUFFER,null);return this.mesh.refs[p[2]+p[3]*256]||null;
  }
  middle(b){return this.mid.map((m,i)=>m+b.r[i]*this.pan[0]+b.u[i]*this.pan[1])}
  floor(x,y){                                           // screen pixels to a place on the floor, in plan coordinates
    const b=this.camera(),c=this.middle(b),p=(x-this.c.width/this.scale/2)/this.k,q=(this.c.height/this.scale/2-y)/this.k,f=c.map((v,i)=>v+b.r[i]*p+b.u[i]*q),t=-f[2]/b.e[2];return[f[0]+b.e[0]*t,-(f[1]+b.e[1]*t)];
  }
  screen(x,y,z){                                        // and back
    const b=this.camera(),c=this.middle(b),d=[x-c[0],-y-c[1],z-c[2]],dot=u=>d[0]*u[0]+d[1]*u[1]+d[2]*u[2];return[this.c.width/this.scale/2+dot(b.r)*this.k,this.c.height/this.scale/2-dot(b.u)*this.k];
  }
  face(x,y,z,size,yaw,pitch=.72){                       // stands the camera in front of one piece
    this.yaw=yaw;this.pitch=pitch;this.zoom=1;this.pan=[0,0];const b=this.camera(),d=[x-this.mid[0],-y-this.mid[1],z-this.mid[2]],dot=u=>d[0]*u[0]+d[1]*u[1]+d[2]*u[2];
    this.zoom=Math.max(.3,Math.min(12,Math.min(this.c.width,this.c.height)/this.scale/(size*2.6)/this.k));this.pan=[dot(b.r),dot(b.u)];
  }
  choose(same){this.sel=Math.max(0,this.mesh.refs.findIndex(r=>r&&same(r)))}
}

// ---- Thumbnails, made once each ----
let small=null,held='';const made=new Map();
function studio(){
  if(small?.gl.isContextLost())small=null;
  if(!small){small=new View(document.createElement('canvas'));small.weight=.8;held=''}
  return small;
}
const CARS=/^(Car|Hatch|SUV|Van|Motorbike|Bicycle)$/;
// One piece, door, window or ready room standing alone, and the direction its front faces.
function model(key,kind){
  if(kind==='room'){const n=build(PM.layout.sample(key));n.ground=BASE;return{m:n,front:0,pitch:.8,side:-.62}}
  const m=new Mesh();m.ground=0;
  if(kind==='furniture'){
    const d=PM.lib.ITEMS.get(key);m.parts(PM.lib.solids({piece:key,w:d.w,l:d.l}),P,0,0);for(const b of[...m.bills,...m.folk]){const w=b.person?.42:b.w/2;m.box=[Math.min(m.box[0],b.x-w),Math.min(m.box[1],b.y-.3),0,Math.max(m.box[3],b.x+w),Math.max(m.box[4],b.y+.3),Math.max(m.box[5],b.z+(b.real||b.h))]}
    const car=CARS.test(key);return{m,front:car?Math.PI:0,pitch:.5,side:car?2.55:.6};
  }
  const T=kind==='door'?PM.lib.DOORS:PM.lib.WINDOWS,d=T[key],o={type:kind,style:key,width:d.w,height:d.h||2.1,outward:kind==='door'},t=.15,s=d.sill||0,z=Math.max(2.5,s+o.height+.35),e=key==='pocket'||key==='barn'?d.w:.4,w=(a,b,z0,z1)=>m.prism([[a,0],[b,0],[b,t],[a,t]].map(P),z0,z1,{part:1});   // a short piece of wall around the opening
  w(-e,0,0,z);w(d.w,d.w+.4,0,z);w(0,d.w,s+o.height,z);if(s)w(0,d.w,0,s);m.parts(PM.lib.openParts(o,t),P,s,0);return{m,front:0,pitch:.5,side:key==='bay'?.55:-.5};
}
function thumb(key,kind='furniture',px=160){
  const id=kind+key+px;if(made.has(id))return made.get(id);
  try{
    const v=studio(),d=model(key,kind);held='';v.yaw=d.side;v.pitch=d.pitch;v.zoom=kind==='room'?1.12:1;v.size(px,px,2);v.load(d.m,{land:false});v.render();v.zoom=1;
    const url=v.c.toDataURL('image/png');if(v.gl.isContextLost()){small=null;return''}made.set(id,url);return url;
  }catch(e){console.warn(e);made.set(id,'');return''}
}
// The large preview: turn is measured from the front of the piece.
function spin(canvas,key,kind,turn,pitch,zoom=1){
  const b=canvas.getBoundingClientRect(),w=Math.round(b.width),h=Math.round(b.height);if(w<20||h<20)return true;
  try{
    const v=studio(),d=model.last?.id===kind+key?model.last:(model.last={id:kind+key,...model(key,kind)}),z=2;
    v.size(w,h,z);if(held!==kind+key){v.load(d.m,{land:false});held=kind+key}v.yaw=d.front+turn;v.pitch=pitch;v.zoom=zoom;v.render();v.zoom=1;
    canvas.width=v.c.width;canvas.height=v.c.height;canvas.getContext('2d').drawImage(v.c,0,0);return!v.gl.isContextLost();
  }catch(e){console.warn(e);return false}
}
PM.view3={View,build,thumb,spin,basis};
})(globalThis.PM=globalThis.PM||{});
