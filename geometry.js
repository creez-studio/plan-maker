// Room geometry. Everything is in metres, y grows downwards like the screen.
// A room is the polygon of its inside faces, because that is what a laser measures.
(function(PM){
'use strict';
const hyp=Math.hypot, mod=(i,n)=>((i%n)+n)%n;
const uid=()=>Math.random().toString(36).slice(2,10);

function area(p){let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]}return s/2}
function edge(room,i){
  const a=room.pts[i],b=room.pts[(i+1)%room.pts.length],dx=b[0]-a[0],dy=b[1]-a[1],len=hyp(dx,dy)||1e-9;
  const u=[dx/len,dy/len];
  return {a,b,len,u,out:[u[1],-u[0]]};
}
function perimeter(room){return room.pts.reduce((s,_,i)=>s+edge(room,i).len,0)}
function inside(p,poly){
  let r=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[i],b=poly[j];
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])r=!r;
  }
  return r;
}
function segDist(p,a,b){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy||1e-12;
  const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l));
  return hyp(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
}
function crosses(pts){
  const o=(a,b,c)=>Math.sign((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])),n=pts.length;
  for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){
    if(i===0&&j===n-1)continue;
    const a=pts[i],b=pts[i+1],c=pts[j],d=pts[(j+1)%n];
    if(o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0)return true;
  }
  return false;
}

function makeRoom(pts,name){
  pts=pts.map(p=>[p[0],p[1]]);
  if(area(pts)<0)pts.reverse();                      // keep the inside on a known side
  const room={id:uid(),name,height:null,pts,walls:[],diags:[],openings:[]};
  room.walls=pts.map((_,i)=>{
    const {u}=edge(room,i),near=Math.sin(7*Math.PI/180);
    return {len:null,axis:Math.abs(u[1])<near?'h':Math.abs(u[0])<near?'v':null};
  });
  solve(room);
  return room;
}

function linsolve(A,b){
  const n=b.length;
  for(let c=0;c<n;c++){
    let p=c;for(let r=c+1;r<n;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;
    if(Math.abs(A[p][c])<1e-12)continue;
    [A[c],A[p]]=[A[p],A[c]];[b[c],b[p]]=[b[p],b[c]];
    for(let r=c+1;r<n;r++){const f=A[r][c]/A[c][c];if(f){for(let k=c;k<n;k++)A[r][k]-=f*A[c][k];b[r]-=f*b[c]}}
  }
  const x=Array(n).fill(0);
  for(let r=n-1;r>=0;r--){let s=b[r];for(let k=r+1;k<n;k++)s-=A[r][k]*x[k];x[r]=Math.abs(A[r][r])<1e-12?0:s/A[r][r]}
  return x;
}

// Moves the corners so measured walls and diagonals get their true length. Walls drawn
// straight stay straight, until a diagonal is measured: then the diagonal decides the angles.
function solve(room){
  const n=room.pts.length,X=room.pts.map(p=>[...p]),free=room.diags.some(d=>d.len);
  for(let it=0;it<200;it++){
    const N=2*(n-1),A=Array.from({length:N},()=>Array(N).fill(0)),B=Array(N).fill(0);
    const row=(a,b,cx,cy,r,w)=>{                    // w*(c.(db-da)) = w*r, corner 0 never moves
      const t=[];if(a)t.push([2*a-2,-cx],[2*a-1,-cy]);if(b)t.push([2*b-2,cx],[2*b-1,cy]);
      for(const[i,ci]of t){B[i]+=w*w*ci*r;for(const[j,cj]of t)A[i][j]+=w*w*ci*cj}
    };
    const dir=(a,b)=>{const x=X[b][0]-X[a][0],y=X[b][1]-X[a][1],l=hyp(x,y)||1e-9;return[x/l,y/l,l]};
    for(let i=0;i<n;i++){
      const j=(i+1)%n,[x,y,l]=dir(i,j),w=room.walls[i];
      row(i,j,-y,x,0,2);
      if(w.len)row(i,j,x,y,w.len-l,100);else row(i,j,x,y,0,1);
      if(w.axis&&(!free||i===0)){
        if(w.axis==='h')row(i,j,0,1,X[i][1]-X[j][1],300);else row(i,j,1,0,X[i][0]-X[j][0],300);
      }
    }
    for(const d of room.diags)if(d.len){const[x,y,l]=dir(d.a,d.b);row(d.a,d.b,x,y,d.len-l,100)}
    const s=linsolve(A,B);let big=Math.max(...s.map(Math.abs)),k=big>1?1/big:1;
    for(let i=1;i<n;i++){X[i][0]+=k*s[2*i-2];X[i][1]+=k*s[2*i-1]}
    if(big<1e-8)break;
  }
  if(X.every(p=>p.every(Number.isFinite)))room.pts=X;
  for(const o of room.openings)fitOpening(room,o);
  return room;
}
// Largest gap in metres between what was measured and what the shape can satisfy.
function mismatch(room){
  let m=0;
  room.walls.forEach((w,i)=>{if(w.len)m=Math.max(m,Math.abs(edge(room,i).len-w.len))});
  for(const d of room.diags)if(d.len)m=Math.max(m,Math.abs(hyp(room.pts[d.a][0]-room.pts[d.b][0],room.pts[d.a][1]-room.pts[d.b][1])-d.len));
  return m;
}
const wallLength=(room,i)=>room.walls[i].len||edge(room,i).len;
function nextUnmeasured(room,from){
  const n=room.walls.length;
  for(let k=1;k<=n;k++){const i=mod(from+k,n);if(!room.walls[i].len)return i}
  return -1;
}
function fitOpening(room,o){
  const L=edge(room,o.wall).len;
  o.width=Math.min(Math.max(o.width,.05),L);o.pos=Math.max(0,Math.min(o.pos,L-o.width));
}

function outer(room,t){
  const n=room.pts.length;
  return room.pts.map((p,i)=>{
    const e=edge(room,mod(i-1,n)),f=edge(room,i),c=1+e.out[0]*f.out[0]+e.out[1]*f.out[1];
    if(c<.15)return[p[0]+f.out[0]*t,p[1]+f.out[1]*t];
    return[p[0]+(e.out[0]+f.out[0])*t/c,p[1]+(e.out[1]+f.out[1])*t/c];
  });
}
function labelPoint(pts){                            // the roomiest spot, so names stay inside L shapes
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const mid=[(x0+x1)/2,(y0+y1)/2];let best=null,score=-1;
  for(let i=1;i<20;i++)for(let j=1;j<20;j++){
    const p=[x0+(x1-x0)*i/20,y0+(y1-y0)*j/20];if(!inside(p,pts))continue;
    let d=Infinity;for(let k=0;k<pts.length;k++)d=Math.min(d,segDist(p,pts[k],pts[(k+1)%pts.length]));
    d-=.05*hyp(p[0]-mid[0],p[1]-mid[1]);
    if(d>score){score=d;best=p}
  }
  return best||mid;
}
function bounds(plan){
  const b=[Infinity,Infinity,-Infinity,-Infinity];
  for(const r of plan.rooms)for(const p of outer(r,plan.wall)){b[0]=Math.min(b[0],p[0]);b[1]=Math.min(b[1],p[1]);b[2]=Math.max(b[2],p[0]);b[3]=Math.max(b[3],p[1])}
  return plan.rooms.length?b:null;
}
// Offset that puts a room one wall thickness from its neighbour, or lines up their faces.
function snapRoom(room,plan,tol){
  const best=[null,null],keep=(ax,d,s)=>{if(Math.abs(d)<=tol&&(!best[ax]||s+Math.abs(d)<best[ax][1]))best[ax]=[d,s+Math.abs(d)]};
  for(const o of plan.rooms){
    if(o.id===room.id)continue;
    for(let i=0;i<room.pts.length;i++)for(let j=0;j<o.pts.length;j++){
      const e=edge(room,i),f=edge(o,j);
      for(const ax of[0,1]){
        if(Math.abs(e.u[ax])>.01||Math.abs(f.u[ax])>.01)continue;
        const q=1-ax,overlap=Math.min(Math.max(e.a[q],e.b[q]),Math.max(f.a[q],f.b[q]))-Math.max(Math.min(e.a[q],e.b[q]),Math.min(f.a[q],f.b[q]));
        if(e.out[ax]*f.out[ax]<0){if(overlap>-tol)keep(ax,f.a[ax]+f.out[ax]*plan.wall-e.a[ax],0)}
        else if(overlap>-1)keep(ax,f.a[ax]-e.a[ax],tol*.5);
      }
    }
  }
  return[best[0]?best[0][0]:0,best[1]?best[1][0]:0];
}
function move(room,dx,dy){room.pts=room.pts.map(p=>[p[0]+dx,p[1]+dy])}

function openingShape(room,o,t){
  const e=edge(room,o.wall),at=(s,d)=>[e.a[0]+e.u[0]*s+e.out[0]*d,e.a[1]+e.u[1]*s+e.out[1]*d];
  const s0=o.pos,s1=o.pos+o.width,r={rect:[at(s0,0),at(s1,0),at(s1,t),at(s0,t)],mid:[at(s0,t/2),at(s1,t/2)]};
  if(o.type==='door'){
    const h=o.right?s1:s0,sg=o.right?-1:1,d0=o.outward?t:0,k=o.outward?1:-1,arc=[];
    for(let i=0;i<=16;i++){const a=i/16*Math.PI/2;arc.push(at(h+sg*o.width*Math.sin(a),d0+k*o.width*Math.cos(a)))}
    r.leaf=[at(h,d0),arc[0]];r.arc=arc;
  }
  return r;
}

// Wall faces as single lines for CAD: cut at openings, no lines hidden inside a shared wall.
function faces(plan){
  const t=plan.wall,outs=plan.rooms.map(r=>outer(r,t)),segs=[];
  const lerp=(a,b,s)=>[a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s];
  plan.rooms.forEach((r,ri)=>{
    r.pts.forEach((p,i)=>segs.push([p,r.pts[(i+1)%r.pts.length]]));
    outs[ri].forEach((p,i)=>{
      const q=outs[ri][(i+1)%outs[ri].length],cuts=[0,1];
      outs.forEach((o,oi)=>{if(oi===ri)return;o.forEach((c,k)=>{
        const d=o[(k+1)%o.length],den=(q[0]-p[0])*(d[1]-c[1])-(q[1]-p[1])*(d[0]-c[0]);
        if(Math.abs(den)<1e-9)return;
        const s=((c[0]-p[0])*(d[1]-c[1])-(c[1]-p[1])*(d[0]-c[0]))/den;if(s>0&&s<1)cuts.push(s);
      })});
      cuts.sort((a,b)=>a-b);
      for(let k=0;k<cuts.length-1;k++){
        if(cuts[k+1]-cuts[k]<1e-6)continue;
        const m=lerp(p,q,(cuts[k]+cuts[k+1])/2);
        const hidden=outs.some((o,oi)=>oi!==ri&&inside(m,o)&&!o.some((c,z)=>segDist(m,c,o[(z+1)%o.length])<.001));
        if(!hidden)segs.push([lerp(p,q,cuts[k]),lerp(p,q,cuts[k+1])]);
      }
    });
  });
  let res=segs;
  for(const r of plan.rooms)for(const o of r.openings){
    const e=edge(r,o.wall),next=[];
    for(const[a,b]of res){
      const L=hyp(b[0]-a[0],b[1]-a[1]),pa=[a[0]-e.a[0],a[1]-e.a[1]],pb=[b[0]-e.a[0],b[1]-e.a[1]];
      const dot=(p,v)=>p[0]*v[0]+p[1]*v[1],da=dot(pa,e.out),db=dot(pb,e.out);
      if(L<1e-6)continue;
      if(Math.abs(da-db)>.002||da<-.005||da>t+.005){next.push([a,b]);continue}
      const sa=dot(pa,e.u),sb=dot(pb,e.u),f=s=>(s-sa)/(sb-sa);
      let lo=f(o.pos),hi=f(o.pos+o.width);if(lo>hi)[lo,hi]=[hi,lo];
      if(hi<=0||lo>=1){next.push([a,b]);continue}
      if(lo>1e-6)next.push([a,lerp(a,b,lo)]);
      if(hi<1-1e-6)next.push([lerp(a,b,hi),b]);
    }
    res=next;
  }
  return res;
}

// ---- Units ----
const FR=['','⅛','¼','⅜','½','⅝','¾','⅞'];
function fmt(m,unit){
  if(unit==='mm')return Math.round(m*1000)+' mm';
  if(unit==='ft'){const e=Math.round(m/.0254*8),ft=Math.floor(e/96),r=e-ft*96;return ft+'′ '+Math.floor(r/8)+FR[r%8]+'″'}
  return m.toFixed(3)+' m';
}
function fmtArea(a,unit){return unit==='ft'?(a*10.7639104).toFixed(1)+' ft²':a.toFixed(2)+' m²'}
function parse(text,unit){
  let s=String(text).trim().toLowerCase().replace(',','.').replace(/[′’]/g,"'").replace(/[″”]|''/g,'"');
  FR.forEach((f,i)=>{if(f)s=s.replace(f,' '+i+'/8')});
  let m=s.match(/^(\d*\.?\d+)\s*(mm|cm|m)$/);
  if(m)return m[1]*{mm:.001,cm:.01,m:1}[m[2]];
  if(unit!=='ft'){m=s.match(/^\d*\.?\d+$/);if(m)return s*(unit==='mm'?.001:1)}
  m=s.match(/^(?:(\d*\.?\d+)\s*(?:'|ft))?\s*(?:(\d*\.?\d+)(?!\s*\/)\s*)?(?:(\d+)\s*\/\s*(\d+)\s*)?("|in)?$/);
  if(m&&(m[1]||m[2]||m[3])){
    if(!m[1]&&!m[5]&&m[2]&&!m[3])return m[2]*.3048;    // a plain number means feet
    return(+(m[1]||0)*12+ +(m[2]||0)+(m[3]?m[3]/m[4]:0))*.0254;
  }
  m=s.match(/^(\d+)\s+(\d*\.?\d+)$/);
  return m?(m[1]*12+ +m[2])*.0254:NaN;
}

// ---- Saved data: rebuild every field so a damaged or foreign file cannot break the app ----
function clean(d){
  const num=(v,f=null,lo=0,hi=1000)=>typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi?v:f,str=(v,f)=>typeof v==='string'&&v.trim()?v.trim().slice(0,60):f;
  if(!d||!Array.isArray(d.rooms))throw Error('This is not a Plan Maker file');
  const plan={id:str(d.id,uid()),name:str(d.name,'Untitled plan'),unit:['m','mm','ft'].includes(d.unit)?d.unit:'m',wall:num(d.wall,.15,.01,2),updated:num(d.updated,Date.now(),0,1e15),rooms:[]};
  d.rooms.forEach((r,k)=>{
    const pts=(r.pts||[]).map(p=>[num(p&&p[0],NaN,-1e5,1e5),num(p&&p[1],NaN,-1e5,1e5)]),n=pts.length;
    if(n<3||n>200||pts.some(p=>p.some(Number.isNaN)))return;
    const idx=v=>Number.isInteger(v)&&v>=0&&v<n;
    plan.rooms.push({id:uid(),name:str(r.name,'Room '+(k+1)),height:num(r.height)||null,pts,
      walls:pts.map((_,i)=>{const w=(r.walls||[])[i]||{};return{len:num(w.len)||null,axis:['h','v'].includes(w.axis)?w.axis:null}}),
      diags:(r.diags||[]).filter(x=>x&&idx(x.a)&&idx(x.b)&&x.a!==x.b).map(x=>({a:x.a,b:x.b,len:num(x.len)||null})),
      openings:(r.openings||[]).filter(o=>o&&idx(o.wall)).map(o=>({id:uid(),type:o.type==='window'?'window':'door',wall:o.wall,pos:num(o.pos,0),width:num(o.width,.9,.05),height:num(o.height,2.1),sill:num(o.sill,0),right:!!o.right,outward:!!o.outward}))});
  });
  return plan;
}
const newPlan=name=>({id:uid(),name,unit:'m',wall:.15,updated:Date.now(),rooms:[]});

PM.geo={uid,area,edge,perimeter,inside,segDist,crosses,makeRoom,solve,mismatch,wallLength,nextUnmeasured,fitOpening,outer,labelPoint,bounds,snapRoom,move,openingShape,faces,fmt,fmtArea,parse,clean,newPlan};
})(globalThis.PM=globalThis.PM||{});
