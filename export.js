// PDF (to scale), PNG and DXF (real size, millimetres) writers.
(function(PM){
'use strict';
const G=PM.geo,D=PM.draw;
const FRAC={'⅛':'1/8','¼':'1/4','⅜':'3/8','½':'1/2','⅝':'5/8','¾':'3/4','⅞':'7/8'};
const plain=s=>s.replace(/[⅛¼⅜½⅝¾⅞]/g,c=>' '+FRAC[c]).replace(/′/g,"'").replace(/″/g,'"').replace(/≈ ?/g,'~').replace(/[–—−]/g,'-').replace(/[‘’]/g,"'").replace(/[“”]/g,'"');

// ---- DXF, R12 so every CAD program opens it ----
function dxf(plan){
  const o=[],put=(...a)=>{for(let i=0;i<a.length;i+=2)o.push(a[i],a[i+1])},n=v=>(v*1000).toFixed(3);
  const esc=s=>[...s].map(c=>c.charCodeAt(0)<127&&c>=' '?c:[...Array(c.length)].map((_,i)=>'\\U+'+c.charCodeAt(i).toString(16).toUpperCase().padStart(4,'0')).join('')).join('');
  const line=(a,b,l,t)=>put(0,'LINE',8,l,...(t?[6,t]:[]),10,n(a[0]),20,n(-a[1]),30,0,11,n(b[0]),21,n(-b[1]),31,0);
  const layers=[['WALLS',7],['OPENINGS',5],['STAIRS',7],['FURNITURE',8],['LINES',7],['CENTRE',1],['GRID',7],['SECTIONS',7],['DIMENSIONS',8],['ROOMS',7],['TEXT',7]];
  const list=D.scene({...plan,show:{...plan.show,centre:true,dims:true,furniture:true}},.01,{all:true}),b=D.extent(list,plan)||[0,0,1,1];
  put(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',9,'$EXTMIN',10,n(b[0]),20,n(-b[3]),30,0,9,'$EXTMAX',10,n(b[2]),20,n(-b[1]),30,0,0,'ENDSEC');
  put(0,'SECTION',2,'TABLES',0,'TABLE',2,'LTYPE',70,3);
  for(const[name,about,p]of[['CONTINUOUS','Solid line',[]],['DASHED','Dashed',[200,-120]],['CENTER','Centre line',[500,-100,80,-100]]]){put(0,'LTYPE',2,name,70,0,3,about,72,65,73,p.length,40,p.reduce((x,y)=>x+Math.abs(y),0));for(const v of p)put(49,v)}
  put(0,'ENDTAB',0,'TABLE',2,'LAYER',70,layers.length);for(const[l,c]of layers)put(0,'LAYER',2,l,70,0,62,c,6,l==='CENTRE'?'CENTER':'CONTINUOUS');put(0,'ENDTAB',0,'ENDSEC');
  put(0,'SECTION',2,'ENTITIES');
  for(const[a,c]of G.faces(plan))line(a,c,'WALLS');
  for(const h of G.hosts(plan))for(const w of h.openings){const q=G.openingShape(h,w,G.hostThick(h,plan,w)).rect;line(q[0],q[3],'WALLS');line(q[1],q[2],'WALLS')}
  for(const i of list){
    if(i.k==='line')for(let j=0;j<i.pts.length-1;j++)line(i.pts[j],i.pts[j+1],i.layer,{dash:'DASHED',centre:'CENTER'}[i.dash]);
    else if(i.k==='circle')put(0,'CIRCLE',8,i.layer,10,n(i.p[0]),20,n(-i.p[1]),30,0,40,n(i.r));
    else put(0,'TEXT',8,i.layer,10,n(i.p[0]),20,n(-i.p[1]),30,0,40,n(i.h),1,esc(plain(i.s)),50,(-i.a*180/Math.PI).toFixed(3),72,i.align==='start'?0:1,73,2,11,n(i.p[0]),21,n(-i.p[1]),31,0);
  }
  put(0,'ENDSEC',0,'EOF');
  return o.join('\r\n')+'\r\n';
}

// ---- PDF ----
const HW=('278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584').split(' ').map(Number);
const latin=s=>[...s].every(c=>{const k=c.codePointAt(0);return(k>=32&&k<127)||(k>=160&&k<256)});
const width=(s,z)=>[...s].reduce((w,c)=>w+(HW[c.charCodeAt(0)-32]||(c==='²'?333:600)),0)/1000*z;
const SCALES=[20,25,50,75,100,150,200,250,500,1000],MM=72/25.4;
// paint(view, k) may return {jpeg, w, h}: the paper, shadows and floors as a picture under the lines.
function pdf(plan,when=new Date(),picture=null){
  if(!G.bounds(plan))throw Error('Nothing to export');
  const U=.75,fit=(size,W,H)=>{                         // one paper unit is 0.75 pt
    for(const scale of SCALES){const k=1000/scale*MM,list=D.scene(plan,U/k,{all:true,names:false,legend:true}),e=D.extent(list,plan);if(((e[2]-e[0])*k<=(W-20)*MM&&(e[3]-e[1])*k<=(H-36)*MM)||scale===1000)return{size,W,H,scale,k,list,e}}
  };
  const pages=[['A4',297,210],['A4',210,297]].map(a=>fit(...a));let pg=pages[1].scale<pages[0].scale?pages[1]:pages[0];
  if(pg.scale>100)for(const a of[['A3',420,297],['A3',297,420]]){const q=fit(...a);if(q.scale<pg.scale)pg=q}
  const{W,H,scale,k,list,e}=pg,f=v=>v.toFixed(2);
  const ox=W/2*MM-(e[0]+e[2])/2*k,oy=(H+20)/2*MM+(e[1]+e[3])/2*k,X=p=>f(ox+p[0]*k)+' '+f(oy-p[1]*k);
  let c=[];const path=p=>p.map((q,i)=>X(q)+(i?' l':' m')).join(' '),poly=(p,op)=>c.push(path(p)+' '+op);
  const esc=s=>s.replace(/[\\()]/g,'\\$&');
  const text=(s,x,y,z,{a=0,bold,mid,gray=0}={})=>{
    const d=mid?width(s,z)/2:0,C=Math.cos(a),S=Math.sin(a),v=mid?z*.35:0;
    c.push(`${gray} g BT /${bold?'F2':'F1'} ${f(z)} Tf ${C.toFixed(5)} ${S.toFixed(5)} ${(-S).toFixed(5)} ${C.toFixed(5)} ${f(x-d*C+v*S)} ${f(y-d*S-v*C)} Tm (${esc(s)}) Tj ET`);
  };
  const safe=(s,fb)=>{s=plain(s);return latin(s)?s:fb};
  const view=[-ox/k,(oy-H*MM)/k,(W*MM-ox)/k,oy/k],img=picture&&picture(view,k);
  if(img)c.push(`q ${f(W*MM)} 0 0 ${f(H*MM)} 0 0 cm /Im1 Do Q`);
  const grey=img&&plan.show.shade?'0.851 g':'1 g',tone=h=>{const v=parseInt((h||'#000').slice(1,3),16)||(h==='#fff'?255:h==='#555'?85:h==='#666'?102:0);return(v/255).toFixed(3)};
  const draw=i=>{
    if(i.k==='text'){const s=safe(i.s,i.fallback||'');text(s,ox+i.p[0]*k,oy-i.p[1]*k-(i.align==='start'?i.h*k*.35:0),i.h*k,{a:-i.a,bold:i.bold,mid:i.align!=='start',gray:tone(i.color)});return}
    c.push(`${f((i.w||1)*U*.8)} w ${tone(i.color)} G [${i.dash?D.DASH[i.dash].map(v=>f(v*U)).join(' '):''}] 0 d`);const op=i.fill?'B':'S';if(i.fill)c.push(tone(i.fill)+' g');
    if(i.k==='line'){poly(i.pts,op);return}
    const q=.5523*i.r,[x,y]=i.p,r=i.r;c.push(`${X([x+r,y])} m ${X([x+r,y+q])} ${X([x+q,y+r])} ${X([x,y+r])} c ${X([x-q,y+r])} ${X([x-r,y+q])} ${X([x-r,y])} c ${X([x-r,y-q])} ${X([x-q,y-r])} ${X([x,y-r])} c ${X([x+q,y-r])} ${X([x+r,y-q])} ${X([x+r,y])} c h ${op}`);
  };
  const under=i=>i.layer==='FURNITURE'||i.layer==='STAIRS';
  c.push('0 g');for(const r of plan.rooms)c.push(path(G.outer(r,plan.wall))+' h '+path(r.pts)+' h f*');
  list.filter(under).forEach(draw);
  c.push('0 g');for(const i of plan.items)if(i.type==='wall')poly(G.wallBox(i,plan),'h f');else if(i.type==='column')poly(G.boxPts(i),'h f');
  c.push(grey);for(const h of G.hosts(plan))for(const o of h.openings)poly(G.openingShape(h,o,G.hostThick(h,plan,o)).rect,'h f');
  list.filter(i=>!under(i)).forEach(draw);c.push('[] 0 d');
  const M=12*MM,total=plan.rooms.reduce((s,r)=>s+G.area(r.pts),0),title=safe(plan.name,'Floor plan'),date=when.toISOString().slice(0,10);
  text(`Total inside area ${plain(G.fmtArea(total,plan.unit))}.  Wall dimensions are inside faces.  ~ means estimated, not measured.`,M,9*MM,7.5,{gray:.3});
  const sc=`Scale 1:${scale} on ${pg.size}`;text(sc,W*MM-M-width(sc,10),14*MM,10);text(date,W*MM-M-width(date,7.5),9*MM,7.5,{gray:.3});
  const bar=scale<=50?1:scale<=100?2:scale<=250?5:10,by=14*MM;
  c.push(`0 G 0.8 w ${f(M)} ${f(by+3)} m ${f(M)} ${f(by)} l ${f(M+bar*k)} ${f(by)} l ${f(M+bar*k)} ${f(by+3)} l S`);text(bar+' m',M+bar*k+5,by,7.5);
  const streams=[c.join('\n')];
  // Room schedule
  const rows=[];plan.rooms.forEach((r,i)=>{
    rows.push([(i+1)+'  '+safe(r.name,'Room '+(i+1)),G.fmtArea(G.area(r.pts),plan.unit),G.fmt(G.perimeter(r),plan.unit),r.height?G.fmt(r.height,plan.unit):'-',1]);
    r.openings.forEach(o=>rows.push([`   ${o.type==='door'?'Door':'Window'} in wall ${o.wall+1}`,G.fmt(o.width,plan.unit)+' wide',G.fmt(o.height,plan.unit)+' high',o.type==='window'?'Sill '+G.fmt(o.sill,plan.unit):'',0]));
  });
  const per=Math.floor((H-45)/6.5),cols=[M,M+(W-24)*MM*.4,M+(W-24)*MM*.6,M+(W-24)*MM*.8];
  for(let p=0;p<rows.length;p+=per){
    c=[];text(title+', rooms',M,(H-16)*MM,13,{bold:true});
    ['Room','Area','Perimeter','Height'].forEach((s,i)=>text(s,cols[i],(H-26)*MM,8.5,{gray:.35}));
    rows.slice(p,p+per).forEach((r,j)=>r.slice(0,4).forEach((s,i)=>text(plain(s),cols[i],(H-33-j*6.5)*MM,9,{bold:r[4]&&i===0,gray:r[4]?0:.3})));
    streams.push(c.join('\n'));
  }
  const objs=[],kids=streams.map((_,i)=>`${5+i*2} 0 R`).join(' '),font=n=>`<</Type/Font/Subtype/Type1/BaseFont/${n}/Encoding/WinAnsiEncoding>>`;
  objs.push('<</Type/Catalog/Pages 2 0 R>>',`<</Type/Pages/Count ${streams.length}/Kids[${kids}]>>`,font('Helvetica'),font('Helvetica-Bold'));
  streams.forEach((s,i)=>objs.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${f(W*MM)} ${f(H*MM)}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>${img&&!i?`/XObject<</Im1 ${5+streams.length*2} 0 R>>`:''}>>/Contents ${6+i*2} 0 R>>`,`<</Length ${s.length}>>\nstream\n${s}\nendstream`));
  if(img)objs.push(`<</Type/XObject/Subtype/Image/Width ${img.w}/Height ${img.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${img.jpeg.length}>>\nstream\n${img.jpeg}\nendstream`);
  let out='%PDF-1.4\n';const at=objs.map((o,i)=>{const p=out.length;out+=`${i+1} 0 obj\n${o}\nendobj\n`;return p}),x=out.length;
  out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+at.map(p=>String(p).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${objs.length+1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return{bytes:Uint8Array.from(out,ch=>ch.charCodeAt(0)),scale,size:pg.size};
}
// ---- Pictures (browser only) ----
function canvas(w,h){const c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h);return c}
function backdrop(plan){                               // the picture layer of the PDF, at 200 dots per inch
  if(!plan.show.shade&&!plan.show.contours)return null;
  return(view,k)=>{
    const w=(view[2]-view[0])*k,h=(view[3]-view[1])*k,z=200/72,c=canvas(w*z,h*z),x=c.getContext('2d');
    x.fillStyle='#f3f3f2';x.fillRect(0,0,c.width,c.height);x.setTransform(k*z,0,0,k*z,-view[0]*k*z,-view[1]*k*z);D.ground(x,plan,view,k,{walls:false});
    return{jpeg:atob(c.toDataURL('image/jpeg',.9).split(',')[1]),w:c.width,h:c.height};
  };
}
function png(plan){
  const g=G.bounds(plan),k=Math.max(18,Math.min(75,1500/Math.max(g[2]-g[0],g[3]-g[1]))),o={all:true,names:false,legend:true},e=D.extent(D.scene(plan,1/k,o),plan),m=60/k;
  const view=[e[0]-m,e[1]-m,e[2]+m,e[3]+m],w=(view[2]-view[0])*k,h=(view[3]-view[1])*k,z=Math.min(2,Math.sqrt(1.6e7/(w*h))),c=canvas(w*z,h*z),x=c.getContext('2d');
  x.setTransform(k*z,0,0,k*z,-view[0]*k*z,-view[1]*k*z);D.paint(x,plan,view,k,o);
  return new Promise((r,j)=>c.toBlob(b=>b?r(b):j(Error('Picture too large')),'image/png'));
}
PM.out={dxf,pdf,png,backdrop};
})(globalThis.PM=globalThis.PM||{});
