// One description of the finished drawing (scene), used by the screen, PNG, PDF and DXF.
// u is the size of one paper unit in metres, so text and symbols keep their size at any zoom.
(function(PM){
'use strict';
const G=PM.geo,FLOOR='#d9d9d8',PAPER='#f3f3f2';
const letters=i=>{let s='';for(i++;i>0;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s};

const oval=(f,x,y,rx,ry)=>Array.from({length:25},(_,i)=>f(x+rx*Math.cos(i/12*Math.PI),y+ry*Math.sin(i/12*Math.PI)));
const box=(f,x,y,w,l)=>[f(x,y),f(x+w,y),f(x+w,y+l),f(x,y+l),f(x,y)];
function furniture(i){                                  // local coordinates, back of the piece at the top
  const f=G.place(i),W=i.w,L=i.l,x=-W/2,y=-L/2,o=[box(f,x,y,W,L)],add=(...a)=>o.push(...a);
  if(i.piece==='Bed'){const m=W*.06,p=(W-3*m)/2;add(box(f,x+m,y+m,p,L*.2),box(f,x+2*m+p,y+m,p,L*.2),[f(x,y+L*.32),f(-x,y+L*.32)])}
  if(i.piece==='Sofa'){const n=Math.max(2,Math.round(W/.7)),b=L*.25;add([f(x,y+b),f(-x,y+b)]);for(let k=1;k<n;k++)add([f(x+W*k/n,y+b),f(x+W*k/n,-y)])}
  if(i.piece==='Armchair')add([f(x+W*.18,-y),f(x+W*.18,y+L*.22),f(-x-W*.18,y+L*.22),f(-x-W*.18,-y)]);
  if(i.piece==='Table'){const s=.4,n=Math.max(1,Math.round(W/.75));for(let k=0;k<n;k++){const c=x+W*(k+.5)/n-s/2;add(box(f,c,y-s-.05,s,s),box(f,c,-y+.05,s,s))}if(L>=.8)add(box(f,x-s-.05,-s/2,s,s),box(f,-x+.05,-s/2,s,s))}
  if(i.piece==='Wardrobe'){add([f(x,0),f(-x,0)]);const n=Math.floor(W/.12);for(let k=1;k<n;k++)add([f(x+W*k/n,y+L*.2),f(x+W*k/n,-y-L*.2)])}
  if(i.piece==='Counter'){add(box(f,x+W*.08,y+L*.2,Math.min(.55,W*.3),L*.6),oval(f,-x-W*.12,-L*.2,L*.13,L*.13),oval(f,-x-W*.12,L*.2,L*.13,L*.13))}
  if(i.piece==='WC'){o.length=0;add(box(f,x,y,W,L*.28),oval(f,0,y+L*.64,W*.46,L*.35))}
  if(i.piece==='Basin')add(oval(f,0,L*.05,W*.36,L*.32));
  if(i.piece==='Shower')add([f(x,y),f(-x,-y)],[f(-x,y),f(x,-y)],oval(f,0,0,.05,.05));
  return o;
}
function gridLines(plan){
  const g={v:[],h:[]};for(const i of plan.items)if(i.type==='grid')g[i.axis].push(i);
  g.v.sort((a,b)=>a.at-b.at);g.h.sort((a,b)=>a.at-b.at);
  g.v.forEach((i,k)=>{i._n=letters(k)});g.h.forEach((i,k)=>{i._n=String(k+1)});
  return g;
}
const gridNames=plan=>{const g=gridLines(plan),m=new Map([...g.v,...g.h].map(i=>[i.id,i._n]));for(const i of plan.items)delete i._n;return m};
function gridFrame(plan){                               // the box that grid lines run past
  const b=G.bounds(plan),g=plan.items.filter(i=>i.type==='grid'),v=g.filter(i=>i.axis==='v').map(i=>i.at),h=g.filter(i=>i.axis==='h').map(i=>i.at);
  const c=b||[Math.min(...v,0),Math.min(...h,0),Math.max(...v,5),Math.max(...h,5)];
  return[Math.min(c[0],...v),Math.min(c[1],...h),Math.max(c[2],...v),Math.max(c[3],...h)];
}
function scene(plan,u,{all=false,names=true,legend=false}={}){
  const out=[],show=plan.show;if(!all)u*=Math.max(.74,Math.min(1,1/u/34));   // smaller symbols when zoomed out
  const line=(pts,layer,o={})=>out.push({k:'line',pts,layer,w:1,...o}),circle=(p,r,layer,o={})=>out.push({k:'circle',p,r,layer,w:1,...o});
  const text=(p,s,h,layer,o={})=>out.push({k:'text',p,s:String(s),h:h*u,a:0,align:'middle',layer,...o});
  const up=a=>{while(a>Math.PI/2-.01)a-=Math.PI;while(a<-Math.PI/2-.01)a+=Math.PI;return a};
  const fmt=m=>plan.unit==='m'?m.toFixed(2):G.fmt(m,plan.unit).replace(' mm','');
  const slash=(p,layer)=>line([[p[0]-4*u,p[1]+4*u],[p[0]+4*u,p[1]-4*u]],layer);
  if(show.furniture)for(const i of plan.items)if(i.type==='furniture')furniture(i).forEach((pts,k)=>line(pts,'FURNITURE',{w:.8,fill:k<9&&pts.length>4?'#ffffff':null,alpha:.7,color:'#4a4a4a',id:i.id}));
  for(const i of plan.items)if(i.type==='stairs'){
    const f=G.place(i),W=i.w,L=i.l;line(box(f,-W/2,-L/2,W,L),'STAIRS',{fill:'#ffffff'});
    for(let k=1;k<i.steps;k++){const y=L/2-L*k/i.steps;line([f(-W/2,y),f(W/2,y)],'STAIRS',{w:.8})}
    const h=Math.min(.18,W*.2);line([f(0,L/2-.08),f(0,-L/2+.08)],'STAIRS');line([f(-h,-L/2+.08+h*1.4),f(0,-L/2+.08),f(h,-L/2+.08+h*1.4)],'STAIRS');
  }
  for(const h of G.hosts(plan))for(const o of h.openings)for(const pts of G.openingShape(h,o,G.hostThick(h,plan,o)).lines)line(pts,'OPENINGS');
  for(const i of plan.items)if(i.type==='line'){
    if(i.style==='centre'){if(show.centre)line([i.a,i.b],'CENTRE',{dash:'centre',color:'#555'})}
    else line([i.a,i.b],'LINES',{w:i.style==='thick'?2.6:1,dash:i.style==='dashed'?'dash':null});
  }
  const grid=gridLines(plan),gf=grid.v.length||grid.h.length?gridFrame(plan):null;
  if(gf){
    const T=gf[1]-74*u,Lx=gf[0]-74*u,r=12*u;
    for(const i of grid.v){
      if(show.centre)line([[i.at,T+r],[i.at,gf[3]+30*u]],'CENTRE',{dash:'centre',color:'#555',w:.8});
      if(show.dims){circle([i.at,T],r,'GRID',{fill:'#ffffff'});text([i.at,T],i._n,13,'GRID');slash([i.at,T+26*u],'DIMENSIONS')}
    }
    for(const i of grid.h){
      if(show.centre)line([[Lx+r,i.at],[gf[2]+30*u,i.at]],'CENTRE',{dash:'centre',color:'#555',w:.8});
      if(show.dims){circle([Lx,i.at],r,'GRID',{fill:'#ffffff'});text([Lx,i.at],i._n,13,'GRID');slash([Lx+26*u,i.at],'DIMENSIONS')}
    }
    if(show.dims){
      grid.v.slice(1).forEach((i,k)=>{const p=grid.v[k];line([[p.at,T+26*u],[i.at,T+26*u]],'DIMENSIONS',{w:.7,color:'#666'});text([(p.at+i.at)/2,T+17*u],fmt(i.at-p.at),11.5,'DIMENSIONS')});
      grid.h.slice(1).forEach((i,k)=>{const p=grid.h[k];line([[Lx+26*u,p.at],[Lx+26*u,i.at]],'DIMENSIONS',{w:.7,color:'#666'});text([Lx+17*u,(p.at+i.at)/2],fmt(i.at-p.at),11.5,'DIMENSIONS',{a:-Math.PI/2})});
    }
    for(const i of plan.items)delete i._n;
  }
  // A wall's length, or the piece on each side of every door and window with the total behind it.
  const chain=(h,w,sure,total,off)=>{
    const e=G.hostEdge(h,{wall:w}),a=up(Math.atan2(e.u[1],e.u[0])),{parts,ops}=G.parts(plan,h,w),put=(at,s,d,o)=>text([e.a[0]+e.u[0]*at-e.out[0]*d*u,e.a[1]+e.u[1]*at-e.out[1]*d*u],s,12,'DIMENSIONS',{a,...o});
    const s=(sure?'':'≈ ')+fmt(total),main={bold:sure&&!!h.pts,color:sure?'#000':'#595959',guess:!sure};
    if(!ops.length){
      // keep clear of walls that stand against this one
      const cuts=[0,e.len];for(const i of plan.items)if(i.type==='wall'&&i!==h)for(const q of[i.a,i.b]){const x=q[0]-e.a[0],y=q[1]-e.a[1],at=x*e.u[0]+y*e.u[1],d=x*e.out[0]+y*e.out[1];if(at>.05&&at<e.len-.05&&Math.abs(d)<(h.pts?.02:h.thick))cuts.push(at)}
      cuts.sort((x,y)=>x-y);let best=[0,e.len],room=0;for(let k=1;k<cuts.length;k++)if(cuts[k]-cuts[k-1]>room+1e-6){room=cuts[k]-cuts[k-1];best=[cuts[k-1],cuts[k]]}
      if(all||e.len/u>s.length*7+(h.pts?26:8))put((best[0]+best[1])/2,s,off,main);return;
    }
    let shown=0;parts.forEach(p=>{const t=fmt(p.v);if(p.v>.02&&p.v/u>t.length*6.5+(all?0:4)){put(p.from+p.v/2,t,off,{color:p.m!=null||sure?'#000':'#595959'});shown++}});
    if(!h.pts){if(!shown&&e.len/u>s.length*7+8)put(e.len/2,s,off,main);return}
    if(!G.partner(plan,h,w)&&e.len/u>s.length*7+20)put(e.len/2,s,-(G.hostThick(h,plan,{wall:w})/u+12),main);   // the total goes outside
  };
  if(show.dims){
    for(const r of plan.rooms)if(all||Math.min(...[0,1].map(k=>Math.max(...r.pts.map(p=>p[k]))-Math.min(...r.pts.map(p=>p[k]))))/u>104)r.walls.forEach((w,i)=>chain(r,i,!!w.len,G.wallLength(r,i),14));
    for(const i of plan.items)if(i.type==='wall')chain(i,0,true,G.hostEdge(i,{}).len,12);
    for(const i of plan.items)if(i.type==='dim'){
      const e=G.hostEdge({pts:[i.a,i.b]},{wall:0}),a=up(Math.atan2(e.u[1],e.u[0]));
      line([i.a,i.b],'DIMENSIONS',{w:.8});slash(i.a,'DIMENSIONS');slash(i.b,'DIMENSIONS');
      text([(i.a[0]+i.b[0])/2+Math.sin(a)*9*u,(i.a[1]+i.b[1])/2-Math.cos(a)*9*u],fmt(e.len),12,'DIMENSIONS',{a});
    }
  }
  for(const i of plan.items)if(i.type==='section'){
    const e=G.hostEdge({pts:[i.a,i.b]},{wall:0}),n=i.flip?[-e.out[0],-e.out[1]]:e.out,r=12*u;
    line([i.a,i.b],'SECTIONS',{dash:'centre',w:.8});
    for(const[p,d]of[[i.a,-1],[i.b,1]]){
      const c=[p[0]+e.u[0]*d*30*u,p[1]+e.u[1]*d*30*u],q=(s,t)=>[c[0]+e.u[0]*s*u+n[0]*t*u,c[1]+e.u[1]*s*u+n[1]*t*u];
      line([p,[p[0]-e.u[0]*d*22*u,p[1]-e.u[1]*d*22*u]],'SECTIONS',{w:3});line([p,c],'SECTIONS',{w:3});
      line([q(-21,0),q(0,21),q(21,0),q(-21,0)],'SECTIONS',{fill:'#000000'});circle(c,r,'SECTIONS',{fill:'#ffffff'});text(c,i.label,13,'SECTIONS');
    }
  }
  plan.rooms.forEach((r,k)=>{
    const c=G.labelPoint(r.pts,plan.items.filter(i=>i.type==='wall').map(i=>[i.a,i.b])),xs=r.pts.map(p=>p[0]),w=(Math.max(...xs)-Math.min(...xs))/u,label=names&&(all||w>r.name.length*7+70),y=c[1]-(label?9*u:0);
    circle([c[0],y],10*u,'ROOMS',{fill:'#ffffff'});text([c[0],y],k+1,12,'ROOMS');
    if(label)text([c[0],y+21*u],r.name,12,'ROOMS',{fallback:'Room '+(k+1)});
  });
  for(const i of plan.items)if(i.type==='text'){
    if(i.level){const p=i.p;circle(p,4*u,'TEXT');line([[p[0]-8*u,p[1]],[p[0]+8*u,p[1]]],'TEXT');line([[p[0],p[1]-8*u],[p[0],p[1]+8*u]],'TEXT');text([p[0]+12*u,p[1]-6*u],i.s,12,'TEXT',{align:'start',fallback:'Level'})}
    else text(i.p,i.s,13,'TEXT',{fallback:'Note'});
  }
  if(legend&&plan.rooms.length){
    const e=extent(out,plan),x=e[0]+10*u,y=e[3]+44*u,C=230,n=Math.max(1,Math.min(3,Math.floor((e[2]-e[0])/u/C))),rows=Math.ceil(plan.rooms.length/n);
    circle([x,y],7*u,'TITLE',{fill:'#000000'});line([[x,y-6*u],[x,y+1*u]],'TITLE',{w:2,color:'#fff'});
    text([x+15*u,y],plan.name,18,'TITLE',{align:'start',bold:true,fallback:'Floor plan'});
    plan.rooms.forEach((r,k)=>{const X=x+Math.floor(k/rows)*C*u,Y=y+(28+(k%rows)*21)*u;circle([X,Y],7.5*u,'TITLE');text([X,Y],k+1,10,'TITLE');text([X+15*u,Y],r.name+'  '+G.fmtArea(G.area(r.pts),plan.unit),12,'TITLE',{align:'start',fallback:'Room '+(k+1)+'  '+G.fmtArea(G.area(r.pts),plan.unit)})});
  }
  return out;
}
function extent(list,plan){
  const b=[Infinity,Infinity,-Infinity,-Infinity],add=(x,y,r=0,q=r)=>{b[0]=Math.min(b[0],x-r);b[1]=Math.min(b[1],y-q);b[2]=Math.max(b[2],x+r);b[3]=Math.max(b[3],y+q)};
  const g=G.bounds(plan);if(g){add(g[0],g[1]);add(g[2],g[3])}
  for(const i of list){
    if(i.k==='line')i.pts.forEach(p=>add(...p));if(i.k==='circle')add(...i.p,i.r);
    if(i.k==='text'){const w=i.s.length*i.h*.56,c=Math.abs(Math.cos(i.a))>.5;if(i.align==='start'){add(...i.p,0,i.h/2);add(i.p[0]+w,i.p[1])}else add(...i.p,c?w/2:i.h/2,c?i.h/2:w/2)}
  }
  return b[0]===Infinity?null:b;
}

// ---- Site contours: an endless invented landscape, drawn in 16 m tiles ----
const tiles=new Map();
const height=(x,y)=>3.2*Math.sin(x*.13+.8)*Math.cos(y*.11-.4)+2.1*Math.sin(x*.06+y*.17+1.7)+1.4*Math.cos(x*.21-y*.09)+.5*Math.sin(x*.35+y*.3);
function tile(X,Y){
  const key=X+','+Y;let p=tiles.get(key);if(p)return p;
  p=[new Path2D(),new Path2D()];const n=32,s=.5,x0=X*16,y0=Y*16,step=.22,v=[];
  for(let i=0;i<=n;i++){v.push([]);for(let j=0;j<=n;j++)v[i].push(height(x0+i*s,y0+j*s)/step)}
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const c=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],h=c.map(q=>v[q[0]][q[1]]);
    for(let l=Math.ceil(Math.min(...h));l<Math.max(...h);l++){
      const m=[];for(let a=0;a<4;a++){const d=(a+1)%4;if((h[a]<l)!==(h[d]<l)){const t=(l-h[a])/(h[d]-h[a]);m.push(x0+(c[a][0]+(c[d][0]-c[a][0])*t)*s,y0+(c[a][1]+(c[d][1]-c[a][1])*t)*s)}}
      for(let a=0;a+3<m.length;a+=4){const q=p[l&1];q.moveTo(m[a],m[a+1]);q.lineTo(m[a+2],m[a+3])}
    }
  }
  if(tiles.size>200)tiles.clear();tiles.set(key,p);return p;
}

// ---- Shadows: the wall shapes smeared away from the light, then softened once ----
let cache={};
const trace=(c,pts)=>{pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath()};
const fillPoly=(c,pts)=>{c.beginPath();trace(c,pts);c.fill()};
function shadows(plan){
  const key=JSON.stringify([plan.wall,plan.rooms.map(r=>[r.pts,r.openings,r.walls.map(w=>w.thick)]),plan.items.filter(i=>i.type==='wall'||i.type==='column')]);
  if(cache.key===key)return cache;
  const b=G.bounds(plan);if(!b)return null;
  const x=b[0]-2.5,y=b[1]-2.5,w=b[2]-b[0]+4,h=b[3]-b[1]+4,k=Math.min(40,1800/Math.max(w,h)),cw=Math.ceil(w*k),ch=Math.ceil(h*k);
  const make=()=>{const c=document.createElement('canvas');c.width=cw;c.height=ch;return c.getContext('2d')},world=c=>c.setTransform(k,0,0,k,-x*k,-y*k);
  const solid=make(),mass=make();world(solid);world(mass);
  for(const r of plan.rooms){fillPoly(solid,G.outer(r,plan.wall));fillPoly(mass,G.outer(r,plan.wall))}
  mass.globalCompositeOperation='destination-out';for(const r of plan.rooms)fillPoly(mass,r.pts);mass.globalCompositeOperation='source-over';
  for(const i of plan.items)if(i.type==='wall'||i.type==='column'){const q=i.type==='wall'?G.wallBox(i,plan):G.boxPts(i);fillPoly(mass,q);fillPoly(solid,q)}
  mass.globalCompositeOperation='destination-out';for(const o of G.hosts(plan))for(const a of o.openings)fillPoly(mass,G.openingShape(o,a,G.hostThick(o,plan,a)).rect);
  const smear=(src,n,dx,dy,o)=>{
    const s=make();s.globalAlpha=o;for(let i=1;i<=n;i++)s.drawImage(src.canvas,dx*i*k,dy*i*k);
    const d=make();d.shadowColor='#000';d.shadowBlur=.26*k;d.shadowOffsetX=cw*2;d.drawImage(s.canvas,-cw*2,0);return d.canvas;
  };
  return(cache={key,x,y,w,h,out:smear(solid,14,-.1,-.085,.05),in:smear(mass,10,.075,-.1,.065)});
}

// Paper, contours, shadows, walls and floors. ctx must already be scaled to metres.
function ground(c,plan,view,k,{shade=plan.show.shade,contours=plan.show.contours,walls=true}={}){
  if(contours&&k>7){
    c.strokeStyle='#cbcbc9';c.lineWidth=.8/k;
    for(let X=Math.floor(view[0]/16);X*16<view[2];X++)for(let Y=Math.floor(view[1]/16);Y*16<view[3];Y++){const t=tile(X,Y);c.stroke(t[0]);if(k>30)c.stroke(t[1])}
  }
  const s=shade===true?shadows(plan):null;
  if(s)c.drawImage(s.out,s.x,s.y,s.w,s.h);
  c.fillStyle='#000';if(walls)for(const r of plan.rooms)fillPoly(c,G.outer(r,plan.wall));
  c.fillStyle=shade?FLOOR:'#fff';for(const r of plan.rooms)fillPoly(c,r.pts);
  if(s&&plan.rooms.length){c.save();c.beginPath();for(const r of plan.rooms)trace(c,r.pts);c.clip();c.drawImage(s.in,s.x,s.y,s.w,s.h);c.restore()}
}
function solids(c,plan){
  c.fillStyle='#000';for(const i of plan.items)if(i.type==='wall')fillPoly(c,G.wallBox(i,plan));else if(i.type==='column')fillPoly(c,G.boxPts(i));
  c.fillStyle=plan.show.shade?FLOOR:'#fff';for(const h of G.hosts(plan))for(const o of h.openings){const q=G.openingShape(h,o,G.hostThick(h,plan,o)).rect;fillPoly(c,q)}
}
const DASH={dash:[7,5],centre:[16,4,3,4]};
function strokes(c,list,u){
  for(const i of list){
    c.globalAlpha=1;c.setLineDash(i.dash?DASH[i.dash].map(v=>v*u):[]);c.lineWidth=(i.w||1)*u;c.strokeStyle=i.color||'#000';
    if(i.k==='text'){
      c.save();c.translate(...i.p);c.rotate(i.a);const z=i.h;c.scale(z/100,z/100);c.font=(i.bold?'bold ':'')+'100px "Helvetica Neue",Helvetica,Arial,sans-serif';c.textAlign=i.align==='start'?'left':'center';c.textBaseline='alphabetic';c.fillStyle=i.color||'#000';c.fillText(i.s,0,36);c.restore();continue;
    }
    c.beginPath();if(i.k==='circle')c.arc(...i.p,i.r,0,7);else i.pts.forEach((p,n)=>n?c.lineTo(...p):c.moveTo(...p));
    if(i.fill){c.globalAlpha=i.alpha||1;c.fillStyle=i.fill;c.fill();c.globalAlpha=1}
    c.stroke();
  }
  c.setLineDash([]);
}
function paint(c,plan,view,k,opts={}){
  c.fillStyle=PAPER;c.fillRect(view[0],view[1],view[2]-view[0],view[3]-view[1]);
  ground(c,plan,view,k,opts);
  const list=scene(plan,1/k,opts),under=i=>i.layer==='FURNITURE'||i.layer==='STAIRS';
  strokes(c,list.filter(under),1/k);solids(c,plan);strokes(c,list.filter(i=>!under(i)),1/k);
}
PM.draw={scene,extent,paint,ground,gridNames,gridFrame,DASH};
})(globalThis.PM=globalThis.PM||{});
