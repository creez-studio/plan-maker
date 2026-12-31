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
  const room={id:uid(),name,height:null,pts,walls:[],diags:[],angles:[],openings:[]};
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
// Joined rooms are solved together: the wall between them keeps its thickness and unmeasured
// walls take their length from the neighbour. Measured lengths always win over the join.
function solveRooms(rooms,joins=[],wall=.15){
  const at=new Map(),X=[];for(const r of rooms){at.set(r.id,X.length);r.pts.forEach(p=>X.push([...p]))}
  const N=2*(X.length-1);
  for(let it=0;it<120;it++){
    const A=Array.from({length:N},()=>new Float64Array(N)),B=new Float64Array(N);
    const row=(terms,res,w)=>{                          // sum of c.dp = res; point 0 never moves
      const t=[];for(const[p,cx,cy]of terms)if(p)t.push([2*p-2,cx],[2*p-1,cy]);
      for(const[i,ci]of t){B[i]+=w*w*ci*res;for(const[j,cj]of t)A[i][j]+=w*w*ci*cj}
    };
    const dir=(a,b)=>{const x=X[b][0]-X[a][0],y=X[b][1]-X[a][1],l=hyp(x,y)||1e-9;return[x/l,y/l,l]};
    for(const r of rooms){
      const o=at.get(r.id),n=r.pts.length,free=r.diags.some(d=>d.len);
      if(o)row([[o,1,0]],0,.1),row([[o,0,1]],0,.1);
      for(let i=0;i<n;i++){
        const a=o+i,b=o+(i+1)%n,[x,y,l]=dir(a,b),w=r.walls[i],two=(cx,cy)=>[[a,-cx,-cy],[b,cx,cy]];
        row(two(-y,x),0,2);
        if(w.len)row(two(x,y),w.len-l,300);else row(two(x,y),0,1);
        if(w.axis&&(!free||i===0)){if(w.axis==='h')row(two(0,1),X[a][1]-X[b][1],900);else row(two(1,0),X[a][0]-X[b][0],900)}
      }
      for(const d of r.diags)if(d.len){const a=o+d.a,b=o+d.b,[x,y,l]=dir(a,b);row([[a,-x,-y],[b,x,y]],d.len-l,300)}
      for(const g of r.angles||[]){
        const p=o+mod(g.v-1,n),v=o+g.v,q=o+(g.v+1)%n,[x,y,l]=dir(p,v),[X2,Y2,l2]=dir(v,q);
        const turn=Math.atan2(x*Y2-y*X2,x*X2+y*Y2),res=(180-g.deg)*Math.PI/180-turn,P=[-y/l,x/l],Q=[-Y2/l2,X2/l2];
        row([[q,Q[0],Q[1]],[v,-Q[0]-P[0],-Q[1]-P[1]],[p,P[0],P[1]]],res,600);
      }
    }
    for(const j of joins){
      const ra=rooms.find(r=>r.id===j.a),rb=rooms.find(r=>r.id===j.b);if(!ra||!rb)continue;
      const a=at.get(j.a),b=at.get(j.b),na=ra.pts.length,nb=rb.pts.length,a0=a+j.ai,a1=a+(j.ai+1)%na,b0=b+j.bi,b1=b+(j.bi+1)%nb;
      const[x,y]=dir(a0,a1),t=joinThick(j,rooms,wall),nx=y,ny=-x,gap=(p,q)=>(X[q][0]-X[p][0])*nx+(X[q][1]-X[p][1])*ny,along=(p,q)=>(X[q][0]-X[p][0])*x+(X[q][1]-X[p][1])*y;
      for(const q of[b0,b1])row([[a0,-nx,-ny],[q,nx,ny]],t-gap(a0,q),10);
      if(j.f[0])row([[a0,-x,-y],[b1,x,y]],-along(a0,b1),j.k===0?8:5);
      if(j.f[1])row([[a1,-x,-y],[b0,x,y]],-along(a1,b0),j.k===1?8:5);
    }
    const s=linsolve(A,B);let big=0;for(const v of s)big=Math.max(big,Math.abs(v));const k=big>1?1/big:1;
    for(let i=1;i<X.length;i++){X[i][0]+=k*s[2*i-2];X[i][1]+=k*s[2*i-1]}
    if(big<1e-7)break;
  }
  if(X.every(p=>p.every(Number.isFinite)))for(const r of rooms){const o=at.get(r.id);r.pts=r.pts.map((_,i)=>X[o+i])}
  for(const r of rooms)for(const o of r.openings)fitOpening(r,o);
}
function solve(room){solveRooms([room]);return room}

// ---- Joined rooms ----
const joinThick=(j,rooms,wall)=>{const f=(id,i)=>rooms.find(r=>r.id===id)?.walls[i]?.thick;return f(j.a,j.ai)||f(j.b,j.bi)||wall};
function group(plan,id){                                // the rooms connected to this one
  const ids=new Set([id]);for(let grew=true;grew;){grew=false;for(const j of plan.joins)if(ids.has(j.a)!==ids.has(j.b)){ids.add(j.a);ids.add(j.b);grew=true}}
  return plan.rooms.filter(r=>ids.has(r.id));
}
function groups(plan){const seen=new Set(),out=[];for(const r of plan.rooms)if(!seen.has(r.id)){const g=group(plan,r.id);g.forEach(x=>seen.add(x.id));out.push(g)}return out}
const partner=(plan,room,i)=>{for(const j of plan.joins){if(j.a===room.id&&j.ai===i)return{room:plan.rooms.find(r=>r.id===j.b),i:j.bi,j};if(j.b===room.id&&j.bi===i)return{room:plan.rooms.find(r=>r.id===j.a),i:j.ai,j}}return null};
function facing(e,f){                                   // how two walls sit back to back
  if(e.out[0]*f.out[0]+e.out[1]*f.out[1]>-.9998)return null;
  const p=q=>[(q[0]-e.a[0])*e.u[0]+(q[1]-e.a[1])*e.u[1],(q[0]-e.a[0])*e.out[0]+(q[1]-e.a[1])*e.out[1]],b=p(f.b),a=p(f.a);
  return{gap:(a[1]+b[1])/2,start:b[0],end:a[0]-e.len,overlap:Math.min(a[0],e.len)-Math.max(b[0],0)};
}
function joinRoom(plan,room,tol=.006){                  // records every wall this room now shares
  const made=[];
  for(const o of plan.rooms)if(o!==room)for(let i=0;i<room.pts.length;i++)for(let k=0;k<o.pts.length;k++){
    if(partner(plan,room,i)||partner(plan,o,k))continue;
    const q=facing(edge(room,i),edge(o,k)),t=room.walls[i].thick||o.walls[k].thick||plan.wall;
    if(!q||q.overlap<.2||Math.abs(q.gap-t)>tol)continue;
    const lim=room.walls[i].len&&o.walls[k].len?.12:.5,f=[Math.abs(q.start)<lim,Math.abs(q.end)<lim];
    plan.joins.push({a:room.id,ai:i,b:o.id,bi:k,f,k:Math.abs(q.start)<=Math.abs(q.end)?0:1});made.push(o);
  }
  return[...new Set(made)];
}
function separate(plan,id,other){plan.joins=plan.joins.filter(j=>!((j.a===id&&(!other||j.b===other))||(j.b===id&&(!other||j.a===other))))}
function tidyJoins(plan){
  plan.joins=plan.joins.filter(j=>{
    const a=plan.rooms.find(r=>r.id===j.a),b=plan.rooms.find(r=>r.id===j.b);if(!a?.walls[j.ai]||!b?.walls[j.bi])return false;
    const q=facing(edge(a,j.ai),edge(b,j.bi));if(!q||q.overlap<.05)return false;
    const la=a.walls[j.ai].len,lb=b.walls[j.bi].len;if(la&&lb&&Math.abs(la-lb)>.12&&j.f[0]&&j.f[1])j.f[1-j.k]=false;   // really different lengths, not a slip
    return true;
  });
}
// Solves a room together with everything joined to it, and carries attached walls along.
function settle(plan,room){
  carry(plan,()=>{
    tidyJoins(plan);
    for(const g of room?[group(plan,room.id)]:groups(plan)){
      const ids=new Set(g.map(r=>r.id));solveRooms(g,plan.joins.filter(j=>ids.has(j.a)),plan.wall);
    }
    for(const h of hosts(plan))for(let w=0;w<(h.pts?h.pts.length:1);w++)layoutParts(plan,h,w);
  });
  if(plan.items.some(i=>i.type==='grid')&&plan.items.every(i=>i.type!=='grid'||i.auto))plan.items=plan.items.filter(i=>i.type!=='grid').concat(gridFromWalls(plan));
}

// ---- Joints between free walls and lines ----
const NEAR=.0015,ENDS=['a','b'],loose=(i,k)=>!!i['f'+k],same=(p,q)=>hyp(p[0]-q[0],p[1]-q[1])<NEAR;
const segItems=plan=>plan.items.filter(isSeg);
function node(plan,i,k){                                // every end joined to this one, itself included
  if(loose(i,k)||!['wall','line'].includes(i.type))return[[i,k]];
  const out=[];for(const o of plan.items)if(o.type==='wall'||o.type==='line')for(const m of ENDS)if((o===i&&m===k)||(!loose(o,m)&&same(o[m],i[k])))out.push([o,m]);
  return out;
}
function restsOn(plan,i,k){                             // the wall an end stands against
  if(loose(i,k))return null;const p=i[k],c=i.type==='line'&&i.style==='centre';let best=null;
  for(const r of plan.rooms)for(let w=0;w<r.pts.length;w++){
    const e=edge(r,w),t=r.walls[w].thick||plan.wall,s=(p[0]-e.a[0])*e.u[0]+(p[1]-e.a[1])*e.u[1],d=(p[0]-e.a[0])*e.out[0]+(p[1]-e.a[1])*e.out[1];
    const ok=c?Math.abs(d-t/2)<.01&&s>-.8&&s<e.len+.8&&Math.abs((i.b[0]-i.a[0])*e.out[0]+(i.b[1]-i.a[1])*e.out[1])<.01:Math.abs(d)<NEAR&&s>-NEAR&&s<e.len+NEAR;
    if(ok&&(!best||Math.abs(d)<Math.abs(best.d)))best={r,w,s,d,mid:c,end:s-e.len>-NEAR?s-e.len:null};
  }
  if(best||c)return best;
  for(const o of plan.items)if(o!==i&&o.type==='wall'&&!same(o.a,p)&&!same(o.b,p)&&segDist(p,o.a,o.b)<NEAR)return{o,s:hyp(p[0]-o.a[0],p[1]-o.a[1])};
  return null;
}
// Runs a change to the rooms, then moves the wall ends that stood against them.
const boxOf=r=>[Math.min(...r.pts.map(p=>p[0])),Math.min(...r.pts.map(p=>p[1])),Math.max(...r.pts.map(p=>p[0])),Math.max(...r.pts.map(p=>p[1]))];
function carry(plan,fn){
  const held=[];for(const i of segItems(plan))for(const k of ENDS){const on=restsOn(plan,i,k);if(on)held.push({i,k,on,was:[...i[k]],dir:edge({pts:[i.a,i.b]},0).u,n:node(plan,i,k)})}
  const nodes=[];for(const i of segItems(plan))for(const k of ENDS){const n=node(plan,i,k);if(n.length>1)nodes.push(n)}
  const goods=[];for(const i of plan.items)if(i.type==='furniture'&&!i.lay){
    const r=plan.rooms.find(r=>inside(i.p,r.pts));if(!r)continue;const b=boxOf(r),q={i,r,f:[0,1].map(k=>(i.p[k]-b[k])/(b[k+2]-b[k]||1))};
    r.pts.forEach((_,w)=>{const e=edge(r,w),d=-((i.p[0]-e.a[0])*e.out[0]+(i.p[1]-e.a[1])*e.out[1]);if(d<Math.min(i.w,i.l)/2+.12||Math.abs(d-i.l/2)<.06||Math.abs(d-i.w/2)<.06)(q.on||(q.on=[])).push({w,d})});goods.push(q);
  }
  fn();
  for(const{i,r,f,on}of goods){const b=boxOf(r);i.p=[0,1].map(k=>b[k]+f[k]*(b[k+2]-b[k]));for(const{w,d}of on||[]){const e=edge(r,w),n=-((i.p[0]-e.a[0])*e.out[0]+(i.p[1]-e.a[1])*e.out[1]);i.p=[i.p[0]-e.out[0]*(d-n),i.p[1]-e.out[1]*(d-n)]}}
  const put=(h,p)=>{h.n.forEach(([o,m])=>{o[m]=[...p]});h.done=true};
  const base=h=>{if(h.on.o){const e=edge({pts:[h.on.o.a,h.on.o.b]},0);return{e,s:Math.min(h.on.s,e.len),d:0}}
    const e=edge(h.on.r,h.on.w),t=h.on.r.walls[h.on.w].thick||plan.wall;return{e,s:h.on.end!=null?e.len+h.on.end:h.on.mid?h.on.s:Math.min(h.on.s,e.len),d:h.on.mid?t/2:0}};
  held.sort((x,y)=>(x.on.o?1:0)-(y.on.o?1:0));
  for(const h of held){
    if(h.done)continue;const{e,s,d}=base(h),other=held.find(x=>x.i===h.i&&x.k!==h.k&&x.done);let p=[e.a[0]+e.u[0]*s+e.out[0]*d,e.a[1]+e.u[1]*s+e.out[1]*d];
    if(other&&!h.on.mid&&h.on.end==null){               // both ends stand on walls: keep the wall straight
      const q=other.i[other.k],far=[q[0]+h.dir[0],q[1]+h.dir[1]],den=h.dir[0]*e.u[1]-h.dir[1]*e.u[0];
      if(Math.abs(den)>.1){const m=((q[0]-e.a[0])*h.dir[1]-(q[1]-e.a[1])*h.dir[0])/-den;if(m>-NEAR&&m<e.len+NEAR)p=[e.a[0]+e.u[0]*m,e.a[1]+e.u[1]*m]}
    }
    put(h,p);
  }
}
// Moves chosen ends of an item with everything joined to them.
function moveEnds(plan,i,ends,dx,dy){
  const set=new Map();for(const k of ends)for(const[o,m]of node(plan,i,k))set.set(o.id+m,[o,m]);
  const riders=[];
  for(const[o]of set.values())if(o.type==='wall')for(const x of segItems(plan))for(const m of ENDS){
    if(set.has(x.id+m))continue;const on=restsOn(plan,x,m);if(on?.o===o)riders.push({x,m,o,s:on.s/edge({pts:[o.a,o.b]},0).len});
  }
  for(const[o,m]of set.values())o[m]=[o[m][0]+dx,o[m][1]+dy];
  for(const{x,m,o,s}of riders){const p=[o.a[0]+(o.b[0]-o.a[0])*s,o.a[1]+(o.b[1]-o.a[1])*s];for(const[y,n]of node(plan,x,m))y[n]=[...p]}
}
function explode(plan,p,reach){                         // detaches the joint nearest to a point
  let best=null,bd=reach;
  for(const i of plan.items)if(i.type==='wall'||i.type==='line')for(const k of ENDS){
    const d=hyp(i[k][0]-p[0],i[k][1]-p[1]);if(d<bd&&(node(plan,i,k).length>1||restsOn(plan,i,k))){bd=d;best=node(plan,i,k)}
  }
  if(best){best.forEach(([o,m])=>{o['f'+m]=true});return{ends:best}}
  for(const j of plan.joins){
    const a=plan.rooms.find(r=>r.id===j.a),b=plan.rooms.find(r=>r.id===j.b),e=edge(a,j.ai),t=joinThick(j,plan.rooms,plan.wall)/2,q=c=>[c[0]+e.out[0]*t,c[1]+e.out[1]*t];
    if(segDist(p,q(e.a),q(e.b))<Math.max(reach,t)){separate(plan,a.id,b.id);return{rooms:[a,b]}}
  }
  return null;
}
function rejoin(plan,i,k){                              // after a drag: ends that touch are joined again
  delete i['f'+k];for(const o of plan.items)if(o!==i&&(o.type==='wall'||o.type==='line'))for(const m of ENDS)if(same(o[m],i[k]))delete o['f'+m];
}

// ---- A wall split by its doors and windows ----
// Openings along one wall, seen from this side, including those that belong to the room behind it.
function along(plan,h,w){
  const e=hostEdge(h,{wall:w}),out=h.openings.filter(o=>!h.pts||o.wall===w).map(o=>({o,h,pos:o.pos}));
  const p=h.pts&&partner(plan,h,w);
  if(p)for(const o of p.room.openings)if(o.wall===p.i){
    const f=edge(p.room,p.i),s=o.pos+o.width,q=[f.a[0]+f.u[0]*s,f.a[1]+f.u[1]*s],pos=(q[0]-e.a[0])*e.u[0]+(q[1]-e.a[1])*e.u[1];
    if(pos>-.05&&pos+o.width<e.len+.05)out.push({o,h:p.room,pos,back:true,shift:pos+s});
  }
  return out.sort((a,b)=>a.pos-b.pos);
}
const wallData=(h,w)=>h.pts?h.walls[w]:h;
const putAt=(x,pos)=>{x.o.pos=x.back?x.shift-pos-x.o.width:pos;x.pos=pos;fitOpening(x.h,x.o)};
function parts(plan,h,w){
  const L=hostEdge(h,{wall:w}).len,ops=along(plan,h,w),d=wallData(h,w).parts,m=d&&d.length===ops.length+1?d:Array(ops.length+1).fill(null),out=[];let s=0;
  ops.forEach((x,k)=>{out.push({v:Math.max(0,x.pos-s),from:s,m:m[k]});s=x.pos+x.o.width});out.push({v:Math.max(0,L-s),from:s,m:m[ops.length]});
  return{parts:out,ops,L};
}
function layoutParts(plan,h,w){                         // measured pieces hold their size, the rest gives way
  const d=wallData(h,w).parts;if(!d)return;const{ops,L}=parts(plan,h,w);
  if(d.length!==ops.length+1){delete wallData(h,w).parts;return}
  let s=0,k=0;for(;k<ops.length&&d[k]!=null;k++){putAt(ops[k],s+d[k]);s=ops[k].pos+ops[k].o.width}
  let e=L;for(let q=ops.length-1;q>=k&&d[q+1]!=null;q--){putAt(ops[q],e-d[q+1]-ops[q].o.width);e=ops[q].pos}
}
function setPart(plan,h,w,k,v){
  const d=wallData(h,w),{parts:ps,ops}=parts(plan,h,w);d.parts=ps.map(p=>p.m);d.parts[k]=v;
  const known=d.parts.every(x=>x!=null),sum=known?d.parts.reduce((a,b)=>a+b,0)+ops.reduce((a,x)=>a+x.o.width,0):0;
  if(known&&h.pts&&!d.len){d.len=sum;d.sum=true}
  else if(known&&h.pts&&d.sum)d.len=sum;
  else if(known&&!h.pts){const u=edge({pts:[h.a,h.b]},0).u;moveEnds(plan,h,['b'],h.a[0]+u[0]*sum-h.b[0],h.a[1]+u[1]*sum-h.b[1])}
}
const forgetParts=(plan,h,w)=>{delete wallData(h,w).parts;const p=h.pts&&partner(plan,h,w);if(p)delete p.room.walls[p.i].parts};

// ---- One centre line through walls that run on in the same direction ----
function centreRun(plan,h,w){
  const mids=[];for(const x of hosts(plan))for(let i=0;i<(x.pts?x.pts.length:1);i++){const e=hostEdge(x,{wall:i}),t=hostThick(x,plan,{wall:i})/2,q=p=>[p[0]+e.out[0]*t,p[1]+e.out[1]*t];mids.push({a:q(e.a),b:q(e.b),own:x===h&&i===w})}
  const m=mids.find(x=>x.own),e=edge({pts:[m.a,m.b]},0),pr=p=>[(p[0]-m.a[0])*e.u[0]+(p[1]-m.a[1])*e.u[1],(p[0]-m.a[0])*e.out[0]+(p[1]-m.a[1])*e.out[1]];
  let lo=0,hi=e.len;const rest=mids.filter(x=>!x.own).map(x=>[pr(x.a),pr(x.b)]).filter(([a,b])=>Math.abs(a[1])<.08&&Math.abs(b[1])<.08).map(([a,b])=>[Math.min(a[0],b[0]),Math.max(a[0],b[0])]);
  for(let grew=true;grew;){grew=false;for(const[a,b]of rest)if(a<hi+.5&&b>lo-.5&&(a<lo-1e-6||b>hi+1e-6)){lo=Math.min(lo,a);hi=Math.max(hi,b);grew=true}}
  const q=s=>[m.a[0]+e.u[0]*s,m.a[1]+e.u[1]*s];return[q(lo-.6),q(hi+.6)];
}

// ---- What does not fit ----
const cornerAngle=(room,v)=>{const n=room.pts.length,p=edge(room,mod(v-1,n)).u,q=edge(room,v).u;return 180-Math.atan2(p[0]*q[1]-p[1]*q[0],p[0]*q[0]+p[1]*q[1])*180/Math.PI};
function outside(plan){                                 // overall sizes to check with the laser, one pair per group of rooms
  return groups(plan).filter(g=>g.length>1).flatMap((g,n,all)=>{
    const pts=g.flatMap(r=>outer(r,plan.wall)),id=g.map(r=>r.id).sort()[0];
    return[0,1].map(k=>{const v=pts.map(p=>p[k]);return{key:id+(k?'v':'h'),axis:k,rooms:g,name:(all.length>1?g[0].name+' group, ':'')+(k?'top to bottom':'left to right'),want:Math.max(...v)-Math.min(...v),len:plan.checks[id+(k?'v':'h')]||null}});
  });
}
function issues(plan,f=m=>fmt(m,plan.unit)){
  const out=[],mm=v=>Math.round(v*1000)+' mm',add=(kind,text,walls,val,...ids)=>{const key=[kind,...ids,Math.round(val*1000)].join('.');if(!plan.okay.includes(key))out.push({key,kind,text,walls})};
  for(const r of plan.rooms){
    const off=r.walls.map((w,i)=>w.len?Math.abs(edge(r,i).len-w.len):0),d=r.diags.reduce((m,d)=>d.len?Math.max(m,Math.abs(hyp(r.pts[d.a][0]-r.pts[d.b][0],r.pts[d.a][1]-r.pts[d.b][1])-d.len)):m,0),m=Math.max(d,...off);
    if(m>.004){const bad=off.map((v,i)=>v>m*.4?i:-1).filter(i=>i>=0);add('room',`${r.name}: the measured walls do not close. They are out by about ${mm(d>=m?d:off.reduce((a,b)=>a+b,0))}.`,(bad.length?bad:r.walls.map((_,i)=>i)).map(i=>({room:r.id,i})),m,r.id)}
  }
  for(const j of plan.joins){
    const a=plan.rooms.find(r=>r.id===j.a),b=plan.rooms.find(r=>r.id===j.b);if(!a||!b)continue;const la=a.walls[j.ai].len,lb=b.walls[j.bi].len,ws=[{room:a.id,i:j.ai},{room:b.id,i:j.bi}];
    if(la&&lb&&j.f[0]&&j.f[1]&&Math.abs(la-lb)>.01){add('join',`${a.name} says this shared wall is ${f(la)}, but ${b.name} says ${f(lb)}. That is ${mm(Math.abs(la-lb))} apart.`,ws,Math.abs(la-lb),a.id,b.id,j.ai,j.bi);continue}
    const q=facing(edge(a,j.ai),edge(b,j.bi)),t=joinThick(j,plan.rooms,plan.wall),m=q?Math.max(Math.abs(q.gap-t),j.f[0]?Math.abs(q.start):0,j.f[1]?Math.abs(q.end):0):0;
    if(m>.01)add('fit',`${a.name} and ${b.name} do not fit together here by about ${mm(m)}. One of the rooms around them has a wrong length, or the wall is not ${f(t)} thick.`,ws,m,a.id,b.id,j.ai,j.bi);
  }
  for(const h of hosts(plan))for(let w=0;w<(h.pts?h.pts.length:1);w++){
    const d=wallData(h,w);if(!d.parts||d.parts.some(x=>x==null))continue;const{ops,L}=parts(plan,h,w),sum=d.parts.reduce((a,b)=>a+b,0)+ops.reduce((a,x)=>a+x.o.width,0),len=h.pts?d.len||L:L;
    if(Math.abs(sum-len)>.008)add('parts',`${h.pts?h.name+', wall '+(w+1):'Inside wall'}: the pieces beside the openings add up to ${f(sum)}, but the wall is ${f(len)}.`,[h.pts?{room:h.id,i:w}:{item:h.id}],Math.abs(sum-len),h.id,w);
  }
  plan.rooms.forEach((a,x)=>plan.rooms.slice(x+1).forEach(b=>{
    const over=(p,q)=>{const c=labelPoint(p.pts);return p.pts.some(v=>{const l=hyp(c[0]-v[0],c[1]-v[1])||1;return inside([v[0]+(c[0]-v[0])*.05/l,v[1]+(c[1]-v[1])*.05/l],q.pts)})};
    if(over(a,b)||over(b,a))add('over',`${a.name} and ${b.name} overlap. Drag one of them clear, or check their lengths.`,[],0,a.id,b.id);
  }));
  for(const c of outside(plan))if(c.len&&Math.abs(c.len-c.want)>.015){
    const ax=c.axis?'v':'h',ws=c.rooms.flatMap(r=>r.walls.map((w,i)=>({room:r.id,i,ok:w.len,ax:w.axis}))).filter(w=>w.ax===ax&&!w.ok).map(({room,i})=>({room,i}));
    add('out',`Outside, ${c.name}: you measured ${f(c.len)}, but the rooms and walls add up to ${f(c.want)}. ${ws.length?'The walls marked in red were never measured.':'Check the thickness of the walls between the rooms first.'}`,ws,Math.abs(c.len-c.want),c.key);
  }
  return out;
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
  const L=hostEdge(room,o).len;
  o.width=Math.min(Math.max(o.width,.05),L);o.pos=Math.max(0,Math.min(o.pos,L-o.width));
}

function outer(room,t){
  const n=room.pts.length;
  return room.pts.map((p,i)=>{
    const e=edge(room,mod(i-1,n)).out,f=edge(room,i).out,t1=room.walls[mod(i-1,n)].thick||t,t2=room.walls[i].thick||t,det=e[0]*f[1]-e[1]*f[0];
    if(Math.abs(det)<.12||1+e[0]*f[0]+e[1]*f[1]<.15)return[p[0]+f[0]*t2,p[1]+f[1]*t2];
    return[p[0]+(t1*f[1]-t2*e[1])/det,p[1]+(t2*e[0]-t1*f[0])/det];
  });
}
function labelPoint(pts,walls=[]){                            // the roomiest spot, so names stay inside L shapes
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const mid=[(x0+x1)/2,(y0+y1)/2];let best=null,score=-1;
  for(let i=1;i<20;i++)for(let j=1;j<20;j++){
    const p=[x0+(x1-x0)*i/20,y0+(y1-y0)*j/20];if(!inside(p,pts))continue;
    let d=Infinity;for(let k=0;k<pts.length;k++)d=Math.min(d,segDist(p,pts[k],pts[(k+1)%pts.length]));for(const[a,b]of walls)d=Math.min(d,segDist(p,a,b));
    d-=.05*hyp(p[0]-mid[0],p[1]-mid[1]);
    if(d>score){score=d;best=p}
  }
  return best||mid;
}
function bounds(plan){
  const b=[Infinity,Infinity,-Infinity,-Infinity];
  const add=p=>{b[0]=Math.min(b[0],p[0]);b[1]=Math.min(b[1],p[1]);b[2]=Math.max(b[2],p[0]);b[3]=Math.max(b[3],p[1])};
  for(const r of plan.rooms)outer(r,plan.wall).forEach(add);
  for(const i of plan.items){if(i.type==='wall')wallBox(i,plan).forEach(add);else if(isSeg(i)){if(i.type!=='section'||!plan.rooms.length){add(i.a);add(i.b)}}else if(isBox(i))boxPts(i).forEach(add);else if(i.p)add(i.p)}
  return b[0]===Infinity?null:b;
}
// Offset that puts a room one wall thickness from its neighbour, or lines up their faces.
function snapRoom(room,plan,tol){
  const skip=new Set(group(plan,room.id).map(r=>r.id));
  const best=[null,null],keep=(ax,d,s)=>{if(Math.abs(d)<=tol&&(!best[ax]||s+Math.abs(d)<best[ax][1]))best[ax]=[d,s+Math.abs(d)]};
  for(const o of plan.rooms){
    if(o.id===room.id||skip.has(o.id))continue;
    for(let i=0;i<room.pts.length;i++)for(let j=0;j<o.pts.length;j++){
      const e=edge(room,i),f=edge(o,j);
      for(const ax of[0,1]){
        if(Math.abs(e.u[ax])>.01||Math.abs(f.u[ax])>.01)continue;
        const q=1-ax,overlap=Math.min(Math.max(e.a[q],e.b[q]),Math.max(f.a[q],f.b[q]))-Math.max(Math.min(e.a[q],e.b[q]),Math.min(f.a[q],f.b[q]));
        if(e.out[ax]*f.out[ax]<0){if(overlap>-tol)keep(ax,f.a[ax]+f.out[ax]*(room.walls[i].thick||o.walls[j].thick||plan.wall)-e.a[ax],0)}
        else if(overlap>-1)keep(ax,f.a[ax]-e.a[ax],tol*.5);
      }
    }
  }
  return[best[0]?best[0][0]:0,best[1]?best[1][0]:0];
}
function move(room,dx,dy){room.pts=room.pts.map(p=>[p[0]+dx,p[1]+dy])}

// ---- Free objects: walls, lines, columns and so on ----
// A free wall is stored by its centre line; its edge is shifted so doors work as they do in rooms.
function hostEdge(h,o){
  if(h.pts)return edge(h,o.wall);
  const e=edge({pts:[h.a,h.b]},0),d=-h.thick/2,s=p=>[p[0]+e.out[0]*d,p[1]+e.out[1]*d];
  return{...e,a:s(h.a),b:s(h.b)};
}
const hostThick=(h,plan,o)=>h.pts?h.walls[o.wall].thick||plan.wall:h.thick;
const hosts=plan=>[...plan.rooms,...plan.items.filter(i=>i.type==='wall')];
// The outline of a free wall. Ends that meet another wall are mitred, so corners are solid.
function wallBox(w,plan){
  const e=edge({pts:[w.a,w.b]},0),t=w.thick/2,caps={};
  const end=k=>{
    const p=w[k],s=k==='a'?-1:1,side=d=>[p[0]+e.out[0]*d,p[1]+e.out[1]*d],plain=[side(-t),side(t)];if(!plan)return plain;
    const near=node(plan,w,k).filter(([o])=>o!==w&&o.type==='wall'),push=d=>{caps[k]=true;return plain.map(q=>[q[0]+e.u[0]*s*d,q[1]+e.u[1]*s*d])};
    if(near.length===1){
      const[o,m]=near[0],f=edge({pts:[o.a,o.b]},0),d=m==='a'?1:-1,v=[f.u[0]*d,f.u[1]*d],me=[-e.u[0]*s,-e.u[1]*s],cr=me[0]*v[1]-me[1]*v[0],dot=me[0]*v[0]+me[1]*v[1];
      if(Math.abs(cr)<.05)return push(0);if(dot>.94)return push(0);
      // offset lines on matching sides of the corner meet at the mitre
      const n=[-me[1],me[0]],nv=[-v[1],v[0]],T=o.thick/2,meet=q=>{const b=[p[0]+n[0]*t*q,p[1]+n[1]*t*q],c=[p[0]-nv[0]*T*q,p[1]-nv[1]*T*q],x=((c[0]-b[0])*v[1]-(c[1]-b[1])*v[0])/cr;return[b[0]+me[0]*x,b[1]+me[1]*x]};
      const A=meet(1),B=meet(-1),first=n[0]*e.out[0]+n[1]*e.out[1]<0;caps[k]=true;return first?[A,B]:[B,A];
    }
    if(near.length>1)return push(Math.max(...near.map(([o])=>o.thick))/2);
    if(restsOn(plan,w,k)){return push(restsOn(plan,w,k).o?0:.02)}
    return plain;
  };
  const a=end('a'),b=end('b'),out=[a[0],b[0],b[1],a[1]];out.caps=caps;return out;
}
const isSeg=i=>!!(i.a&&i.b),isBox=i=>!!(i.w&&i.l);
function place(i){const a=(i.rot||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return(x,y)=>[i.p[0]+x*c-y*s,i.p[1]+x*s+y*c]}
function boxPts(i){const f=place(i),w=i.w/2,l=i.l/2;return[f(-w,-l),f(w,-l),f(w,l),f(-w,l)]}
function moveItem(i,dx,dy){
  for(const k of['a','b','p'])if(i[k])i[k]=[i[k][0]+dx,i[k][1]+dy];
  if(i.type==='grid'){i.at+=i.axis==='v'?dx:dy;delete i.auto}
}
function crossAt(a,b,c,d){                              // position along a-b where line c-d crosses it
  const x=b[0]-a[0],y=b[1]-a[1],X=d[0]-c[0],Y=d[1]-c[1],den=x*Y-y*X;if(Math.abs(den)<1e-9)return null;
  const s=((c[0]-a[0])*Y-(c[1]-a[1])*X)/den,t=((c[0]-a[0])*y-(c[1]-a[1])*x)/den;
  return t>-1e-6&&t<1+1e-6?s:null;
}
function segments(plan,skip){
  const out=[];
  for(const r of plan.rooms)r.pts.forEach((p,i)=>out.push([p,r.pts[(i+1)%r.pts.length]]));
  for(const i of plan.items)if(i.id!==skip&&isSeg(i)&&i.type!=='dim'&&i.type!=='section')out.push([i.a,i.b]);
  return out;
}
// Removes the piece of a line that was tapped, back to whatever crosses it on each side.
function trim(plan,it,p){
  const L=hyp(it.b[0]-it.a[0],it.b[1]-it.a[1])||1e-9,at=((p[0]-it.a[0])*(it.b[0]-it.a[0])+(p[1]-it.a[1])*(it.b[1]-it.a[1]))/L/L;
  const cuts=segments(plan,it.id).map(([c,d])=>crossAt(it.a,it.b,c,d)).filter(s=>s!==null&&s>.001&&s<.999);
  if(!cuts.length)return null;
  const lo=Math.max(0,...cuts.filter(s=>s<=at)),hi=Math.min(1,...cuts.filter(s=>s>at)),q=s=>[it.a[0]+(it.b[0]-it.a[0])*s,it.a[1]+(it.b[1]-it.a[1])*s],keep=[];
  const{fa,fb,parts:_,...base}=it;it=base;if(lo>.001)keep.push({...it,id:uid(),a:q(0),b:q(lo)});
  if(hi<.999)keep.push({...it,id:uid(),a:q(hi),b:q(1)});
  return keep;
}
function offset(it,p,d){
  const e=edge({pts:[it.a,it.b]},0),s=((p[0]-it.a[0])*e.out[0]+(p[1]-it.a[1])*e.out[1])<0?-1:1,f=q=>[q[0]+e.out[0]*d*s,q[1]+e.out[1]*d*s];
  const{fa,fb,parts:_,...base}=it;return{...base,id:uid(),a:f(it.a),b:f(it.b),...(it.openings?{openings:[]}:{})};
}
// Grid lines through the middle of every straight wall.
function gridFromWalls(plan){
  const at={v:[],h:[]},add=(ax,v)=>{if(!at[ax].some(x=>Math.abs(x-v)<.3))at[ax].push(v)};
  for(const r of plan.rooms)r.pts.forEach((_,i)=>{const e=edge(r,i),t=(r.walls[i].thick||plan.wall)/2;
    if(e.len<1)return;
    if(Math.abs(e.u[0])<.01)add('v',e.a[0]+e.out[0]*t);else if(Math.abs(e.u[1])<.01)add('h',e.a[1]+e.out[1]*t)});
  return['v','h'].flatMap(ax=>at[ax].map(v=>({id:uid(),type:'grid',axis:ax,at:v,auto:true})));
}

function openingShape(room,o,t){
  const e=hostEdge(room,o),at=(s,d)=>[e.a[0]+e.u[0]*s+e.out[0]*d,e.a[1]+e.u[1]*s+e.out[1]*d];
  const s0=o.pos,s1=o.pos+o.width,r={rect:[at(s0,0),at(s1,0),at(s1,t),at(s0,t)],mid:[at(s0,t/2),at(s1,t/2)]};
  r.lines=[];
  r.lines=PM.lib.openLines(o,t).map(l=>l.map(([x,d])=>at(s0+x,d)));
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
  const solids=plan.items.filter(i=>i.type==='wall'||i.type==='column').map(i=>i.type==='wall'?wallBox(i,plan):boxPts(i));
  const onEdge=(m,o)=>o.some((c,z)=>segDist(m,c,o[(z+1)%o.length])<.001);
  const split=(list,polys,hide)=>list.flatMap(([p,q])=>{
    const cuts=[0,1];for(const o of polys)o.forEach((c,k)=>{const s=crossAt(p,q,c,o[(k+1)%o.length]);if(s!==null&&s>0&&s<1)cuts.push(s)});
    cuts.sort((a,b)=>a-b);const out=[];
    for(let k=0;k<cuts.length-1;k++)if(cuts[k+1]-cuts[k]>1e-6&&!hide(lerp(p,q,(cuts[k]+cuts[k+1])/2)))out.push([lerp(p,q,cuts[k]),lerp(p,q,cuts[k+1])]);
    return out;
  });
  const inner=plan.rooms.map(r=>r.pts),mass=m=>outs.some((o,i)=>inside(m,o)&&!onEdge(m,o)&&!inside(m,inner[i])&&!onEdge(m,inner[i]));
  let res=solids.length?split(segs,solids,m=>solids.some(o=>inside(m,o)&&!onEdge(m,o))):segs;
  solids.forEach((o,i)=>{res=res.concat(split(o.map((p,k)=>[p,o[(k+1)%4]]).filter((_,k)=>!(o.caps&&((k===1&&o.caps.b)||(k===3&&o.caps.a)))),[...outs,...inner,...solids.filter((_,j)=>j!==i)],m=>mass(m)||solids.some((x,j)=>j!==i&&inside(m,x)&&!onEdge(m,x))))});
  for(const r of hosts(plan))for(const o of r.openings){
    const e=hostEdge(r,o),t=hostThick(r,plan,o),next=[];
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
  if(unit==='cm')return(Math.round(m*1000)/10)+' cm';
  if(unit==='ft'){const e=Math.round(m/.0254*8),ft=Math.floor(e/96),r=e-ft*96;return ft+'′ '+Math.floor(r/8)+FR[r%8]+'″'}
  return m.toFixed(3)+' m';
}
function fmtArea(a,unit){return unit==='ft'?(a*10.7639104).toFixed(1)+' ft²':a.toFixed(2)+' m²'}
function parse(text,unit){
  let s=String(text).trim().toLowerCase().replace(',','.').replace(/[′’]/g,"'").replace(/[″”]|''/g,'"');
  FR.forEach((f,i)=>{if(f)s=s.replace(f,' '+i+'/8')});
  let m=s.match(/^(\d*\.?\d+)\s*(mm|cm|m)$/);
  if(m)return m[1]*{mm:.001,cm:.01,m:1}[m[2]];
  if(unit!=='ft'){m=s.match(/^\d*\.?\d+$/);if(m)return s*({mm:.001,cm:.01}[unit]||1)}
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
  if(!d||!Array.isArray(d.rooms))throw Error('This is not a Space Trace file');
  const seen=new Set(),keepId=v=>{let i=typeof v==='string'&&/^[a-z0-9]{1,16}$/.test(v)&&!seen.has(v)?v:uid();seen.add(i);return i},plan={id:str(d.id,uid()),name:str(d.name,'Untitled plan'),unit:['m','cm','mm','ft'].includes(d.unit)?d.unit:'m',wall:num(d.wall,.15,.01,2),updated:num(d.updated,Date.now(),0,1e15),rooms:[],items:[],show:{},joins:[],checks:{},okay:[]},list=v=>Array.isArray(v)&&v.length<200&&v.some(x=>x!=null)?v.map(x=>num(x)):null;
  const opening=(o,wall)=>({id:uid(),type:o.type==='window'?'window':'door',...(wall===undefined?{}:{wall}),style:Object.hasOwn(o.type==='window'?PM.lib.WINDOWS:PM.lib.DOORS,o.style)?o.style:'single',pos:num(o.pos,0),width:num(o.width,.9,.05),height:num(o.height,2.1),sill:num(o.sill,0),right:!!o.right,outward:!!o.outward});
  d.rooms.forEach((r,k)=>{
    const pts=(r.pts||[]).map(p=>[num(p&&p[0],NaN,-1e5,1e5),num(p&&p[1],NaN,-1e5,1e5)]),n=pts.length;
    if(n<3||n>200||pts.some(p=>p.some(Number.isNaN)))return;
    const idx=v=>Number.isInteger(v)&&v>=0&&v<n;
    plan.rooms.push({id:keepId(r.id),name:str(r.name,'Room '+(k+1)),height:num(r.height)||null,pts,
      walls:pts.map((_,i)=>{const w=(r.walls||[])[i]||{};const o={len:num(w.len)||null,axis:['h','v'].includes(w.axis)?w.axis:null};if(num(w.thick,null,.01,2))o.thick=w.thick;if(list(w.parts))o.parts=list(w.parts);if(w.sum)o.sum=true;return o}),
      ...(r.layout&&typeof r.layout.type==='string'&&(!PM.layout||Object.hasOwn(PM.layout.TYPES,r.layout.type))?{layout:{type:r.layout.type,v:Math.round(num(r.layout.v,0,0,99))}}:{}),angles:(Array.isArray(r.angles)?r.angles:[]).filter(g=>g&&idx(g.v)&&num(g.deg,null,5,355)).map(g=>({v:g.v,deg:g.deg})),
      diags:(r.diags||[]).filter(x=>x&&idx(x.a)&&idx(x.b)&&x.a!==x.b).map(x=>({a:x.a,b:x.b,len:num(x.len)||null})),
      openings:(r.openings||[]).filter(o=>o&&idx(o.wall)).map(o=>opening(o,o.wall))});
  });
  const pt=p=>Array.isArray(p)&&p.length>1&&num(p[0],null,-1e5,1e5)!==null&&num(p[1],null,-1e5,1e5)!==null?[p[0],p[1]]:null;
  for(const i of Array.isArray(d.items)?d.items.slice(0,5000):[]){
    if(!i)continue;const o={id:keepId(i.id),type:i.type},a=pt(i.a),b=pt(i.b),p=pt(i.p);
    if(['wall','line','dim','section'].includes(i.type)){
      if(!a||!b||hyp(a[0]-b[0],a[1]-b[1])<.001)continue;o.a=a;o.b=b;if(i.fa)o.fa=true;if(i.fb)o.fb=true;
      if(i.type==='wall'){o.thick=num(i.thick,.1,.01,2);if(list(i.parts))o.parts=list(i.parts);o.openings=(Array.isArray(i.openings)?i.openings:[]).filter(Boolean).map(x=>opening(x))}
      if(i.type==='line')o.style=['thin','thick','dashed','centre'].includes(i.style)?i.style:'thin';
      if(i.type==='section'){o.label=str(i.label,'A').slice(0,3);o.flip=!!i.flip}
    }else if(['column','stairs','furniture'].includes(i.type)){
      if(!p)continue;o.p=p;o.w=num(i.w,1,.05,50);o.l=num(i.l,1,.05,50);o.rot=num(i.rot,0,-360,360);
      if(i.type==='stairs')o.steps=Math.round(num(i.steps,12,1,60));
      if(num(i.tall,null,.2,5))o.tall=i.tall;if(typeof i.who==='string'&&Object.hasOwn(PM.lib.FOLK,i.who))o.who=i.who;if(typeof i.lay==='string'&&/^[a-z0-9]{1,16}$/.test(i.lay))o.lay=i.lay;
      if(i.type==='furniture')o.piece=Object.hasOwn(PIECES,i.piece)?i.piece:'Table';
    }else if(i.type==='text'){if(!p)continue;o.p=p;o.s=str(i.s,'Note');o.level=!!i.level}
    else if(i.type==='grid'){const at=num(i.at,null,-1e5,1e5);if(at===null)continue;o.at=at;o.axis=i.axis==='h'?'h':'v';if(i.auto)o.auto=true}
    else continue;
    plan.items.push(o);
  }
  plan.view3={roof:['open','flat','slope','gable'].includes(d.view3?.roof)?d.view3.roof:'open'};for(const k of['cut','trees','people'])plan.view3[k]=typeof d.view3?.[k]==='boolean'?d.view3[k]:VIEW3[k];
  for(const k in SHOW)plan.show[k]=typeof d.show?.[k]==='boolean'?d.show[k]:SHOW[k];
  const R=new Map(plan.rooms.map(r=>[r.id,r]));
  if(Array.isArray(d.joins)){for(const j of d.joins)if(j&&R.get(j.a)?.walls[j.ai]&&R.get(j.b)?.walls[j.bi]&&j.a!==j.b)plan.joins.push({a:j.a,ai:j.ai,b:j.b,bi:j.bi,f:[!!j.f?.[0],!!j.f?.[1]],k:j.k?1:0})}
  else for(const r of plan.rooms)joinRoom(plan,r);
  for(const k in d.checks||{})if(/^[a-z0-9]{1,17}$/.test(k)&&num(d.checks[k]))plan.checks[k]=d.checks[k];
  if(Array.isArray(d.okay))plan.okay=d.okay.filter(x=>typeof x==='string'&&x.length<90).slice(0,200);
  return plan;
}
const SHOW={shade:true,centre:true,dims:true,furniture:true,contours:true};
const PIECES=PM.lib.PIECES,VIEW3={roof:'open',cut:false,trees:true,people:true};
const newPlan=name=>({id:uid(),name,unit:'cm',wall:.15,updated:Date.now(),rooms:[],items:[],show:{...SHOW},view3:{...VIEW3},joins:[],checks:{},okay:[]});

PM.geo={facing,solveRooms,settle,group,groups,partner,joinRoom,separate,node,restsOn,carry,moveEnds,explode,rejoin,same,along,parts,setPart,forgetParts,centreRun,cornerAngle,outside,issues,hostEdge,hostThick,hosts,wallBox,isSeg,isBox,place,boxPts,moveItem,segments,trim,offset,gridFromWalls,PIECES,uid,area,edge,perimeter,inside,segDist,crosses,makeRoom,solve,mismatch,wallLength,nextUnmeasured,fitOpening,outer,labelPoint,bounds,snapRoom,move,openingShape,faces,fmt,fmtArea,parse,clean,newPlan};
})(globalThis.PM=globalThis.PM||{});
