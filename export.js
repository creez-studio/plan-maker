// PDF (to scale) and DXF (real size, millimetres) writers.
(function(PM){
'use strict';
const G=PM.geo;
const FRAC={'⅛':'1/8','¼':'1/4','⅜':'3/8','½':'1/2','⅝':'5/8','¾':'3/4','⅞':'7/8'};
const plain=s=>s.replace(/[⅛¼⅜½⅝¾⅞]/g,c=>' '+FRAC[c]).replace(/′/g,"'").replace(/″/g,'"');

// Every dimension and name on the plan, shared by both formats. size is the text height in metres.
function labels(plan,size){
  const out=[];
  plan.rooms.forEach((r,k)=>{
    r.walls.forEach((w,i)=>{
      const e=G.edge(r,i);let a=Math.atan2(e.u[1],e.u[0]);if(a>Math.PI/2+.01||a<=-Math.PI/2+.01)a+=Math.PI;
      const d=size*1.3;
      out.push({x:(e.a[0]+e.b[0])/2-e.out[0]*d,y:(e.a[1]+e.b[1])/2-e.out[1]*d,a,size,s:(w.len?'':'~')+plain(G.fmt(G.wallLength(r,i),plan.unit)),layer:'DIMENSIONS',guess:!w.len});
    });
    const c=G.labelPoint(r.pts),lines=[[r.name,1.35],[plain(G.fmtArea(G.area(r.pts),plan.unit)),1]];
    if(r.height)lines.push(['Height '+plain(G.fmt(r.height,plan.unit)),1]);
    lines.forEach(([s,z],j)=>out.push({x:c[0],y:c[1]+(j-(lines.length-1)/2)*size*1.9,a:0,size:size*z,s,layer:'TEXT',bold:j===0,fallback:j===0?'Room '+(k+1):null}));
  });
  return out;
}

// ---- DXF, R12 so every CAD program opens it ----
function dxf(plan){
  const o=[],put=(...a)=>{for(let i=0;i<a.length;i+=2)o.push(a[i],a[i+1])},n=v=>(v*1000).toFixed(3);
  const esc=s=>[...s].map(c=>c.charCodeAt(0)<127&&c>=' '?c:[...Array(c.length)].map((_,i)=>'\\U+'+c.charCodeAt(i).toString(16).toUpperCase().padStart(4,'0')).join('')).join('');
  const line=(a,b,l)=>put(0,'LINE',8,l,10,n(a[0]),20,n(-a[1]),30,0,11,n(b[0]),21,n(-b[1]),31,0);
  const layers=[['WALLS',7],['OPENINGS',5],['DIMENSIONS',8],['TEXT',7]],b=G.bounds(plan)||[0,0,1,1];
  put(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',9,'$EXTMIN',10,n(b[0]),20,n(-b[3]),30,0,9,'$EXTMAX',10,n(b[2]),20,n(-b[1]),30,0,0,'ENDSEC');
  put(0,'SECTION',2,'TABLES',0,'TABLE',2,'LTYPE',70,1,0,'LTYPE',2,'CONTINUOUS',70,0,3,'Solid line',72,65,73,0,40,0,0,'ENDTAB');
  put(0,'TABLE',2,'LAYER',70,layers.length);for(const[l,c]of layers)put(0,'LAYER',2,l,70,0,62,c,6,'CONTINUOUS');put(0,'ENDTAB',0,'ENDSEC');
  put(0,'SECTION',2,'ENTITIES');
  for(const[a,c]of G.faces(plan))line(a,c,'WALLS');
  for(const r of plan.rooms)for(const w of r.openings){
    const s=G.openingShape(r,w,plan.wall),q=s.rect;
    line(q[0],q[3],'WALLS');line(q[1],q[2],'WALLS');
    if(w.type==='window'){line(q[0],q[1],'OPENINGS');line(q[3],q[2],'OPENINGS');line(...s.mid,'OPENINGS')}
    else{line(...s.leaf,'OPENINGS');for(let i=0;i<s.arc.length-1;i++)line(s.arc[i],s.arc[i+1],'OPENINGS')}
  }
  for(const t of labels(plan,.12))put(0,'TEXT',8,t.layer,10,n(t.x),20,n(-t.y),30,0,40,n(t.size),1,esc(t.s),50,(-t.a*180/Math.PI).toFixed(3),72,1,73,2,11,n(t.x),21,n(-t.y),31,0);
  put(0,'ENDSEC',0,'EOF');
  return o.join('\r\n')+'\r\n';
}

// ---- PDF ----
const HW=('278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584').split(' ').map(Number);
const latin=s=>[...s].every(c=>{const k=c.codePointAt(0);return(k>=32&&k<127)||(k>=160&&k<256)});
const width=(s,z)=>[...s].reduce((w,c)=>w+(HW[c.charCodeAt(0)-32]||(c==='²'?333:600)),0)/1000*z;
const SCALES=[20,25,50,75,100,150,200,250,500,1000],MM=72/25.4;
function pdf(plan,when=new Date()){
  const b=G.bounds(plan);if(!b)throw Error('Nothing to export');
  const w=b[2]-b[0]+1,h=b[3]-b[1]+1;               // half a metre around for door swings
  const pages=[['A4',297,210],['A4',210,297],['A3',420,297],['A3',297,420]].map(([size,W,H])=>({size,W,H,scale:SCALES.find(s=>w*1000/s<=W-24&&h*1000/s<=H-42)||2000}));
  let pg=pages.reduce((x,y)=>y.size==='A4'&&y.scale<x.scale?y:x);
  if(pg.scale>100)pg=pages.reduce((x,y)=>y.scale<x.scale?y:x,pg);
  const{W,H,scale}=pg,k=1000/scale*MM,f=v=>v.toFixed(2);
  const ox=W/2*MM-(b[0]+b[2])/2*k,oy=(H+22)/2*MM+(b[1]+b[3])/2*k,X=p=>f(ox+p[0]*k)+' '+f(oy-p[1]*k);
  let c=[];const poly=(p,op)=>c.push(p.map((q,i)=>X(q)+(i?' l':' m')).join(' ')+' '+op);
  const esc=s=>s.replace(/[\\()]/g,'\\$&');
  const text=(s,x,y,z,{a=0,bold,mid,gray=0}={})=>{
    const d=mid?width(s,z)/2:0,C=Math.cos(a),S=Math.sin(a),v=mid?z*.35:0;
    c.push(`${gray} g BT /${bold?'F2':'F1'} ${f(z)} Tf ${C.toFixed(5)} ${S.toFixed(5)} ${(-S).toFixed(5)} ${C.toFixed(5)} ${f(x-d*C+v*S)} ${f(y-d*S-v*C)} Tm (${esc(s)}) Tj ET`);
  };
  const safe=(s,fb)=>latin(s)?s:fb;
  c.push('0.15 g');for(const r of plan.rooms)poly(G.outer(r,plan.wall),'h f');
  c.push('1 g');for(const r of plan.rooms)poly(r.pts,'h f');
  c.push('0.5 w 0 G');
  for(const r of plan.rooms)for(const o of r.openings){
    const s=G.openingShape(r,o,plan.wall),q=s.rect;c.push('1 g');poly(q,'h f');
    poly([q[0],q[3]],'S');poly([q[1],q[2]],'S');
    if(o.type==='window'){poly([q[0],q[1]],'S');poly([q[3],q[2]],'S');poly(s.mid,'S')}else{poly(s.leaf,'S');poly(s.arc,'S')}
  }
  for(const t of labels(plan,7/k))text(safe(t.s,t.fallback||''),ox+t.x*k,oy-t.y*k,t.size*k,{a:-t.a,bold:t.bold,mid:true,gray:t.guess?.45:0});
  const M=12*MM,total=plan.rooms.reduce((s,r)=>s+G.area(r.pts),0),title=safe(plan.name,'Floor plan'),date=when.toISOString().slice(0,10);
  c.push(`0 G 0.8 w ${f(M)} ${f(22*MM)} m ${f(W*MM-M)} ${f(22*MM)} l S`);
  text(title,M,15*MM,13,{bold:true});
  text(`Total inside area ${plain(G.fmtArea(total,plan.unit))}.  Dimensions are inside faces.  ~ means estimated, not measured.`,M,9.5*MM,7.5,{gray:.3});
  const sc=`Scale 1:${scale} on ${pg.size}`;text(sc,W*MM-M-width(sc,10),15*MM,10);text(date,W*MM-M-width(date,7.5),9.5*MM,7.5,{gray:.3});
  const bar=scale<=50?1:scale<=100?2:scale<=250?5:10,bx=W*MM/2-bar*k/2,by=14.5*MM;
  c.push(`0.8 w ${f(bx)} ${f(by+3)} m ${f(bx)} ${f(by)} l ${f(bx+bar*k)} ${f(by)} l ${f(bx+bar*k)} ${f(by+3)} l S`);text(bar+' m',bx+bar*k/2,by+6,7,{mid:true});
  const streams=[c.join('\n')];
  // Room schedule
  const rows=[];plan.rooms.forEach((r,i)=>{
    rows.push([safe(r.name,'Room '+(i+1)),G.fmtArea(G.area(r.pts),plan.unit),G.fmt(G.perimeter(r),plan.unit),r.height?G.fmt(r.height,plan.unit):'-',1]);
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
  streams.forEach((s,i)=>objs.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${f(W*MM)} ${f(H*MM)}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${6+i*2} 0 R>>`,`<</Length ${s.length}>>\nstream\n${s}\nendstream`));
  let out='%PDF-1.4\n';const at=objs.map((o,i)=>{const p=out.length;out+=`${i+1} 0 obj\n${o}\nendobj\n`;return p}),x=out.length;
  out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+at.map(p=>String(p).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<</Size ${objs.length+1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return{bytes:Uint8Array.from(out,ch=>ch.charCodeAt(0)),scale,size:pg.size};
}
PM.out={dxf,pdf};
})(globalThis.PM=globalThis.PM||{});
