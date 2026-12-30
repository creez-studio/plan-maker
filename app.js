(function(PM){
'use strict';
const G=PM.geo,$=s=>document.querySelector(s),view=$('#view'),panel=$('#panel'),dlg=$('#dlg');
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const KEY='plan-maker';
const NAMES=['Living room','Dining room','Kitchen','Bedroom','Master bedroom','Bathroom','Toilet','Hall','Sit-out','Balcony','Store','Work area','Study','Stairs','Office'];

// ---- State ----
let plans=[],plan,sel=null,field=null,tool='select',draft=null,typing=false,pick=null,link='off';
let cam={x:0,y:0,k:60},undo=[],redo=[],shot=null,shotTimer=0,sized=false;
const S=p=>[(p[0]-cam.x)*cam.k,(p[1]-cam.y)*cam.k],W=(x,y)=>[x/cam.k+cam.x,y/cam.k+cam.y];
const room=()=>sel&&plan.rooms.find(r=>r.id===sel.room),opening=()=>sel?.kind==='opening'?room()?.openings.find(o=>o.id===sel.id):null;
const fmt=m=>G.fmt(m,plan.unit),fmtA=a=>G.fmtArea(a,plan.unit);

function load(){
  let d={};try{d=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){console.warn(e)}
  for(const p of d.plans||[])try{plans.push(G.clean(p))}catch(e){console.warn(e)}
  if(!plans.length)plans=[G.newPlan('My plan')];
  plan=plans.find(p=>p.id===d.current)||plans[0];
}
function save(){
  try{localStorage.setItem(KEY,JSON.stringify({plans,current:plan.id}))}
  catch(e){toast('This plan could not be saved on this device. Use Export, then Backup file, to keep it.')}
}
let before=null;
const begin=()=>{before=JSON.stringify(plan)};
function commit(){
  const now=JSON.stringify(plan);
  if(before&&before!==now){undo.push(before);if(undo.length>100)undo.shift();redo=[];plan.updated=Date.now();save()}
  before=null;render();
}
const edit=fn=>{begin();fn();commit()};
function step(from,to){
  if(!from.length)return;to.push(JSON.stringify(plan));
  const p=JSON.parse(from.pop());plans[plans.findIndex(x=>x.id===plan.id)]=p;plan=p;
  if(!room()||(sel.kind==='opening'&&!opening())||(sel.kind==='diag'&&!room().diags[sel.i]))select(null,true);
  draft=null;pick=null;typing=false;save();render();
}
function openPlan(p){plan=p;undo=[];redo=[];sel=field=draft=pick=null;typing=false;setTool('select');save();fit()}

function select(s,quiet){
  sel=s;typing=false;pick=null;
  field=!s?null:s.kind==='wall'?'len':s.kind==='room'?'height':s.kind==='diag'?'diag':'pos';
  if(!quiet)render();
}
function setTool(t){tool=t;draft=null;pick=null;if(t!=='select')select(null,true);render()}

// ---- Values that the laser or the keyboard can fill ----
const FIELDS={
  len:{get:()=>{const w=room().walls[sel.i];return{v:G.wallLength(room(),sel.i),guess:!w.len}},set:v=>{room().walls[sel.i].len=v;G.solve(room())}},
  height:{get:()=>({v:room().height}),set:v=>{room().height=v}},
  diag:{get:()=>{const r=room(),d=r.diags[sel.i];return{v:d.len||Math.hypot(r.pts[d.a][0]-r.pts[d.b][0],r.pts[d.a][1]-r.pts[d.b][1]),guess:!d.len}},set:v=>{room().diags[sel.i].len=v;G.solve(room())}},
  pos:{get:()=>({v:opening().pos}),set:v=>{opening().pos=v}},
  width:{get:()=>({v:opening().width}),set:v=>{opening().width=v}},
  oheight:{get:()=>({v:opening().height}),set:v=>{opening().height=v}},
  sill:{get:()=>({v:opening().sill}),set:v=>{opening().sill=v}},
};
function setValue(v){
  if(!(v>0&&v<=200)&&!((field==='pos'||field==='sill')&&v===0)){toast('Enter a length between 0 and 200 m.');return}
  const f=field,r=room(),s=sel;begin();FIELDS[f].set(v);
  if(s.kind==='opening'){
    const o=opening(),asked=o[{pos:'pos',width:'width',oheight:'height',sill:'sill'}[f]];G.fitOpening(r,o);
    if(f==='pos'&&o.pos<asked-.001)toast('Moved in so the opening fits this wall.');
    if(f==='width'&&o.width<asked-.001)toast('Limited to the length of this wall.');
    const next={pos:'width',width:'oheight',oheight:o.type==='window'?'sill':null,sill:null};field=next[f];
  }else if(s.kind==='wall'){
    shot={room:r.id,i:s.i};clearTimeout(shotTimer);shotTimer=setTimeout(()=>{shot=null;redraw()},450);
    const n=G.nextUnmeasured(r,s.i);
    if(n>=0)select({kind:'wall',room:r.id,i:n},true);
    else{select({kind:'room',room:r.id},true);toast(`${r.name} measured: ${fmtA(G.area(r.pts))}`)}
    if(G.crosses(r.pts))toast('Two walls now cross. Check the last measurement, or press Undo.');
  }else if(s.kind==='diag')select({kind:'room',room:r.id},true);
  else field=null;
  typing=false;commit();keepVisible();
}
const box=r=>{const h=r.pts.length===4&&r.walls.every((w,i)=>w.axis===(i%2?'v':'h')||w.axis===(i%2?'h':'v'));return h};
function onReading({mode,parts,result}){
  navigator.vibrate?.(30);
  if(dlg.open||draft){toast(fmt(result)+' received. Finish this step first, then measure again.');return}
  if(mode===1){toast(`Angle ${result.toFixed(1)}° received. Angles are not used in plans.`);return}
  if(mode===3||mode===4){                              // area and volume carry the separate readings
    const[a,b,h]=parts;if(!(a>0&&b>0))return;
    begin();let r=room();
    if(r&&box(r)&&r.walls.every(w=>!w.len)){r.walls[0].len=r.walls[2].len=a;r.walls[1].len=r.walls[3].len=b;G.solve(r)}
    else{r=addRoom([[0,0],[a,0],[a,b],[0,b]],true);r.walls.forEach((w,i)=>{w.len=i%2?b:a})}
    if(mode===4&&h>0)r.height=h;
    select({kind:'room',room:r.id},true);commit();fit();toast(`${r.name} added: ${fmt(a)} by ${fmt(b)}`);return;
  }
  if(!sel||!field){toast(fmt(result)+' received. Select a wall to use it.');return}
  setValue(result);
}

// ---- Editing ----
function roomName(){let i=plan.rooms.length+1;while(plan.rooms.some(r=>r.name==='Room '+i))i++;return'Room '+i}
function addRoom(pts,place){
  const r=G.makeRoom(pts,roomName());
  if(place){const b=G.bounds(plan);if(b)G.move(r,b[2]-r.pts[0][0],b[1]+plan.wall-r.pts[0][1])}
  else{const[dx,dy]=G.snapRoom(r,plan,.25);G.move(r,dx,dy)}
  plan.rooms.push(r);return r;
}
function finishRoom(pts){
  draft=null;tool='select';
  if(Math.abs(G.area(pts))<.05){toast('That room is too small. Draw it a little bigger.');render();return}
  if(G.crosses(pts)){toast('The walls cross each other. Draw the corners in order around the room.');render();return}
  begin();const r=addRoom(pts);select({kind:'wall',room:r.id,i:0},true);commit();keepVisible();
}
function addOpening(type){
  edit(()=>{
    const r=room(),L=G.edge(r,sel.i).len,w=Math.min(type==='door'?.9:1.2,L*.8);
    const o={id:G.uid(),type,wall:sel.i,pos:(L-w)/2,width:w,height:type==='door'?2.1:1.2,sill:type==='door'?0:.9,right:false,outward:false};
    r.openings.push(o);select({kind:'opening',room:r.id,id:o.id},true);
  });
}
function pickCorner(i){
  const r=room();
  if(pick.length===0){pick=[i];render();return}
  const a=pick[0],n=r.pts.length;
  if(a===i){pick=[];render();return}
  if(Math.abs(a-i)===1||Math.abs(a-i)===n-1){toast('Those corners share a wall. Pick two that face each other.');return}
  edit(()=>{
    let k=r.diags.findIndex(d=>(d.a===a&&d.b===i)||(d.a===i&&d.b===a));
    if(k<0)k=r.diags.push({a,b:i,len:null})-1;
    select({kind:'diag',room:r.id,i:k},true);
  });
}
const ACTIONS={
  live:e=>{field=e.dataset.f;typing=false;render()},
  type:e=>{field=e.dataset.f;typing=true;render();const i=panel.querySelector('.meas input');i.focus();i.select()},
  room:e=>select({kind:'room',room:e.dataset.id}),
  wall:e=>select({kind:'wall',room:sel.room,i:+e.dataset.i}),
  opening:e=>select({kind:'opening',room:sel.room,id:e.dataset.id}),
  diag:e=>select({kind:'diag',room:sel.room,i:+e.dataset.i}),
  close:()=>select(null),
  toroom:()=>select({kind:'room',room:sel.room}),
  towall:()=>select({kind:'wall',room:sel.room,i:opening().wall}),
  measure:()=>{const n=G.nextUnmeasured(room(),-1);select({kind:'wall',room:sel.room,i:Math.max(n,0)})},
  clear:()=>edit(()=>{room().walls[sel.i].len=null;G.solve(room());field='len'}),
  door:()=>addOpening('door'),window:()=>addOpening('window'),
  hinge:()=>edit(()=>{opening().right=!opening().right}),swing:()=>edit(()=>{opening().outward=!opening().outward}),
  delopening:()=>edit(()=>{const r=room(),o=opening();r.openings=r.openings.filter(x=>x!==o);select({kind:'wall',room:r.id,i:o.wall},true)}),
  deldiag:()=>edit(()=>{const r=room();r.diags.splice(sel.i,1);G.solve(r);select({kind:'room',room:r.id},true)}),
  delroom:()=>{const n=room().name;edit(()=>{plan.rooms=plan.rooms.filter(r=>r.id!==sel.room);select(null,true)});toast(n+' deleted. Press Undo to bring it back.')},
  pickdiag:()=>{pick=[];field=null;render()},
  tool:e=>setTool(e.dataset.t),
  cancel:()=>{pick=null;setTool('select')},
  back:()=>{draft.pts.pop();if(!draft.pts.length)draft=null;render()},
  finish:()=>finishRoom(draft.pts),
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&ACTIONS[b.dataset.a])ACTIONS[b.dataset.a](b)});
panel.addEventListener('change',e=>{
  const t=e.target,v=t.value.trim();
  if(t.id==='rname'){if(v)edit(()=>{room().name=v.slice(0,60)});else render()}
  if(t.id==='unit')edit(()=>{plan.unit=v});
  if(t.id==='thick'){const m=G.parse(v,plan.unit);if(m>=.01&&m<=2)edit(()=>{plan.wall=m});else{toast('Enter a wall thickness, for example '+fmt(.15)+'.');render()}}
});
panel.addEventListener('submit',e=>{e.preventDefault();const v=G.parse(e.target.elements.v.value,plan.unit);if(Number.isFinite(v))setValue(v);else toast('Enter a length, for example '+fmt(3.45)+'.')});

// ---- Side panel ----
function meas(f,label,big){
  const live=field===f,{v,guess}=FIELDS[f].get(),none=v==null;
  if(live&&typing)return`<form class="field"><label for="v">${label}</label><div class="meas live ${big?'big':''}"><input id="v" name="v" autocomplete="off" inputmode="${plan.unit==='ft'?'text':'decimal'}" value="${none?'':esc(fmt(v).replace(/ m?m$/,''))}"><button class="pri">Set</button></div></form>`;
  return`<div class="field"><div class="lab">${label}</div><div class="meas ${live?'live':''} ${big?'big':''}"><button class="val ${guess||none?'guess':''}" data-a="live" data-f="${f}" aria-pressed="${live}">${none?'Not measured':(guess?'≈ ':'')+fmt(v)}</button><button class="type" data-a="type" data-f="${f}">Type</button></div>${live?`<p class="live-note ${link==='on'?'':'idle'}">${link==='on'?'Press the button on the range finder to set this.':'The laser sets this once it is connected. You can also type it.'}</p>`:''}</div>`;
}
const head=(t,a='close',l='Close')=>`<div class="head"><h2>${t}</h2><button class="quiet" data-a="${a}">${l}</button></div>`;
const item=(a,attr,l,r)=>`<li><button class="item" data-a="${a}" ${attr}><span>${l}</span><span>${r}</span></button></li>`;
function warning(r){
  const m=G.mismatch(r);if(m<.004)return'';
  return`<p class="warn">These measurements do not fit together. The drawing is off by up to ${fmt(m)}. ${r.diags.some(d=>d.len)?'Measure the walls and diagonals again.':'If the corners are not square, measure a diagonal. If they are, measure the walls again.'}</p>`;
}
function panelHTML(){
  const r=room();
  if(!sel||!r){
    const total=plan.rooms.reduce((s,x)=>s+G.area(x.pts),0);
    const set=`<div class="row"><div class="field" style="flex:1"><label for="unit">Units</label><select id="unit"><option value="m">Metres</option><option value="mm">Millimetres</option><option value="ft">Feet and inches</option></select></div><div class="field" style="flex:1"><label for="thick">Wall thickness</label><input id="thick" value="${esc(fmt(plan.wall))}" autocomplete="off"></div></div>`;
    if(!plan.rooms.length)return`<div class="head"><h2>Draw your first room</h2></div><p>Sketch the rough shape. The size does not matter, because each wall takes its true length when you measure it.</p><div class="row"><button class="pri" data-a="tool" data-t="rect">Rectangle room</button><button data-a="tool" data-t="draw">Other shape</button></div>${set}`;
    return`<div class="head"><h2>${plan.rooms.length} ${plan.rooms.length===1?'room':'rooms'}, ${fmtA(total)}</h2></div><ul class="list">${plan.rooms.map(x=>{const left=x.walls.filter(w=>!w.len).length;return item('room',`data-id="${esc(x.id)}"`,esc(x.name),fmtA(G.area(x.pts))+(left?`<br>${left} to measure`:''))}).join('')}</ul>${set}`;
  }
  if(sel.kind==='wall'){
    const n=r.walls.length,w=r.walls[sel.i],ops=r.openings.filter(o=>o.wall===sel.i);
    return head(`Wall ${sel.i+1} of ${n}`,'toroom',esc(r.name))+meas('len','Length, inside the room',true)+warning(r)+
      `<div class="row"><button data-a="wall" data-i="${(sel.i+n-1)%n}">Previous wall</button><button data-a="wall" data-i="${(sel.i+1)%n}">Next wall</button></div>
      <div class="row"><button data-a="door">Add door</button><button data-a="window">Add window</button></div>`+
      (ops.length?`<ul class="list">${ops.map(o=>item('opening',`data-id="${esc(o.id)}"`,o.type==='door'?'Door':'Window',fmt(o.width))).join('')}</ul>`:'')+
      (w.len?`<button class="quiet" data-a="clear">Clear this measurement</button>`:'');
  }
  if(sel.kind==='opening'){
    const o=opening(),d=o.type==='door';
    return head(d?'Door':'Window','towall',`Wall ${o.wall+1}`)+meas('pos','From the left corner, facing the wall from inside')+meas('width','Width')+meas('oheight','Height')+(d?'':meas('sill','Sill height from the floor'))+
      (d?`<div class="row"><button data-a="hinge">Switch hinge side</button><button data-a="swing">Open ${o.outward?'inwards':'outwards'}</button></div>`:'')+`<button class="quiet del" data-a="delopening">Delete ${o.type}</button>`;
  }
  if(sel.kind==='diag')return head('Diagonal','toroom',esc(r.name))+meas('diag','Corner to corner',true)+warning(r)+`<p class="note">Once this is measured, the corners follow your measurements instead of staying square.</p><button class="quiet del" data-a="deldiag">Delete diagonal</button>`;
  const left=r.walls.filter(w=>!w.len).length;
  return head(esc(r.name))+warning(r)+
    `<div class="row"><button class="${left?'pri':''}" data-a="measure">${left?`Measure ${left} ${left===1?'wall':'walls'}`:'Check walls'}</button>${r.pts.length>3?'<button data-a="pickdiag">Add diagonal</button>':''}</div>`+
    meas('height','Ceiling height')+
    `<div class="field"><label for="rname">Room name</label><input id="rname" list="names" maxlength="60" autocomplete="off" value="${esc(r.name)}"><datalist id="names">${NAMES.map(x=>`<option>${x}</option>`).join('')}</datalist></div>
    <ul class="list"><li><span class="item" style="flex:1;display:flex;justify-content:space-between;padding:12px 2px"><span>Area</span><span>${fmtA(G.area(r.pts))}</span></span></li><li><span class="item" style="flex:1;display:flex;justify-content:space-between;padding:12px 2px"><span>Perimeter</span><span>${fmt(G.perimeter(r))}</span></span></li>
    ${r.diags.map((d,i)=>item('diag',`data-i="${i}"`,`Diagonal ${d.a+1} to ${d.b+1}`,d.len?fmt(d.len):'Not measured')).join('')}</ul>
    <p class="note">Drag the room on the plan to place it. It snaps to the rooms beside it.</p><button class="quiet del" data-a="delroom">Delete room</button>`;
}

// ---- Drawing ----
const P=(pts,close)=>'M'+pts.map(p=>S(p).map(v=>v.toFixed(1)).join(' ')).join('L')+(close?'Z':'');
function drawView(){
  const h=[],{width,height}=view.getBoundingClientRect();
  let g=1;while(g*cam.k<28)g*=5;                       // grid squares are 1 m, or 5 m when far out
  let gl='';for(let x=Math.ceil(cam.x/g)*g;(x-cam.x)*cam.k<width;x+=g)gl+=`M${((x-cam.x)*cam.k).toFixed(1)} 0V${height}`;
  for(let y=Math.ceil(cam.y/g)*g;(y-cam.y)*cam.k<height;y+=g)gl+=`M0 ${((y-cam.y)*cam.k).toFixed(1)}H${width}`;
  h.push(`<path d="${gl}" stroke="var(--grid)" stroke-width="1"/>`);
  for(const r of plan.rooms)h.push(`<path class="wall" d="${P(G.outer(r,plan.wall),1)}"/>`);
  for(const r of plan.rooms)h.push(`<path class="floor ${sel?.room===r.id?'sel':''}" d="${P(r.pts,1)}"/>`);
  for(const r of plan.rooms)for(const o of r.openings){
    const s=G.openingShape(r,o,plan.wall),q=s.rect,c=`class="sym ${sel?.kind==='opening'&&sel.id===o.id?'sel':''}"`;
    h.push(`<path class="gap" d="${P(q,1)}"/><path ${c} d="${P([q[0],q[3]])}${P([q[1],q[2]])}${o.type==='window'?P([q[0],q[1]])+P([q[3],q[2]])+P(s.mid):P(s.leaf)+P(s.arc)}"/>`);
  }
  for(const r of plan.rooms){
    r.diags.forEach((d,i)=>h.push(`<path class="diag ${sel?.kind==='diag'&&sel.room===r.id&&sel.i===i?'sel':''}" d="${P([r.pts[d.a],r.pts[d.b]])}"/>`));
    if(sel?.kind==='wall'&&sel.room===r.id){
      const e=G.edge(r,sel.i),a=S(e.a),b=S(e.b);
      h.push(`<path class="beam" d="${P([e.a,e.b])}"/><circle class="beamdot" cx="${a[0]}" cy="${a[1]}" r="5"/><circle class="beamdot" cx="${b[0]}" cy="${b[1]}" r="5"/>`);
    }
    if(shot?.room===r.id){const e=G.edge(r,shot.i);h.push(`<path class="shot" pathLength="1" d="${P([e.a,e.b])}"/>`)}
    r.walls.forEach((w,i)=>{
      const e=G.edge(r,i),t=(w.len?'':'≈ ')+fmt(G.wallLength(r,i)),on=sel?.kind==='wall'&&sel.room===r.id&&sel.i===i;
      if(!on&&e.len*cam.k<t.length*7+26)return;
      const c=S([(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2]),x=c[0]-e.out[0]*15,y=c[1]-e.out[1]*15;
      let a=Math.atan2(e.u[1],e.u[0])*180/Math.PI;if(a>90.5||a<=-90.5)a+=180;if(a>89.5&&a<=90.5)a-=180;
      h.push(`<text class="dim ${w.len?'':'guess'}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(2)})">${t}</text>`);
    });
    const xs=r.pts.map(p=>p[0]),ys=r.pts.map(p=>p[1]),bw=(Math.max(...xs)-Math.min(...xs))*cam.k,bh=(Math.max(...ys)-Math.min(...ys))*cam.k;
    if(bw>90&&bh>70){const c=S(G.labelPoint(r.pts));h.push(`<text class="name" x="${c[0]}" y="${c[1]-9}">${esc(r.name)}</text><text class="sub" x="${c[0]}" y="${c[1]+10}">${fmtA(G.area(r.pts))}</text>`)}
  }
  if(pick&&room())room().pts.forEach((p,i)=>{const c=S(p);h.push(`<circle class="corner ${pick.includes(i)?'pick':''}" cx="${c[0]}" cy="${c[1]}" r="9"/>`)});
  if(draft){
    h.push(`<path class="rough" d="${P(draft.pts,draft.rect)}"/>`);
    if(!draft.rect){
      if(draft.next)h.push(`<path class="rough next" d="${P([draft.pts.at(-1),draft.next])}"/>`);
      draft.pts.forEach((p,i)=>{const c=S(p);h.push(`<circle class="corner ${i===0&&draft.pts.length>2?'pick':''}" cx="${c[0]}" cy="${c[1]}" r="${i===0?9:5}"/>`)});
    }
  }
  view.innerHTML=h.join('');
}
let frame=0;const redraw=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;drawView()})};
function render(){
  $('#planname').textContent=plan.name;document.title=plan.name+' - Plan Maker';
  $('#undo').disabled=!undo.length;$('#redo').disabled=!redo.length;$('#export').disabled=!plan.rooms.length;
  document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tool===tool));
  view.classList.toggle('draw',tool!=='select'||!!pick);
  const c='<button data-a="cancel">Cancel</button>';
  $('#hint').innerHTML=pick?`<span>${pick.length?'Now tap the opposite corner':'Tap one corner of the diagonal'}</span>${c}`:tool==='rect'?`<span>Drag to sketch the room</span>${c}`:
    tool==='draw'?`<span>${!draft?'Tap the first corner':draft.pts.length<3?'Tap the next corner':'Tap the first corner to close'}</span>${draft?'<button data-a="back">Undo corner</button>':c}${draft?.pts.length>2?'<button data-a="finish">Close room</button>':''}`:'';
  panel.innerHTML=panelHTML();const u=$('#unit');if(u)u.value=plan.unit;
  drawView();
}
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),4200)}

function fit(){
  const b=G.bounds(plan),{width:w,height:h}=view.getBoundingClientRect(),l=w>560?110:96,pad=40;
  if(!b){cam={k:60,x:-w/120,y:-h/120};redraw();return}
  cam.k=Math.max(4,Math.min(180,(w-l-pad-20)/(b[2]-b[0]),(h-pad*2)/(b[3]-b[1])));
  cam.x=(b[0]+b[2])/2-((l+w-pad-20)/2)/cam.k;cam.y=(b[1]+b[3])/2-h/2/cam.k;redraw();
}
function keepVisible(){                                // a real length can push the room off screen
  const r=room();if(!r)return;const{width,height}=view.getBoundingClientRect();
  if(r.pts.some(p=>{const[x,y]=S(p);return x<20||y<20||x>width-20||y>height-20}))fit();
}
function zoom(f,x,y){
  const{width,height}=view.getBoundingClientRect();x??=width/2;y??=height/2;
  const p=W(x,y);cam.k=Math.max(4,Math.min(600,cam.k*f));cam.x=p[0]-x/cam.k;cam.y=p[1]-y/cam.k;redraw();
}

// ---- Touch, pen and mouse ----
const ptr=new Map();let ges=null;
const at=e=>{const b=view.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
function hit(x,y){
  const p=W(x,y),near=px=>px/cam.k;let best=null,bd=Infinity;
  for(const r of plan.rooms)for(const o of r.openings){const m=G.openingShape(r,o,plan.wall).mid,d=G.segDist(p,...m);if(d<Math.max(near(14),plan.wall/2)&&d<bd){bd=d;best={kind:'opening',room:r.id,id:o.id}}}
  if(best)return best;
  for(const r of plan.rooms)r.walls.forEach((_,i)=>{const e=G.edge(r,i),d=G.segDist(p,e.a,e.b)-(sel?.room===r.id?near(3):0);if(d<near(20)&&d<bd){bd=d;best={kind:'wall',room:r.id,i}}});
  if(best)return best;
  const r=plan.rooms.findLast(r=>G.inside(p,r.pts));return r?{kind:'room',room:r.id}:null;
}
function snapCorner(p){
  const l=draft?.pts.at(-1);if(!l)return p;
  const f=draft.pts[0],dx=p[0]-l[0],dy=p[1]-l[1],q=[...p],t=14/cam.k;
  if(Math.abs(p[0]-f[0])<t)q[0]=f[0];if(Math.abs(p[1]-f[1])<t)q[1]=f[1];
  if(Math.abs(dy)<Math.abs(dx)*.22)q[1]=l[1];else if(Math.abs(dx)<Math.abs(dy)*.22)q[0]=l[0];
  return q;
}
view.addEventListener('pointerdown',e=>{
  if(e.button>1)return;view.setPointerCapture(e.pointerId);const q=at(e);ptr.set(e.pointerId,q);
  if(document.activeElement?.closest?.('#panel'))document.activeElement.blur();
  if(ptr.size===2){if(ges?.type==='move'){plan.rooms.find(r=>r.id===ges.id).pts=ges.pts;before=null}if(draft?.rect)draft=null;const[a,b]=[...ptr.values()];ges={type:'pinch',d:Math.hypot(a[0]-b[0],a[1]-b[1]),m:[(a[0]+b[0])/2,(a[1]+b[1])/2]};redraw();return}
  if(ptr.size>2)return;
  const r=room();
  ges={type:tool==='rect'&&!e.button?'rect':tool==='select'&&!pick&&!e.button&&r&&G.inside(W(...q),r.pts)?'maybe':'pan',q,last:q,far:false};
});
view.addEventListener('pointermove',e=>{
  const q=at(e);
  if(!ptr.has(e.pointerId)){if(tool==='draw'&&draft){draft.next=snapCorner(W(...q));redraw()}return}
  ptr.set(e.pointerId,q);if(!ges)return;
  if(ges.type==='pinch'){
    if(ptr.size<2)return;const[a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    cam.x-=(m[0]-ges.m[0])/cam.k;cam.y-=(m[1]-ges.m[1])/cam.k;zoom(d/(ges.d||1),...m);ges.d=d;ges.m=m;return;
  }
  if(!ges.far&&Math.hypot(q[0]-ges.q[0],q[1]-ges.q[1])<7)return;
  ges.far=true;
  if(ges.type==='maybe'){const r=room();begin();ges.type='move';ges.id=r.id;ges.pts=r.pts.map(p=>[...p])}
  if(ges.type==='pan'){cam.x-=(q[0]-ges.last[0])/cam.k;cam.y-=(q[1]-ges.last[1])/cam.k}
  if(ges.type==='rect'){const a=W(...ges.q),b=W(...q);draft={rect:true,pts:[a,[b[0],a[1]],b,[a[0],b[1]]]}}
  if(ges.type==='move'){
    const r=room();r.pts=ges.pts.map(p=>[p[0]+(q[0]-ges.q[0])/cam.k,p[1]+(q[1]-ges.q[1])/cam.k]);
    G.move(r,...G.snapRoom(r,plan,12/cam.k));
  }
  ges.last=q;redraw();
});
function up(e){
  if(!ptr.delete(e.pointerId))return;const g=ges;
  if(g?.type==='pinch'){if(!ptr.size)ges=null;return}
  if(ptr.size)return;ges=null;if(!g)return;
  if(e.type==='pointercancel'){if(g.type==='move')commit();if(draft?.rect){draft=null;render()}return}
  if(g.type==='move'){commit();return}
  if(g.type==='rect'){const p=g.far&&draft?draft.pts:(()=>{const[x,y]=W(...g.q);return[[x,y],[x+4,y],[x+4,y+3],[x,y+3]]})();finishRoom(p);return}
  if(g.far)return;
  const p=W(...g.q);
  if(pick){const i=room().pts.findIndex(c=>{const s=S(c);return Math.hypot(s[0]-g.q[0],s[1]-g.q[1])<26});if(i>=0)pickCorner(i);return}
  if(tool==='draw'){
    if(!draft){draft={pts:[p]};render();return}
    const s=S(draft.pts[0]);
    if(draft.pts.length>2&&Math.hypot(s[0]-g.q[0],s[1]-g.q[1])<24){finishRoom(draft.pts);return}
    const c=snapCorner(p),l=S(draft.pts.at(-1)),n=S(c);if(Math.hypot(l[0]-n[0],l[1]-n[1])<8)return;
    draft.pts.push(c);draft.next=null;render();return;
  }
  select(hit(...g.q));
}
view.addEventListener('pointerup',up);view.addEventListener('pointercancel',up);
view.addEventListener('wheel',e=>{
  e.preventDefault();const q=at(e);
  if(e.ctrlKey||e.metaKey||(e.deltaMode===0&&Math.abs(e.deltaY)>=100&&!e.deltaX))zoom(Math.exp(-Math.max(-60,Math.min(60,e.deltaY))*.008),...q);
  else{cam.x+=e.deltaX/cam.k;cam.y+=e.deltaY/cam.k;redraw()}
},{passive:false});
document.addEventListener('keydown',e=>{
  if(dlg.open)return;const typingNow=/INPUT|SELECT/.test(e.target.tagName),z=(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z';
  if(e.key==='Escape'){if(typing){typing=false;render()}else if(tool!=='select'||pick)ACTIONS.cancel();else select(null);return}
  if(typingNow)return;
  if(z){e.preventDefault();e.shiftKey?step(redo,undo):step(undo,redo)}
});

// ---- Dialogs, files ----
function show(html){dlg.innerHTML=html;if(!dlg.open)dlg.showModal()}
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
function plansDialog(){
  show(`<div class="head"><h2>Plans</h2><button class="quiet" data-d="close">Close</button></div>
  <form class="field" id="ren"><label for="pn">Name of this plan</label><div class="meas"><input id="pn" maxlength="60" autocomplete="off" value="${esc(plan.name)}"><button>Rename</button></div></form>
  <ul class="list">${[...plans].sort((a,b)=>b.updated-a.updated).map(p=>`<li><button class="item" data-d="open" data-id="${esc(p.id)}" ${p===plan?'aria-current="true"':''}><span>${esc(p.name)}</span><span>${p===plan?'Open now':p.rooms.length+(p.rooms.length===1?' room':' rooms')}</span></button><button class="quiet del" data-d="del" data-id="${esc(p.id)}" aria-label="Delete ${esc(p.name)}">Delete</button></li>`).join('')}</ul>
  <div class="row"><button class="pri" data-d="new">New plan</button><button data-d="import">Open backup file</button></div>`);
}
function exportDialog(){
  const left=plan.rooms.reduce((s,r)=>s+r.walls.filter(w=>!w.len).length,0);
  show(`<div class="head"><h2>Export</h2><button class="quiet" data-d="close">Close</button></div>
  ${left?`<p class="warn">${left} ${left===1?'wall is':'walls are'} not measured yet. Those lengths are marked with ~ in the files.</p>`:''}
  <ul class="list">${[['pdf','PDF drawing','To scale, for printing and sharing'],['dxf','DXF drawing','For AutoCAD and SketchUp, in millimetres'],['json','Backup file','To open in Plan Maker on another device']].map(([k,a,b])=>`<li><button class="item" data-d="${k}"><span>${a}</span><span>${b}</span></button></li>`).join('')}</ul>`);
}
async function give(data,ext,type){
  const name=(plan.name.replace(/[\\/:*?"<>|\x00-\x1f]+/g,' ').trim()||'plan')+'.'+ext,file=new File([data],name,{type});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);
  toast(name+' saved to your downloads.');
}
const DLG={
  close:()=>dlg.close(),
  open:b=>{dlg.close();openPlan(plans.find(p=>p.id===b.dataset.id))},
  new:()=>{let i=plans.length+1;while(plans.some(p=>p.name==='Plan '+i))i++;const p=G.newPlan('Plan '+i);p.unit=plan.unit;p.wall=plan.wall;plans.push(p);dlg.close();openPlan(p)},
  del:b=>{const p=plans.find(x=>x.id===b.dataset.id);show(`<div class="head"><h2>Delete ${esc(p.name)}?</h2></div><p>This removes the plan and its ${p.rooms.length} ${p.rooms.length===1?'room':'rooms'} from this device. It cannot be undone.</p><div class="row"><button data-d="keep">Keep plan</button><button class="del" data-d="really" data-id="${esc(p.id)}">Delete plan</button></div>`)},
  keep:plansDialog,
  really:b=>{plans=plans.filter(p=>p.id!==b.dataset.id);if(!plans.length)plans=[G.newPlan('My plan')];if(!plans.includes(plan))openPlan(plans[0]);else save();plansDialog()},
  import:()=>$('#file').click(),
  pdf:()=>{dlg.close();give(PM.out.pdf(plan).bytes,'pdf','application/pdf')},
  dxf:()=>{dlg.close();give(PM.out.dxf(plan),'dxf','application/dxf')},
  json:()=>{dlg.close();give(JSON.stringify(plan),'json','application/json')},
  search:()=>{dlg.close();finder.connect(false)},all:()=>{dlg.close();finder.connect(true)},off:()=>{dlg.close();finder.disconnect()},
};
dlg.addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(b)DLG[b.dataset.d](b)});
dlg.addEventListener('submit',e=>{e.preventDefault();const v=$('#pn').value.trim();if(v){plan.name=v;plan.updated=Date.now();save();render();dlg.close()}});
$('#file').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const p=G.clean(JSON.parse(await f.text()));p.id=G.uid();plans.push(p);dlg.close();openPlan(p);toast(p.name+' opened.')}
  catch(err){dlg.close();toast('That file could not be opened. Choose a Plan Maker backup file, ending in .json.')}
});

// ---- Laser ----
const finder=new PM.ble.RangeFinder((s,msg)=>{
  link=s;const b=$('#link'),t={off:'Connect laser',connecting:'Connecting',on:'Laser connected',lost:'Reconnecting'}[s];
  b.dataset.state=s;b.lastElementChild.textContent=t;b.setAttribute('aria-label',t);b.title=t;
  if(msg)toast(msg);if(!typing&&!ges)render();
},onReading);
function linkDialog(){
  if(link==='on'||link==='lost')show(`<div class="head"><h2>Laser connected</h2><button class="quiet" data-d="close">Close</button></div><p>Select a wall, then press the button on the range finder. The wall takes that length and the next wall is selected.</p><p>Area mode adds a whole rectangle room from its two readings. Volume mode adds the ceiling height too.</p><button data-d="off">Disconnect</button>`);
  else if(!finder.supported)show(`<div class="head"><h2>Bluetooth is not available here</h2><button class="quiet" data-d="close">Close</button></div><p>Open Plan Maker in Google Chrome on an Android phone, Android tablet, Mac or Windows computer. Safari, iPhone and iPad browsers cannot connect to the laser.</p><p>You can still draw here and type the lengths.</p>`);
  else show(`<div class="head"><h2>Connect the laser</h2><button class="quiet" data-d="close">Close</button></div><p>Turn on the range finder and its Bluetooth, and close the FNIRSI app.</p><div class="row"><button class="pri" data-d="search">Find range finder</button><button data-d="all">Show all devices</button></div>`);
}
$('#link').onclick=linkDialog;$('#plans').onclick=plansDialog;$('#export').onclick=exportDialog;
$('#undo').onclick=()=>step(undo,redo);$('#redo').onclick=()=>step(redo,undo);
$('#zin').onclick=()=>zoom(1.3);$('#zout').onclick=()=>zoom(1/1.3);$('#fit').onclick=fit;
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
$('#link').setAttribute('aria-label','Connect laser');

load();render();
new ResizeObserver(()=>{if(!sized){sized=true;fit()}else{keepVisible();redraw()}}).observe($('#stage'));
if(location.protocol.startsWith('http')){
  const l=document.createElement('link');l.rel='manifest';l.href='manifest.webmanifest';document.head.append(l);
  navigator.serviceWorker?.register('sw.js').catch(e=>console.warn(e));
}
PM.app={onReading,get plan(){return plan},get sel(){return sel}};
})(globalThis.PM=globalThis.PM||{});
