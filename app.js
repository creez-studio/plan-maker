(function(PM){
'use strict';
const G=PM.geo,D=PM.draw,$=s=>document.querySelector(s),view=$('#view'),panel=$('#panel'),dlg=$('#dlg');
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const KEY='plan-maker';
const NAMES=['Living room','Dining room','Kitchen','Bedroom','Master bedroom','Bathroom','Toilet','Hall','Sit-out','Balcony','Store','Work area','Study','Stairs','Office'];
const small=matchMedia('(max-width:820px)'),tiny=matchMedia('(max-width:599px)');

// ---- State ----
let plans=[],plan,sel=null,field=null,tool='Select',draft=null,typing=false,pick=null,link='off';
let cam={x:0,y:0,k:60},undo=[],redo=[],shot=null,shotTimer=0,sized=false,chip={},focusText=false,bad=[],again=false,mark=null,calc=null,readings=[],awake=null,lib=null,space=null,mode='2d';
const pickd={Door:'single',Window:'casement2',Furniture:'Sofa3',People:'Person',Room:'bedroom'};   // the type that will be placed next
let held=null,space1=null;                              // a piece being dragged out of the library, a piece waiting for its space
const S=p=>[(p[0]-cam.x)*cam.k,(p[1]-cam.y)*cam.k],W=(x,y)=>[x/cam.k+cam.x,y/cam.k+cam.y];
const room=()=>sel&&plan.rooms.find(r=>r.id===sel.room);
const item=()=>sel&&plan.items.find(i=>i.id===sel.item);
const host=()=>room()||item(),opening=()=>sel?.kind==='opening'?host()?.openings.find(o=>o.id===sel.id):null;
const fmt=m=>G.fmt(m,plan.unit),fmtA=a=>G.fmtArea(a,plan.unit);
const issuesOf=(k,v)=>bad.filter(b=>b.walls.some(w=>k==='item'?w.item===v:w.room===sel.room&&w.i===v));
const fix=r=>G.settle(plan,r);
const exists=()=>sel&&(sel.kind==='check'?true:sel.kind==='opening'?!!opening():sel.kind==='item'?!!item():sel.kind==='diag'?!!room()?.diags[sel.i]:!!room());

const blank=()=>({...G.newPlan('Project 1'),temp:true});   // stands in until the first project is made, never saved or listed
function load(){
  let d={};try{d=JSON.parse(localStorage.getItem(KEY))||{}}catch(e){console.warn(e)}
  for(const p of d.plans||[])try{plans.push(G.clean(p))}catch(e){console.warn(e)}
  if(!plans.length)plans=[blank()];
  plan=plans.find(p=>p.id===d.current)||plans[0];
}
function save(){
  try{localStorage.setItem(KEY,JSON.stringify({plans:plans.filter(p=>!p.temp),current:plan.id}))}
  catch(e){toast('This plan could not be saved on this device. Use Export, then Backup file, to keep it.')}
}
let before=null;
const begin=()=>{before=JSON.stringify(plan)};
function commit(){
  relay();
  const now=JSON.stringify(plan);
  if(before&&before!==now){undo.push(before);if(undo.length>100)undo.shift();redo=[];plan.updated=Date.now();delete plan.temp;save()}
  before=null;render();
}
const laid=new Map(),layKey=r=>JSON.stringify([r.layout,r.pts.map((_,i)=>G.edge(r,i).len.toFixed(3)),r.openings.map(({id,...o})=>o)]);
const learn=()=>{laid.clear();for(const r of plan.rooms)if(r.layout)laid.set(r.id,layKey(r))};
function relay(){for(const r of plan.rooms)if(r.layout){const k=layKey(r);if(laid.get(r.id)!==k){PM.layout.apply(plan,r);laid.set(r.id,k)}}}
function own(i){if(!i?.lay)return;const id=i.lay,r=plan.rooms.find(x=>x.id===id);if(r)delete r.layout;for(const x of plan.items)if(x.lay===id)delete x.lay}
const edit=fn=>{begin();fn();commit()};
function step(from,to){
  if(!from.length)return;to.push(JSON.stringify(plan));
  const p=JSON.parse(from.pop());plans[plans.findIndex(x=>x.id===plan.id)]=p;plan=p;
  if(!exists())select(null,true);learn();
  draft=null;pick=null;typing=false;save();render();
}
function usePlan(p){if(lib)closeLib(true);space1=null;plan=p;learn();undo=[];redo=[];sel=field=draft=pick=null;typing=false;setTool('Select');save();fit()}
function openPlan(p){usePlan(p);closeHome()}

function select(s,quiet){
  if(lib?.done&&JSON.stringify(s)!==lib.sel)closeLib(true);
  sel=s;typing=false;pick=null;const i=s?.kind==='item'?item():null;
  field=!s?null:s.kind==='wall'?'len':s.kind==='room'?'height':s.kind==='diag'?'diag':s.kind==='opening'?'before':i&&(i.type==='wall'||i.type==='line')?'ilen':i&&G.isBox(i)?'iw':null;
  if(s?.kind!=='wall')again=false;
  if(!quiet)render();
}
function setTool(t){mark=null;space1=null;if(t!=='Select'&&lib)closeLib(true);tool=t;draft=null;pick=null;if(t!=='Select')select(null,true);render()}

// ---- Tools ----
const TOOLS={
  Select:{d:'M6 4l12 8-5.5 1.2L10 19z'},
  Wall:{b:'M3 18H12V6H21',two:1,tip:'Tap both ends of the wall',chips:()=>[.1,.15,.23].map(fmt)},
  Room:{d:'M4 6H20V18H4z',chips:()=>['Rectangle','Corners','Freehand',PM.layout.TYPES[pickd.Room][0]]},
  Door:{d:'M6 18V6A12 12 0 0 1 18 18',b:'M2 18H6M18 18H22'},
  Window:{d:'M6 9H18V15H6zM6 12H18',b:'M2 12H6M18 12H22'},
  Line:{d:'M4 19L20 5',two:1,tip:'Tap both ends',chips:()=>['Thin','Thick','Dashed']},
  'Centre line':{d:'M2 12H9M11.5 12H12.5M15 12H22M12 4V8M12 16V20',tip:()=>chip['Centre line']?'Tap both ends':'Tap a wall',chips:()=>['Middle of wall','Free']},
  Dimension:{d:'M4 12H20M4 7V17M20 7V17M2.5 13.5L5.5 10.5M18.5 13.5L21.5 10.5',two:1,tip:'Tap two points to measure between'},
  Grid:{d:'M8 11V22M16 11V22M8 4a3.5 3.5 0 1 0 .01 0M16 4a3.5 3.5 0 1 0 .01 0',tip:'Tap to place',chips:()=>['A, B, C','1, 2, 3','From walls']},
  Section:{d:'M12 4a5 5 0 1 0 .01 0M12 14V22',b:'M7 5H17',two:1,tip:'Tap both ends of the cut'},
  Text:{d:'M5 6H19M12 6V19',tip:'Tap to place',chips:()=>['Note','Level']},
  Column:{d:'M8 8H16V16H8zM9 15L15 9',tip:'Tap to place',chips:()=>[.23,.3,.45].map(fmt)},
  Stairs:{d:'M4 6H20V18H4zM8 6V18M12 6V18M16 6V18',tip:'Tap to place'},
  Furniture:{d:'M5 11V6H19V11M3 11H7V15H17V11H21V19H3z'},
  People:{d:'M12 3.5a2 2 0 1 0 .01 0M12 9C9 9 8.5 11 8.5 15H10.5V21H13.5V15H15.5C15.5 11 15 9 12 9'},
  Offset:{d:'M4 17V7H14M9 20V12H20',tip:'Tap beside a line, on the side for the copy',chips:()=>[.1,.23,.5,1].map(fmt)},
  Explode:{d:'M4 12H9M15 12H20M9 9V15M15 9V15M12 4V6M12 18V20M7 5L8.5 6.5M17 5L15.5 6.5',tip:'Tap a joint or a shared wall to detach it'},
  Trim:{d:'M4 12H10M14 12H20M12 4V20',tip:'Tap the piece of line to remove'},
};
const SHELF={Furniture:'furniture',People:'people',Door:'door',Window:'window'},shelfOf=()=>lib&&!lib.done&&({people:'People',door:'Door',window:'Window'}[lib.kind]||'Furniture');   // tools that open the library
const isTwo=()=>TOOLS[tool].two||(tool==='Centre line'&&chip[tool]===1),ch=(t=tool)=>chip[t]||0;
const RAIL=['Select','Wall','Door','Window','Furniture'],EXTRA=['Room','Line','Centre line','Dimension','Grid','Section','Text'];
const GROUPS=[['Build',['Wall','Room','Door','Window','Column','Stairs','Furniture','People']],['Lines',['Line','Centre line','Offset','Trim','Explode']],['Annotate',['Dimension','Grid','Section','Text']]];
const icon=t=>`<svg viewBox="0 0 24 24" aria-hidden="true">${t.d?`<path d="${t.d}"/>`:''}${t.b?`<path class="b" d="${t.b}"/>`:''}</svg>`;
const toolBtn=(n,extra)=>`<button class="tool ${extra?'extra':''}" data-a="tool" data-t="${n}" aria-pressed="${shelfOf()?n===shelfOf():tool===n}">${icon(TOOLS[n])}${n}</button>`;
function rail(){
  const order=['Select','Wall','Room','Door','Window','Furniture',...EXTRA.slice(1)],shown=tiny.matches?RAIL:order;
  $('#rail').innerHTML=order.map(n=>toolBtn(n,!RAIL.includes(n))).join('')+`<button class="tool" data-a="more" aria-pressed="${!shown.includes(tool)||shelfOf()==='People'}">${icon({b:'M3.5 12H6.5M10.5 12H13.5M17.5 12H20.5'})}More</button>`;
}
function add(i,keep){
  const o={id:G.uid(),...i};edit(()=>{plan.items.push(o);if(keep!==false)select({kind:'item',item:o.id},true)});return o;
}
function twoPoint(a,b){
  draft=mark=null;if(Math.hypot(a[0]-b[0],a[1]-b[1])<.03){render();return}
  if(tool==='Wall')add({type:'wall',a,b,thick:[.1,.15,.23][ch()],openings:[]});
  else if(tool==='Line')add({type:'line',a,b,style:['thin','thick','dashed'][ch()]});
  else if(tool==='Centre line')add({type:'line',a,b,style:'centre'});
  else if(tool==='Dimension')add({type:'dim',a,b});
  else{const n=plan.items.filter(i=>i.type==='section').length;add({type:'section',a,b,label:String.fromCharCode(65+n%26),flip:false})}
}
// The wall under a point: a room wall or a free wall.
function wallAt(p,reach=Math.max(26/cam.k,.12)){
  let best=null,bd=reach;
  for(const h of G.hosts(plan))for(let w=0;w<(h.pts?h.pts.length:1);w++){
    const e=G.hostEdge(h,{wall:w}),t=G.hostThick(h,plan,{wall:w})/2,q=c=>[c[0]+e.out[0]*t,c[1]+e.out[1]*t],d=G.segDist(p,q(e.a),q(e.b));
    if(d<bd){bd=d;best={h,w,e,t,s:(p[0]-e.a[0])*e.u[0]+(p[1]-e.a[1])*e.u[1]}}
  }
  return best;
}
function putOpening(h,wall,type,at,style=pickd[type==='door'?'Door':'Window']){
  edit(()=>{
    const d=(type==='door'?PM.lib.DOORS:PM.lib.WINDOWS)[style],L=G.hostEdge(h,{wall}).len,w=Math.min(d.w,L*.9);
    const o={id:G.uid(),type,...(h.pts?{wall}:{}),style,pos:at==null?(L-w)/2:at-w/2,width:w,height:d.h||2.1,sill:d.sill||0,right:false,outward:false};
    G.forgetParts(plan,h,wall);h.openings.push(o);G.fitOpening(h,o);select({kind:'opening',[h.pts?'room':'item']:h.id,id:o.id},true);
  });
}
// Stands a piece with its back against the nearest wall, when it is one that belongs there.
function againstWall(i,reach){
  if(!PM.lib.WALL.has(i.piece))return false;let best=null;
  for(const r of plan.rooms)if(G.inside(i.p,r.pts)||r.pts.some((c,k)=>G.segDist(i.p,c,r.pts[(k+1)%r.pts.length])<.4))r.pts.forEach((_,w)=>{
    const e=G.edge(r,w),s=(i.p[0]-e.a[0])*e.u[0]+(i.p[1]-e.a[1])*e.u[1],d=-((i.p[0]-e.a[0])*e.out[0]+(i.p[1]-e.a[1])*e.out[1]);
    if(s>-.2&&s<e.len+.2&&d>-.4&&d<i.l/2+reach&&(!best||d<best.d))best={e,s,d};
  });
  if(!best)return false;const{e}=best,h=i.w/2,s=e.len<i.w?e.len/2:Math.max(h,Math.min(e.len-h,best.s)),k=i.l/2+.01;
  i.p=[e.a[0]+e.u[0]*s-e.out[0]*k,e.a[1]+e.u[1]*s-e.out[1]*k];i.rot=Math.round((Math.atan2(e.out[0],-e.out[1])*180/Math.PI+360)%360*10)/10%360;return true;
}
function centreLine(h,w){                               // replaces shorter centre lines on the same run
  const[a,b]=G.centreRun(plan,h,w),l=Math.hypot(b[0]-a[0],b[1]-a[1]);
  edit(()=>{plan.items=plan.items.filter(i=>!(i.type==='line'&&i.style==='centre'&&G.segDist(i.a,a,b)<.01&&G.segDist(i.b,a,b)<.01));const o={id:G.uid(),type:'line',style:'centre',a,b};plan.items.push(o);select({kind:'item',item:o.id},true)});
}
function lineAt(p,own){                                 // nearest line to a point; own: only lines that can be edited
  let best=null,bd=24/cam.k;const t=(a,b,i)=>{const d=G.segDist(p,a,b);if(d<bd){bd=d;best={a,b,i}}};
  for(const i of plan.items)if(i.type==='wall'||i.type==='line')t(i.a,i.b,i);
  if(!own)for(const r of plan.rooms)r.pts.forEach((c,k)=>t(c,r.pts[(k+1)%r.pts.length]));
  return best;
}
// The piece, turned and sized for a space: back to the nearest wall, real size, and made to
// measure only where such furniture really is (sofas, wardrobes, counters, tables).
function fitPiece(key,area,turn=0){
  const[dw,dl]=G.PIECES[key],c=[(area[0]+area[2])/2,(area[1]+area[3])/2],W=area[2]-area[0],D=area[3]-area[1],any=W<.05,i={type:'furniture',piece:key,p:c,w:dw,l:dl,rot:0};
  if(!any&&!PM.lib.WALL.has(key)&&(W<D)!==(dw<dl))i.rot=90;
  const wall={...i,p:[...c]},held=againstWall(wall,Math.max(.5,(any?.45:Math.min(W,D)/2+.35)));if(held)i.rot=wall.rot;
  i.rot=(i.rot+turn)%360;const flat=Math.abs(Math.sin(i.rot*Math.PI/180))<.5,aw=flat?W:D,al=flat?D:W;
  if(!any&&PM.lib.FLEX.has(key)){const f=PM.lib.foot(key,dw,dl),ex=f[2]-f[0]-dw,ey=f[3]-f[1]-dl;i.w=Math.round(Math.max(dw*.6,Math.min(dw*1.9,aw-ex))*100)/100;if(al-ey<dl)i.l=Math.round(Math.max(dl*.85,al-ey)*100)/100}
  if(held&&!turn)againstWall(i,Math.max(.5,Math.min(W,D)/2+.35));
  const f=PM.lib.foot(key,i.w,i.l),fits=any||(f[2]-f[0]<=aw+.03&&f[3]-f[1]<=al+.03);
  greet(i);return{i,fits,need:[f[2]-f[0],f[3]-f[1]]};
}
// New furniture comes with somebody using it. A double tap sends them away or brings them back.
function greet(i){const u=PM.lib.users(i);if(u.length)i.who=u[plan.items.filter(x=>x.who).length%u.length]}
function visitor(id){
  const i=plan.items.find(x=>x.id===id);if(i?.type!=='furniture')return;const u=PM.lib.users(i);if(!u.length){toast(PM.lib.FOLK[i.piece]?'Use Delete to remove this person.':'Nobody uses this piece.');return}
  edit(()=>{own(i);if(i.who)delete i.who;else greet(i)});toast(plan.items.find(x=>x.id===id).who?'Person added.':'Person removed. Double-tap again to bring one back.');
}
let tapped={t:0};
const twice=h=>{const now=Date.now(),id=h?.kind==='item'?h.item:null,yes=id&&tapped.id===id&&now-tapped.t<420;tapped=yes?{t:0}:{t:now,id};return yes};
const placedOne=()=>{mark=null;tool='Select';render()};       // one tap places one thing, so a stray tap never adds another
function placeAt(p){
  mark=null;
  if(tool==='Centre line'){
    const w=wallAt(p);if(!w){toast('Tap on a wall to run a centre line through it.');return}
    centreLine(w.h,w.w);
  }else if(tool==='Grid'){
    const ax=ch()===1?'h':'v',k=ax==='v'?0:1,near=G.gridFromWalls(plan).filter(g=>g.axis===ax&&Math.abs(g.at-p[k])<18/cam.k)[0];add({type:'grid',axis:ax,at:near?near.at:p[k]});
  }else if(tool==='Text'){focusText=true;tool='Select';add({type:'text',p,s:ch('Text')?'+0.00':'Note',level:!!ch('Text')})}
  else if(tool==='Column'){const w=[.23,.3,.45][ch()];add({type:'column',p:snap(p),w,l:w,rot:0});placedOne()}
  else if(tool==='Stairs'){add({type:'stairs',p,w:1,l:3,rot:0,steps:12});placedOne()}
  else if(tool==='Offset'){
    const l=lineAt(p);if(!l){toast('Tap close to a line or wall.');return}
    const o=G.offset(l.i||{type:'line',style:'thin',a:l.a,b:l.b},p,[.1,.23,.5,1][ch()]);delete o.id;add(o);
  }else if(tool==='Explode'){
    begin();const x=G.explode(plan,p,28/cam.k);if(!x){before=null;toast('Nothing is joined here. Tap on a red dot or on the wall between two rooms.');return}
    if(x.rooms)select({kind:'room',room:x.rooms[1].id},true);commit();toast(x.rooms?`${x.rooms[0].name} and ${x.rooms[1].name} are separate now.`:'Detached. Tap Select, then drag a point to pull it away.');
  }else if(tool==='Trim'){
    const l=lineAt(p,true);if(!l){toast('Tap a line that you drew.');return}
    if(l.i.openings?.length){toast('Delete the doors and windows in this wall first.');return}
    const k=G.trim(plan,l.i,p);if(!k){toast('Nothing crosses this line, so there is nothing to trim to.');return}
    edit(()=>{plan.items=plan.items.filter(i=>i!==l.i).concat(k);select(null,true)});
  }
}

// ---- Values that the laser or the keyboard can fill ----
const num=(o,k)=>({get:()=>({v:o()[k]}),set:v=>{o()[k]=v}});
const spot=()=>{const o=opening(),h=host(),w=o.wall||0,q=G.parts(plan,h,w);return{h,w,q,k:q.ops.findIndex(x=>x.o===o)}};
const beside=d=>({get:()=>{const{q,k}=spot();return{v:q.parts[k+d].v,guess:q.parts[k+d].m==null}},set:v=>{const{h,w,k}=spot();G.setPart(plan,h,w,k+d,v);fix(h.pts?h:null)}});
function setThick(v){
  const r=room(),p=G.partner(plan,r,sel.i);for(const w of[r.walls[sel.i],p?.room.walls[p.i]])if(w)v?w.thick=v:delete w.thick;fix(r);
}
const fld=f=>{
  if(f.startsWith('piece:')){const k=+f.slice(6);return{get:()=>{const p=G.parts(plan,host(),sel.i||0).parts[k];return{v:p.v,guess:p.m==null}},set:v=>{const h=host();G.setPart(plan,h,sel.i||0,k,v);fix(h.pts?h:null)}}}
  if(f.startsWith('out:')){const k=f.slice(4);return{get:()=>({v:plan.checks[k]}),set:v=>{plan.checks[k]=v}}}
  return FIELDS[f];
};
const FIELDS={
  len:{get:()=>{const w=room().walls[sel.i];return{v:G.wallLength(room(),sel.i),guess:!w.len}},set:v=>{const w=room().walls[sel.i];w.len=v;delete w.sum;fix(room())}},
  wthick:{get:()=>({v:room().walls[sel.i].thick||plan.wall}),set:v=>setThick(v)},
  height:num(room,'height'),
  diag:{get:()=>{const r=room(),d=r.diags[sel.i];return{v:d.len||Math.hypot(r.pts[d.a][0]-r.pts[d.b][0],r.pts[d.a][1]-r.pts[d.b][1]),guess:!d.len}},set:v=>{room().diags[sel.i].len=v;fix(room())}},
  before:beside(0),after:beside(1),width:num(opening,'width'),oheight:num(opening,'height'),sill:num(opening,'sill'),
  ilen:{get:()=>{const i=item();return{v:Math.hypot(i.a[0]-i.b[0],i.a[1]-i.b[1])}},set:v=>{const i=item(),l=Math.hypot(i.a[0]-i.b[0],i.a[1]-i.b[1]);G.moveEnds(plan,i,['b'],(i.b[0]-i.a[0])*(v/l-1),(i.b[1]-i.a[1])*(v/l-1));(i.openings||[]).forEach(o=>G.fitOpening(i,o));fix()}},
  ithick:num(item,'thick'),ih:{get:()=>{const i=item();return{v:PM.lib.heightOf(i)*(i.tall||1)}},set:v=>{const i=item();i.tall=Math.max(.2,Math.min(5,v/PM.lib.heightOf(i)))}},iw:num(item,'w'),il:num(item,'l'),
};
const LIMIT={ithick:[.01,2],wthick:[.01,2],iw:[.05,50],il:[.05,50]};
function setValue(v){
  const [lo,hi]=LIMIT[field]||[/^(before|after|sill|piece.*)$/.test(field)?0:.001,200];
  if(!(v>=lo&&v<=hi)){toast(`Enter a length from ${fmt(lo)} to ${fmt(hi)}.`);return}
  const f=field,r=room(),s=sel,old=new Set(G.issues(plan).map(b=>b.key)),re=again;begin();own(item());fld(f).set(v);
  if(s.kind==='opening'){
    const o=opening(),w=o.width;G.fitOpening(host(),o);
    if(f==='width'){if(w>o.width+.001)toast('Limited to the length of this wall.');fix(r||null)}
    field={before:'width',width:'after',after:'oheight',oheight:o.type==='window'?'sill':null,sill:null}[f];
  }else if(f.startsWith('piece:')){
    const n=G.parts(plan,host(),s.i||0).parts.findIndex(p=>p.m==null);field=n<0?null:'piece:'+n;
  }else if(f==='wthick')field=r.walls[s.i].len?null:'len';
  else if(s.kind==='wall'){
    shot={room:r.id,i:s.i};clearTimeout(shotTimer);shotTimer=setTimeout(()=>{shot=null;redraw()},450);
    const n=G.nextUnmeasured(r,s.i);
    if(re)select({kind:'check'},true);
    else if(n>=0)select({kind:'wall',room:r.id,i:n},true);
    else{select({kind:'room',room:r.id},true);toast(`${r.name} measured: ${fmtA(G.area(r.pts))}`)}
    if(G.crosses(r.pts))toast('Two walls now cross. Check the last measurement, or press Undo.');
  }else if(s.kind==='diag')select({kind:'room',room:r.id},true);
  else if(f==='iw')field='il';
  else if(f!=='ilen')field=null;
  typing=false;commit();keepVisible();
  const now=bad.find(b=>!old.has(b.key));if(now)toast('This does not fit the other measurements. Tap the red button to check it.');
}
const box=r=>r.pts.length===4&&r.walls.every(w=>w.axis);
function onReading({mode,parts,result}){
  if(navigator.userActivation?.hasBeenActive!==false)navigator.vibrate?.(30);
  readings.unshift({t:Date.now(),mode,v:result});readings.length=Math.min(readings.length,30);
  if(dlg.open&&calc){calcReading(mode,result);return}
  if(atHome()){toast(fmt(result)+' received. Open a project first, then measure again.');return}
  if(dlg.open||draft||held){toast(fmt(result)+' received. Finish this step first, then measure again.');return}
  if(mode===1){toast(`Angle ${result.toFixed(1)}° received. Open Site calculator to use an angle.`);return}
  if(mode===3||mode===4){                              // area and volume carry the separate readings
    const[a,b,h]=parts;if(!(a>0&&b>0))return;
    begin();let r=room();
    if(r&&box(r)&&r.walls.every(w=>!w.len)){r.walls[0].len=r.walls[2].len=a;r.walls[1].len=r.walls[3].len=b;fix(r)}
    else{r=addRoom([[0,0],[a,0],[a,b],[0,b]],true);r.walls.forEach((w,i)=>{w.len=i%2?b:a})}
    if(mode===4&&h>0)r.height=h;
    tool='Select';select({kind:'room',room:r.id},true);commit();fit();toast(`${r.name} added: ${fmt(a)} by ${fmt(b)}`);return;
  }
  if(!sel||!field||!exists()){toast(fmt(result)+' received. Select a wall to use it.');return}
  setValue(result);
}

// ---- Editing ----
function roomName(){let i=plan.rooms.length+1;while(plan.rooms.some(r=>r.name==='Room '+i))i++;return'Room '+i}
function addRoom(pts,place){
  const r=G.makeRoom(pts,roomName());
  if(place){const b=G.bounds(plan);if(b)G.move(r,b[2]-r.pts[0][0],b[1]+plan.wall-r.pts[0][1])}
  else{const[dx,dy]=G.snapRoom(r,plan,.25);G.move(r,dx,dy)}
  plan.rooms.push(r);joined(G.joinRoom(plan,r),r);return r;
}
function joined(list,r){if(list.length){fix(r);toast(`Joined to ${list.map(x=>x.name).join(' and ')}. They share one wall now.`)}}
function finishRoom(pts){
  const ready=tool==='Room'&&ch()===3;draft=null;tool='Select';
  if(Math.abs(G.area(pts))<.05){toast('That room is too small. Draw it a little bigger.');render();return}
  if(G.crosses(pts)){toast('The walls cross each other. Draw the corners in order around the room.');render();return}
  begin();
  if(ready){
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),W=Math.max(...xs)-Math.min(...xs);const r=addRoom(pts),T=PM.layout.TYPES[pickd.Room];let n=2,name=T[0];while(plan.rooms.some(x=>x!==r&&x.name===name))name=T[0]+' '+n++;
    r.name=name;r.openings=PM.layout.openings(pickd.Room,W);for(const o of r.openings)if(G.partner(plan,r,o.wall)&&G.along(plan,r,o.wall).length>1)r.openings=r.openings.filter(x=>x!==o);for(const o of r.openings)G.fitOpening(r,o);
    r.layout={type:pickd.Room,v:0};select({kind:'room',room:r.id},true);commit();keepVisible();toast('Real furniture sizes, fitted to this room. Measure the walls and it adjusts.');return;
  }
  const r=addRoom(pts);select({kind:'wall',room:r.id,i:0},true);commit();keepVisible();
}
// Turns one loose stroke into straight walls and clean corners.
function tidy(path){
  const size=Math.max(...[0,1].map(k=>Math.max(...path.map(p=>p[k]))-Math.min(...path.map(p=>p[k])))),eps=Math.max(.1,size*.055);
  const thin=p=>{if(p.length<3)return p;let m=0,k=0;for(let i=1;i<p.length-1;i++){const d=G.segDist(p[i],p[0],p.at(-1));if(d>m){m=d;k=i}}return m>eps?[...thin(p.slice(0,k+1)).slice(0,-1),...thin(p.slice(k))]:[p[0],p.at(-1)]};
  let far=0;path.forEach((p,i)=>{if(Math.hypot(p[0]-path[0][0],p[1]-path[0][1])>Math.hypot(path[far][0]-path[0][0],path[far][1]-path[0][1]))far=i});
  let q=[...thin(path.slice(0,far+1)).slice(0,-1),...thin([...path.slice(far),path[0]]).slice(0,-1)];
  for(let turn=0;turn<6;turn++){
    const n=q.length;if(n<3)return null;const ax=q.map((a,i)=>{const b=q[(i+1)%n],x=Math.abs(b[0]-a[0]),y=Math.abs(b[1]-a[1]);return y<x*.45?'h':x<y*.45?'v':null}),len=q.map((a,i)=>Math.hypot(a[0]-q[(i+1)%n][0],a[1]-q[(i+1)%n][1]));
    let cut=len.findIndex(l=>l<Math.max(.25,size*.07));if(cut<0)cut=ax.findIndex((a,i)=>a&&a===ax[(i+1)%n])>=0?(ax.findIndex((a,i)=>a&&a===ax[(i+1)%n])+1)%n:-1;
    if(cut>=0&&n>3){q=q.filter((_,i)=>i!==cut);continue}
    for(let k=0;k<80;k++)ax.forEach((a,i)=>{if(!a)return;const j=(i+1)%n,c=a==='h'?1:0,m=(q[i][c]+q[j][c])/2;q[i]=[...q[i]];q[j]=[...q[j]];q[i][c]=q[j][c]=m});break;
  }
  return q;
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
  opening:e=>{const r=plan.rooms.find(x=>x.id===e.dataset.h);select({kind:'opening',...(r?{room:r.id}:{item:sel.item}),id:e.dataset.id})},
  diag:e=>select({kind:'diag',room:sel.room,i:+e.dataset.i}),
  close:()=>select(null),
  toroom:()=>select({kind:'room',room:sel.room}),
  towall:()=>select(room()?{kind:'wall',room:sel.room,i:opening().wall}:{kind:'item',item:sel.item}),
  measure:()=>{const n=G.nextUnmeasured(room(),-1);select({kind:'wall',room:sel.room,i:Math.max(n,0)})},
  clear:()=>edit(()=>{const w=room().walls[sel.i];w.len=null;delete w.sum;delete w.parts;fix(room());field='len'}),
  thick:e=>{const v=+e.dataset.v;edit(()=>{if(room())setThick(v||0);else item().thick=v})},
  centre:()=>centreLine(host(),sel.i||0),
  separate:()=>{const n=room().name;edit(()=>G.separate(plan,sel.room));toast(n+' is separate now. Drag it to move it alone.')},
  detach:()=>{edit(()=>{const i=item();i.fa=i.fb=true});toast('Both ends are detached. Drag a point to move it alone.')},
  check:()=>{setTool('Select');select({kind:'check'})},
  remeasure:e=>{if(e.dataset.item)select({kind:'item',item:e.dataset.item});else{select({kind:'wall',room:e.dataset.room,i:+e.dataset.i},true);again=true;render()}focusSel()},
  okay:e=>edit(()=>{plan.okay.push(e.dataset.k)}),
  outclear:e=>edit(()=>{delete plan.checks[e.dataset.k]}),
  corner:()=>{const r=room(),i=sel.i;openCalc('corner',deg=>{edit(()=>{r.angles=r.angles.filter(g=>g.v!==i);if(Math.abs(deg-90)>.25){r.angles.push({v:i,deg});r.walls[i].axis=null}fix(r)});toast(`Corner set to ${deg.toFixed(1)}°.`)})},
  square:()=>edit(()=>{const r=room(),i=sel.i,u=G.edge(r,i).u;r.angles=r.angles.filter(g=>g.v!==i);r.walls[i].axis=Math.abs(u[0])>Math.abs(u[1])?'h':'v';fix(r)}),
  calc:()=>calcList(),
  door:()=>putOpening(host(),sel.i||0,'door'),window:()=>putOpening(host(),sel.i||0,'window'),
  hinge:()=>edit(()=>{opening().right=!opening().right}),swing:()=>edit(()=>{opening().outward=!opening().outward}),
  delopening:()=>edit(()=>{const h=host(),o=opening();G.forgetParts(plan,h,o.wall||0);h.openings=h.openings.filter(x=>x!==o);select(h.pts?{kind:'wall',room:h.id,i:o.wall}:{kind:'item',item:h.id},true)}),
  deldiag:()=>edit(()=>{const r=room();r.diags.splice(sel.i,1);fix(r);select({kind:'room',room:r.id},true)}),
  delroom:()=>{const n=room().name;edit(()=>{G.separate(plan,sel.room);plan.items=plan.items.filter(i=>i.lay!==sel.room);plan.rooms=plan.rooms.filter(r=>r.id!==sel.room);select(null,true)});toast(n+' deleted. Press Undo to bring it back.')},
  delitem:()=>{edit(()=>{own(item());plan.items=plan.items.filter(i=>i.id!==sel.item);select(null,true)});toast('Deleted. Press Undo to bring it back.')},
  delgrid:()=>edit(()=>{plan.items=plan.items.filter(i=>i.type!=='grid');select(null,true)}),
  visit:()=>visitor(sel.item),other:()=>edit(()=>{const i=item(),u=PM.lib.users(i);own(i);i.who=u[(u.indexOf(i.who)+1)%u.length]}),
  rotate:()=>edit(()=>{const i=item();own(i);i.rot=((i.rot||0)+90)%360}),turn:()=>edit(()=>{const i=item();own(i);i.rot=((i.rot||0)+15)%360}),
  flip:()=>edit(()=>{item().flip=!item().flip}),
  pickdiag:()=>{tool='Select';pick=[];field=null;render()},
  tool:e=>{const t=e.dataset.t;if(dlg.open)dlg.close();if(e.dataset.c)chip[t]=+e.dataset.c;if(SHELF[t]){if(shelfOf()===t)closeLib();else openLib(SHELF[t]);return}setTool(t)},
  libclose:()=>closeLib(),details:()=>{closeLib()},copy:()=>copyItem(),front:()=>seeFront(),
  ready:()=>openLib('room'),furnish:()=>{const r=room();openLib('room',k=>edit(()=>{for(const i of plan.items)if(i.lay===r.id)i.lay=r.id;r.layout={type:k,v:0};if(/^Room \d+$/.test(r.name))r.name=PM.layout.TYPES[k][0]}),r.layout?.type)},
  nextlay:()=>{                                          // the next one that really looks different
    const r=room(),look=v=>{r.layout.v=v;PM.layout.apply(plan,r);return JSON.stringify(plan.items.filter(i=>i.lay===r.id).map(i=>[i.piece,Math.round(i.p[0]*5),Math.round(i.p[1]*5),i.rot]))},v0=r.layout.v;begin();const was=look(v0);let v=v0;
    for(let k=1;k<12;k++){v=(v0+k)%12;if(look(v)!==was)break}look(v);laid.set(r.id,layKey(r));commit();
  },nolay:()=>edit(()=>{const r=room();plan.items=plan.items.filter(i=>i.lay!==r.id);delete r.layout}),
  units:()=>{const u=['cm','m','mm','ft'];edit(()=>{plan.unit=u[(u.indexOf(plan.unit)+1)%4]});toast({cm:'Centimetres',m:'Metres',mm:'Millimetres',ft:'Feet and inches'}[plan.unit]);if(lib)libLook()},
  swap:()=>{const o=opening(),i=item();openLib(o?o.type:'furniture',k=>edit(()=>{
    if(o){const T=o.type==='door'?PM.lib.DOORS:PM.lib.WINDOWS,was=T[o.style],d=T[k];o.style=k;if(Math.abs(o.width-was.w)<.001){const c=o.pos+o.width/2;o.width=d.w;o.pos=c-d.w/2;G.forgetParts(plan,host(),o.wall||0)}if(Math.abs(o.height-(was.h||2.1))<.001)o.height=d.h||2.1;if(Math.abs(o.sill-(was.sill||0))<.001)o.sill=d.sill||0;G.fitOpening(host(),o)}
    else{own(i);i.piece=k;delete i.tall;const had=i.who;delete i.who;[i.w,i.l]=G.PIECES[k];againstWall(i,.3);if(had)greet(i)}}),(o||i).style||i?.piece)},
  mode3:()=>setMode(mode==='2d'?(small.matches?'3d':'both'):'2d'),more:()=>show(`<div class="head"><h2>Tools</h2><button class="link" data-d="close">Close</button></div><div class="row"><button data-d="calc">Site calculator</button><button data-d="check">Check plan</button></div>${GROUPS.map(([h,l])=>`<h3>${h}</h3><div class="grid4">${l.map(n=>toolBtn(n)).join('')}</div>`).join('')}`),
  chip:e=>{const i=+e.dataset.i;
    if(tool==='Grid'&&i===2){const g=G.gridFromWalls(plan);if(!g.length){toast('Draw a room first. The grid follows its walls.');return}edit(()=>{plan.items=plan.items.filter(x=>x.type!=='grid').concat(g)});setTool('Select');fit();return}
    chip[tool]=i;draft=null;render()},
  cancel:()=>{if(space1){space1=null;draft=null;render()}else if(draft){draft=null;render()}else{pick=null;setTool('Select')}},
  back:()=>{draft.pts.pop();if(!draft.pts.length)draft=null;render()},
  finish:()=>finishRoom(draft.pts),
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&ACTIONS[b.dataset.a]&&!(b.closest('.acts')&&(!sel||!exists())))ACTIONS[b.dataset.a](b)});
panel.addEventListener('change',e=>{
  const t=e.target,v=t.value.trim();
  if(t.dataset.show){edit(()=>{plan.show[t.dataset.show]=t.checked});return}
  if(t.id==='rname'){if(v)edit(()=>{room().name=v.slice(0,60)});else render()}
  if(t.id==='itext'){if(v)edit(()=>{item().s=v.slice(0,60)});else render()}
  if(t.id==='ilabel'){if(v)edit(()=>{item().label=v.slice(0,3)});else render()}
  if(t.id==='istyle')edit(()=>{item().style=v});
  if(t.id==='isteps'){const n=Math.round(+v);if(n>=1&&n<=60)edit(()=>{item().steps=n});else{toast('Enter from 1 to 60 steps.');render()}}
  if(t.id==='unit')edit(()=>{plan.unit=v});
  if(t.id==='thick'){const m=G.parse(v,plan.unit);if(m>=.01&&m<=2)edit(()=>{plan.wall=m;fix()});else{toast('Enter a wall thickness, for example '+fmt(.15)+'.');render()}}
});
panel.addEventListener('submit',e=>{e.preventDefault();const v=G.parse(e.target.elements.v.value,plan.unit);if(Number.isFinite(v))setValue(v);else toast('Enter a length, for example '+fmt(3.45)+'.')});

// ---- Side panel ----
function meas(f,label,big,hint=true){
  const live=field===f,{v,guess}=fld(f).get(),none=v==null,s=none?'Not measured':(guess?'≈ ':'')+fmt(v),c=`meas ${live?'live':''} ${big?'big':''} ${s.length>8?'long':''}`;
  if(live&&typing)return`<form class="${c}"><label class="cap" for="v">${label}</label><div class="in"><input id="v" name="v" autocomplete="off" inputmode="${plan.unit==='ft'?'text':'decimal'}" value="${none?'':esc(fmt(v).replace(/ [cm]?m$/,''))}"><button class="pri">Set</button></div></form>`;
  return`<div class="${c}"><div class="cap">${label}</div><div class="in"><button class="val ${guess||none?'guess':''}" data-a="live" data-f="${f}" aria-pressed="${live}">${s}</button><button class="out" data-a="type" data-f="${f}">Type</button></div>${live&&hint?`<p class="hint">${link==='on'?'Press the laser button to set this.':'Connect the laser to set this, or type it.'}</p>`:''}</div>`;
}
const head=(t,a='close',l='Close')=>`<div class="head"><h2>${t}</h2><button class="link" data-a="${a}">${l}</button></div>`;
const li=(a,attr,l,r)=>`<li><button class="item" data-a="${a}" ${attr}><span>${l}</span><span>${r}</span></button></li>`;
const fact=(l,r)=>`<li><div class="item"><span>${l}</span><span>${r}</span></div></li>`;
const addOpen='<button data-a="door">Add door</button><button data-a="window">Add window</button>';
const thickRow=v=>`<div class="chips3" role="group" aria-label="Common wall thicknesses">${[.1,.15,.2,.23,.3].map(t=>`<button data-a="thick" data-v="${t}" aria-pressed="${Math.abs(v-t)<.0005}">${fmt(t).replace(/ [cm]?m$/,'')}</button>`).join('')}</div>`;
const pieces=(h,w)=>{                                   // the wall broken at each door and window
  const q=G.parts(plan,h,w);if(!q.ops.length)return'';
  return`<div class="sec"><h3>Between the openings</h3>${q.parts.map((p,k)=>meas('piece:'+k,k===0?'From the left corner':k===q.ops.length?'To the right corner':'Between the openings')+(q.ops[k]?`<div class="gap">${li2(q.ops[k])}</div>`:'')).join('')}</div>`;
};
const li2=x=>`<button class="item" data-a="opening" data-id="${esc(x.o.id)}" data-h="${esc(x.h.id)}"><span>${x.o.type==='door'?'Door':'Window'}</span><span>${fmt(x.o.width)} wide</span></button>`;
const alerts=l=>l.map(b=>`<p class="warn">${esc(b.text)}</p>`).join('');
const card=(k,kind,label)=>`<div class="card">${pic(k,kind)}<div><strong>${kind==='furniture'?PM.lib.ITEMS.get(k).group:(kind==='door'?PM.lib.DOORS:PM.lib.WINDOWS)[k].name}</strong><button data-a="swap">${label}</button></div></div>`;
const layers=()=>`<div class="sec layers"><h3>Show on the drawing</h3>${[['shade','Shadows'],['centre','Centre lines'],['dims','Grid and dimensions'],['furniture','Furniture'],['contours','Site contours']].map(([k,n])=>`<label>${n}<input type="checkbox" data-show="${k}" ${plan.show[k]?'checked':''}></label>`).join('')}</div>`;
function checkHTML(){
  const wallName=w=>{if(w.item)return'inside wall';const r=plan.rooms.find(x=>x.id===w.room);return`${esc(r.name)}, wall ${w.i+1}`},out=G.outside(plan),todo=plan.rooms.map(r=>[r,r.walls.filter(w=>!w.len).length]).filter(x=>x[1]);
  return head('Check plan')+(bad.length?bad.map(b=>`<div class="issue"><p class="warn">${esc(b.text)}</p><div class="col">${b.walls.slice(0,4).map(w=>`<button class="pri" data-a="remeasure" ${w.item?`data-item="${esc(w.item)}"`:`data-room="${esc(w.room)}" data-i="${w.i}"`}>Measure ${wallName(w)} again</button>`).join('')}<button data-a="okay" data-k="${esc(b.key)}">It is correct as it is</button></div></div>`).join(''):`<p>${plan.rooms.length?'Everything measured so far fits together.':'Draw and measure a room first.'}</p>`)+
    (todo.length?`<div class="sec"><h3>Not measured yet</h3><ul class="list">${todo.map(([r,n])=>li('room',`data-id="${esc(r.id)}"`,esc(r.name),`${n} ${n===1?'wall':'walls'}`)).join('')}</ul></div>`:'')+
    (out.length?`<div class="sec"><h3>Prove it from outside</h3><p class="note">Measure the whole building from outside. If it matches, the rooms and the walls between them are right.</p>${out.map(o=>meas('out:'+o.key,esc(o.name[0].toUpperCase()+o.name.slice(1))+`, should be ${fmt(o.want)}`)+(o.len?`<p class="note">${Math.abs(o.len-o.want)<=.015?'Matches the plan.':`Differs by ${Math.round(Math.abs(o.len-o.want)*1000)} mm.`} <button class="link" data-a="outclear" data-k="${esc(o.key)}">Clear</button></p>`:'')).join('')}</div>`:'');
}
function planHTML(){
  const total=plan.rooms.reduce((s,x)=>s+G.area(x.pts),0);
  const set=`<div class="row"><div class="field"><label for="unit">Units</label><select id="unit"><option value="cm">Centimetres</option><option value="m">Metres</option><option value="mm">Millimetres</option><option value="ft">Feet and inches</option></select></div><div class="field"><label for="thick">All walls</label><input id="thick" value="${esc(fmt(plan.wall))}" autocomplete="off"></div></div>`;
  if(!plan.rooms.length&&!plan.items.length)return`<div class="head"><h2>Draw your first room</h2></div><p class="note">Sketch the rough shape. Each wall takes its true length when you measure it.</p><div class="row"><button class="pri" data-a="tool" data-t="Room" data-c="0">Rectangle</button><button data-a="tool" data-t="Room" data-c="1">Other shape</button></div>${set}<button data-a="calc">Site calculator</button>`;
  return`<div class="head"><h2>${plan.rooms.length} ${plan.rooms.length===1?'room':'rooms'}</h2><strong>${fmtA(total)}</strong></div>${plan.rooms.length?`<ul class="list">${plan.rooms.map((x,i)=>{const left=x.walls.filter(w=>!w.len).length;return li('room',`data-id="${esc(x.id)}"`,`<span class="no">${i+1}</span>${esc(x.name)}`,left?`${left} to measure`:fmtA(G.area(x.pts)))}).join('')}</ul>`:''}<div class="row"><button class="${bad.length?'red':''}" data-a="check">${bad.length?`${bad.length} to check`:'Check plan'}</button><button data-a="calc">Site calculator</button></div>${set}${layers()}`;
}
function itemHTML(){
  const i=item(),del='<button class="link del" data-a="delitem">Delete</button>',rot='<div class="row"><button data-a="rotate">Turn 90°</button><button data-a="turn">Turn 15°</button></div>',drag='<p class="note">Drag it on the plan to move it.</p>';
  if(i.type==='wall')return head('Wall')+meas('ilen','Length',true)+`<div class="row">${addOpen}</div>`+pieces(i,0)+meas('ithick','Thickness')+thickRow(i.thick)+`<div class="row"><button data-a="centre">Centre line</button><button data-a="detach">Detach ends</button></div>`+'<p class="note">Drag a red point to move one end. Drag the middle to move the wall.</p>'+del;
  if(i.type==='line')return head(i.style==='centre'?'Centre line':'Line')+meas('ilen','Length',true)+`<div class="field"><label for="istyle">Style</label><select id="istyle">${[['thin','Thin'],['thick','Thick'],['dashed','Dashed'],['centre','Centre line']].map(([v,n])=>`<option value="${v}" ${v===i.style?'selected':''}>${n}</option>`).join('')}</select></div><div class="row"><button data-a="detach">Detach ends</button></div>`+drag+del;
  if(i.type==='dim')return head('Dimension')+`<ul class="list">${fact('Length',fmt(Math.hypot(i.a[0]-i.b[0],i.a[1]-i.b[1])))}</ul>`+drag+del;
  if(i.type==='grid')return head('Grid line '+D.gridNames(plan).get(i.id))+'<p class="note">Drag it to move it. The letters and numbers stay in order.</p><div class="row"><button data-a="delgrid">Delete whole grid</button></div>'+del;
  if(i.type==='section')return head('Section '+esc(i.label))+`<div class="field"><label for="ilabel">Letter</label><input id="ilabel" maxlength="3" autocomplete="off" value="${esc(i.label)}"></div><div class="row"><button data-a="flip">Look the other way</button></div>`+del;
  if(i.type==='text')return head(i.level?'Level':'Text')+`<div class="field"><label for="itext">${i.level?'Height, for example +0.45':'Words on the plan'}</label><input id="itext" maxlength="60" autocomplete="off" value="${esc(i.s)}"></div>`+drag+del;
  return head(i.type==='furniture'?PM.lib.ITEMS.get(i.piece).name:i.type==='stairs'?'Stairs':'Column')+(i.type==='furniture'?card(i.piece,'furniture','Change piece'):'')+meas('iw','Width')+meas('il',i.type==='furniture'?'Depth':'Length')+(i.type==='furniture'&&!PM.lib.solids(i).some(s=>s.bill)?meas('ih','Height'):'')+(i.type==='stairs'?`<div class="field"><label for="isteps">Steps</label><input id="isteps" inputmode="numeric" autocomplete="off" value="${i.steps}"></div>`:'')+rot+(i.type==='furniture'&&PM.lib.users(i).length?`<div class="row"><button data-a="visit">${i.who?'Remove person':'Add person'}</button>${i.who&&PM.lib.users(i).length>1?'<button data-a="other">Another person</button>':''}</div>`:'')+'<p class="note">Drag it to move it. Drag a white corner to change its size.</p>'+del;
}
function panelHTML(){
  if(!exists()){return small.matches&&tool!=='Select'?'':planHTML()}
  const r=room(),wide=small.matches?'':layers();
  if(sel.kind==='check')return checkHTML();
  if(sel.kind==='item')return itemHTML()+wide;
  if(sel.kind==='wall'){
    const n=r.walls.length,w=r.walls[sel.i],next=G.nextUnmeasured(r,sel.i);
    return head(`${esc(r.name)}, wall ${sel.i+1} of ${n}`,'toroom','Room')+alerts(issuesOf('wall',sel.i))+meas('len','Length, inside the room',true)+
      `<div class="row">${addOpen}${small.matches?`<button class="pri" data-a="wall" data-i="${(sel.i+1)%n}">Next wall</button>`:''}</div>`+
      (small.matches?'':`<div class="row"><button class="pri" data-a="wall" data-i="${(sel.i+1)%n}">Next wall</button></div>`)+
      pieces(r,sel.i)+`<div class="sec">`+meas('wthick',w.thick?'Thickness, this wall only':'Thickness, same as all walls')+thickRow(w.thick||plan.wall)+(w.thick?'<button class="link" data-a="thick" data-v="0">Same as all walls</button>':'')+`</div><div class="sec"><ul class="list">${fact('Corner at the left end',G.cornerAngle(r,sel.i).toFixed(1)+'°')}</ul><div class="row"><button data-a="corner">Measure corner</button>${r.angles.some(g=>g.v===sel.i)||!w.axis?'<button data-a="square">Make straight</button>':'<button data-a="centre">Centre line</button>'}</div></div>`+(w.len?`<button class="link" data-a="clear">Clear this measurement</button>`:'')+wide;
  }
  if(sel.kind==='opening'){
    const o=opening(),d=o.type==='door';
    return head(d?'Door':'Window','towall','Wall')+card(o.style,o.type,'Change type')+meas('before',`Wall to the left${r?', seen from inside':''}`)+meas('width','Width')+meas('after','Wall to the right')+meas('oheight','Height')+(d?'':meas('sill','Sill height from the floor'))+
      (d&&!/^slid|slide4|opening|garage/.test(o.style)?`<div class="row">${PM.lib.DOORS[o.style].turn?'<button data-a="hinge">Other hinge</button>':''}<button data-a="swing">Other side</button></div>`:'')+`<p class="note">Drag it along the wall to move it.</p><button class="link del" data-a="delopening">Delete ${o.type}</button>`;
  }
  if(sel.kind==='diag')return head('Diagonal','toroom',esc(r.name))+meas('diag','Corner to corner',true)+`<p class="note">Once this is measured, the corners follow your measurements instead of staying square.</p><button class="link del" data-a="deldiag">Delete diagonal</button>`;
  const left=r.walls.filter(w=>!w.len).length,ly=r.pts.length===4?r.layout?`<div class="row"><button class="pri" data-a="nextlay">Next layout</button><button data-a="furnish">Change</button><button data-a="nolay">Empty</button></div>`:'<div class="row"><button data-a="furnish">Furnish this room</button></div>':'';
  return head(esc(r.name))+alerts(bad.filter(b=>b.walls.some(w=>w.room===r.id)))+
    `<div class="row"><button class="${left?'pri':''}" data-a="measure">${left?`Measure ${left} ${left===1?'wall':'walls'}`:'Check walls'}</button>${r.pts.length>3?'<button data-a="pickdiag">Add diagonal</button>':''}</div>`+ly+
    meas('height','Ceiling height')+
    `<div class="field"><label for="rname">Room name</label><input id="rname" list="names" maxlength="60" autocomplete="off" value="${esc(r.name)}"><datalist id="names">${NAMES.map(x=>`<option>${x}</option>`).join('')}</datalist></div>
    <ul class="list">${fact('Area',fmtA(G.area(r.pts)))}${fact('Perimeter',fmt(G.perimeter(r)))}${r.diags.map((d,i)=>li('diag',`data-i="${i}"`,`Diagonal ${d.a+1} to ${d.b+1}`,d.len?fmt(d.len):'Not measured')).join('')}</ul>
    ${G.group(plan,r.id).length>1?'<div class="row"><button data-a="separate">Separate this room</button></div><p class="note">Joined rooms move together. Drag a white point to move one corner.</p>':'<p class="note">Drag the room next to another and they join into one wall. Drag a white point to move one corner.</p>'}<button class="link del" data-a="delroom">Delete room</button>`+wide;
}

// ---- Drawing ----
function drawView(){
  draw3();
  const c=view.getContext('2d'),{width:w,height:h}=view.getBoundingClientRect(),z=Math.min(2.5,devicePixelRatio||1);if(!w||!h)return;
  if(view.width!==Math.round(w*z)||view.height!==Math.round(h*z)){view.width=Math.round(w*z);view.height=Math.round(h*z)}
  const m=cam.k*z;c.setTransform(m,0,0,m,-cam.x*m,-cam.y*m);
  D.paint(c,plan,[cam.x,cam.y,cam.x+w/cam.k,cam.y+h/cam.k],cam.k,ges?.type==='move'&&plan.show.shade?{shade:'flat'}:{});
  c.setTransform(z,0,0,z,0,0);c.lineCap='butt';
  const RED='#e0122d',line=(p,col,lw,dash=[],close)=>{c.beginPath();p.forEach((q,i)=>{const s=S(q);i?c.lineTo(...s):c.moveTo(...s)});if(close)c.closePath();c.strokeStyle=col;c.lineWidth=lw;c.setLineDash(dash);c.stroke();c.setLineDash([])};
  const dot=(p,r=5,f=RED,s='#fff')=>{c.beginPath();c.arc(...S(p),r,0,7);c.fillStyle=f;c.fill();c.strokeStyle=s;c.lineWidth=2;c.stroke()};
  const pill=(p,s,a=0)=>{c.save();c.translate(...p);c.rotate(a);c.font='bold 13px "Helvetica Neue",Helvetica,Arial,sans-serif';const t=c.measureText(s).width+14;c.fillStyle=RED;c.fillRect(-t/2,-10,t,20);c.fillStyle='#fff';c.textAlign='center';c.textBaseline='alphabetic';c.fillText(s,0,4.7);c.restore()};
  const beam=(a,b,s,n)=>{line([a,b],RED,3);dot(a);dot(b);const p=S(a),q=S(b);let t=Math.atan2(q[1]-p[1],q[0]-p[0]);while(t>Math.PI/2-.01)t-=Math.PI;while(t<-Math.PI/2-.01)t+=Math.PI;pill([(p[0]+q[0])/2-n[0]*19,(p[1]+q[1])/2-n[1]*19],s,t)};
  for(const r of plan.rooms)r.diags.forEach((d,i)=>{const on=sel?.kind==='diag'&&sel.room===r.id&&sel.i===i;line([r.pts[d.a],r.pts[d.b]],on?RED:'#777',on?2.5:1,[5,5])});
  const r=room(),i=item();
  for(const b of bad)for(const w of b.walls){
    const h=w.item?plan.items.find(x=>x.id===w.item):plan.rooms.find(x=>x.id===w.room);if(!h)continue;const e=G.hostEdge(h,{wall:w.i||0}),t=G.hostThick(h,plan,{wall:w.i||0})/2,m=S([(e.a[0]+e.b[0])/2+e.out[0]*t,(e.a[1]+e.b[1])/2+e.out[1]*t]);
    line([e.a,e.b],RED,4,[10,5]);c.beginPath();c.arc(...m,10,0,7);c.fillStyle=RED;c.fill();c.strokeStyle='#fff';c.lineWidth=2;c.stroke();c.fillStyle='#fff';c.font='bold 14px "Helvetica Neue",Helvetica,Arial,sans-serif';c.textAlign='center';c.fillText('!',m[0],m[1]+5);
  }
  if(sel?.kind==='room'&&r){line(r.pts,RED,1.5,[7,5],true);r.pts.forEach(p=>dot(p,6,'#fff',RED))}
  if(tool==='Explode'){
    for(const x of plan.items)if(x.type==='wall'||x.type==='line')for(const k of['a','b'])if(G.node(plan,x,k).length>1||G.restsOn(plan,x,k))dot(x[k],6);
    for(const j of plan.joins){const a=plan.rooms.find(x=>x.id===j.a),e=a&&G.edge(a,j.ai);if(e){const t=G.hostThick(a,plan,{wall:j.ai})/2;dot([(e.a[0]+e.b[0])/2+e.out[0]*t,(e.a[1]+e.b[1])/2+e.out[1]*t],8)}}
  }
  if(sel?.kind==='wall'&&r){const e=G.edge(r,sel.i);beam(e.a,e.b,(r.walls[sel.i].len?'':'≈ ')+fmt(G.wallLength(r,sel.i)),e.out)}
  if(sel?.kind==='opening'&&opening())line(G.openingShape(host(),opening(),G.hostThick(host(),plan,opening())).rect,RED,2.5,[],true);
  if(sel?.kind==='item'&&i){
    if(G.isSeg(i)){const e=G.hostEdge({pts:[i.a,i.b]},{wall:0});if(i.type==='wall'||i.type==='line')beam(i.a,i.b,fmt(e.len),e.out);else{line([i.a,i.b],RED,2);dot(i.a);dot(i.b)}}
    else if(G.isBox(i)){const b=G.boxPts(i);line(b,RED,2,[],true);if(!held){b.forEach(p=>dot(p,Math.min(i.w,i.l)*cam.k<44?4:6,'#fff',RED));const[m,h]=spinAt(i);line([m,h],RED,1.5);const q=S(h);dot(h,12,'#fff',RED);c.strokeStyle=RED;c.lineWidth=2;c.beginPath();c.arc(...q,5.5,.6,5.4);c.stroke();c.beginPath();c.moveTo(q[0]+1.5,q[1]-6);c.lineTo(q[0]+5.5,q[1]-3.2);c.lineTo(q[0]+6,q[1]-8);c.stroke()}if(ges?.g==='spin')pill(S(i.p),Math.round(i.rot)+'°');if(ges?.g?.startsWith('size:'))pill(S(i.p),`${fmt(i.w)} × ${fmt(i.l)}`)}
    else if(i.type==='grid'){const f=D.gridFrame(plan),q=74/cam.k;line(i.axis==='v'?[[i.at,f[1]-q+12/cam.k],[i.at,f[3]+30/cam.k]]:[[f[0]-q+12/cam.k,i.at],[f[2]+30/cam.k,i.at]],RED,2)}
    else{const p=S(i.p);c.strokeStyle=RED;c.lineWidth=2;c.beginPath();c.arc(...p,16,0,7);c.stroke()}
  }
  const moving=held?.item||(ges?.type==='move'&&ges.g==='item'||space3?.move?i:null);
  if(moving&&G.isBox(moving)&&(moving.type!=='furniture'||!PM.lib.FOLK[moving.piece])){   // how far it stands from the walls around it
    const R=plan.rooms.find(x=>G.inside(moving.p,x.pts)),b=G.boxPts(moving);
    if(R)b.forEach((p,k)=>{const n=b[(k+1)%4],m=[(p[0]+n[0])/2,(p[1]+n[1])/2],l=Math.hypot(m[0]-moving.p[0],m[1]-moving.p[1])||1,u=[(m[0]-moving.p[0])/l,(m[1]-moving.p[1])/l],d=toWall(R.pts,m,u);if(d>.02&&d<60){const e=[m[0]+u[0]*d,m[1]+u[1]*d],s=S(m),q=S(e);line([m,e],RED,1,[4,4]);if(d*cam.k>30)pill([(s[0]+q[0])/2,(s[1]+q[1])/2],fmt(d))}});
  }
  if(held?.item)line(G.boxPts(held.item),RED,2,[],true);
  if(held?.o)line(G.openingShape(held.h,held.o,G.hostThick(held.h,plan,held.o)).rect,RED,2.5,[],true);
  acts();
  if(mark){                                             // square: joins a point, cross: lands on a wall
    const m=S(mark),q=8;c.strokeStyle=RED;c.lineWidth=2.5;c.beginPath();if(mark.kind==='end')c.rect(m[0]-q,m[1]-q,2*q,2*q);else{c.moveTo(m[0]-q,m[1]-q);c.lineTo(m[0]+q,m[1]+q);c.moveTo(m[0]+q,m[1]-q);c.lineTo(m[0]-q,m[1]+q)}c.stroke();
  }
  if(shot){const q=plan.rooms.find(x=>x.id===shot.room);if(q){const e=G.edge(q,shot.i);line([e.a,e.b],RED,4)}}
  if(pick&&r)r.pts.forEach((p,k)=>dot(p,9,pick.includes(k)?RED:'#fff',pick.includes(k)?'#fff':'#000'));
  if(draft?.free)line(draft.free,'#000',3);
  else if(draft?.area){const q=draft.pts,a=S(q[0]),b=S(q[2]);c.fillStyle='#e0122d1c';c.fillRect(a[0],a[1],b[0]-a[0],b[1]-a[1]);line(q,RED,2,[7,5],true);pill([(a[0]+b[0])/2,(a[1]+b[1])/2],`${fmt(Math.abs(q[2][0]-q[0][0]))} × ${fmt(Math.abs(q[2][1]-q[0][1]))}`)}
  else if(draft?.two){const b=draft.b||draft.next;if(b){line([draft.a,b],RED,2.5);dot(b);const n=G.hostEdge({pts:[draft.a,b]},{wall:0});if(n.len>.05)pill([(S(draft.a)[0]+S(b)[0])/2,(S(draft.a)[1]+S(b)[1])/2-18],fmt(n.len))}dot(draft.a)}
  else if(draft){
    line(draft.pts,'#000',3,[],draft.rect);if(draft.rect){const a=S(draft.pts[0]),b=S(draft.pts[2]);pill([(a[0]+b[0])/2,(a[1]+b[1])/2],`${fmt(Math.abs(draft.pts[2][0]-draft.pts[0][0]))} × ${fmt(Math.abs(draft.pts[2][1]-draft.pts[0][1]))}`)}
    if(!draft.rect){if(draft.next)line([draft.pts.at(-1),draft.next],'#000',2,[6,6]);draft.pts.forEach((p,k)=>dot(p,k?5:9,k===0&&draft.pts.length>2?RED:'#000'))}
  }
}
// Distance from a point to the walls of a room in one direction.
function toWall(pts,p,u){let best=Infinity;pts.forEach((a,k)=>{const b=pts[(k+1)%pts.length],x=b[0]-a[0],y=b[1]-a[1],n=u[0]*y-u[1]*x;if(Math.abs(n)<1e-9)return;const t=((a[0]-p[0])*y-(a[1]-p[1])*x)/n,s=((a[0]-p[0])*u[1]-(a[1]-p[1])*u[0])/n;if(t>-1e-6&&s>=-1e-6&&s<=1+1e-6)best=Math.min(best,t)});return best}
const spinAt=i=>{const t=(i.rot||0)*Math.PI/180,f=d=>[i.p[0]-Math.sin(t)*d,i.p[1]+Math.cos(t)*d];return[f(i.l/2),f(i.l/2+36/cam.k)]};
// ---- Buttons that float beside the selected piece, in the plan and in 3D ----
const ACT={rotate:['Turn','M19 12a7 7 0 1 1-2.5-5.4M17 3v4h-4'],copy:['Copy','M9 9H19V19H9zM15 9V5H5V15H9'],visit:['Person','M12 4a3 3 0 1 0 .01 0M6 20C6 14 8.5 12.5 12 12.5S18 14 18 20'],front:['Front','M4 12s3-5.5 8-5.5S20 12 20 12s-3 5.5-8 5.5S4 12 4 12zM12 9.5a2.5 2.5 0 1 0 .01 0'],swing:['Other side','M12 4V20M8 8 4 12l4 4M16 8l4 4-4 4'],details:['Size','M4 8V16M20 8V16M4 12H20M7 9 4 12l3 3M17 9l3 3-3 3'],delitem:['Delete','M5 7H19M10 7V4H14V7M7 7 8 20H16L17 7'],delopening:['Delete','M5 7H19M10 7V4H14V7M7 7 8 20H16L17 7']};
function actsHTML(){
  const i=item(),o=opening();let l=[];
  if(sel?.kind==='opening'&&o)l=[...(o.type==='door'&&!/^slid|slide4|opening|garage/.test(o.style)?['swing']:[]),'details','delopening'];
  else if(sel?.kind==='item'&&i)l=G.isBox(i)?['rotate','copy',...(i.type==='furniture'&&PM.lib.users(i).length?['visit']:[]),'front','details','delitem']:['delitem'];
  if(!lib&&!small.matches)l=l.filter(k=>k!=='details');
  return l.map(k=>`<button data-a="${k}" title="${ACT[k][0]}" class="${/^del/.test(k)?'del':''}" ${k==='visit'?`aria-pressed="${!!i.who}"`:''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ACT[k][1]}"/></svg><span>${ACT[k][0]}</span></button>`).join('');
}
function hang(el,q,w,h){                                // above the piece when there is room, otherwise below it
  if(!q||!el.innerHTML){el.hidden=true;return}el.hidden=false;
  const x0=Math.min(...q.map(p=>p[0])),x1=Math.max(...q.map(p=>p[0])),y0=Math.min(...q.map(p=>p[1])),y1=Math.max(...q.map(p=>p[1])),W=el.offsetWidth,H=el.offsetHeight;
  if(x1<0||x0>w||y1<0||y0>h){el.hidden=true;return}
  const y=y0-H-16>6?y0-H-16:y1+16+H<h-6?y1+16:Math.max(6,h-H-84),right=w-W-(w>W+76?64:6);el.style.transform=`translate(${Math.round(Math.max(6,Math.min(right,(x0+x1)/2-W/2)))}px,${Math.round(y)}px)`;
}
function acts(){
  const a=$('#acts'),b=$('#acts3'),busy=ges?.type==='move'||held||draft||pick||space1||tool!=='Select'||space3?.move,html=busy?'':actsHTML();
  for(const e of[a,b])if(e.dataset.h!==html){e.dataset.h=html;e.innerHTML=html}
  if(!html){a.hidden=b.hidden=true;return}
  const i=item(),o=opening();let q,z=.8;
  if(o){const s=G.openingShape(host(),o,G.hostThick(host(),plan,o));q=s.rect;z=(o.sill||0)+(o.height||2.1)}else if(G.isBox(i)){q=G.boxPts(i);z=i.type==='furniture'?PM.lib.heightOf(i)*(i.tall||1):i.type==='column'?3:1.5}else if(G.isSeg(i))q=[i.a,i.b];else q=i.p?[i.p]:null;
  const v=view.getBoundingClientRect();const in3=mode==='3d'||mode==='both'&&near3;for(const e of[a,b])e.classList.toggle('mini',mode==='both');if(!in3&&v.width)hang(a,i&&G.isBox(i)?[...q,spinAt(i)[1]].map(S):q?.map(S)||(i?.type==='grid'?[[v.width/2,80]]:null),v.width,v.height);else a.hidden=true;
  if(in3&&space?.scale&&q){const t=$('#view3').getBoundingClientRect();hang(b,q.flatMap(p=>[space.screen(...p,0),space.screen(...p,Number.isFinite(z)?z:1)]),t.width,t.height)}else b.hidden=true;
}
let near3=false;                                        // was the 3D view the last one touched?
let space3=null;                                        // the gesture in the 3D view
let frame=0;const redraw=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;drawView()})};
function options(){
  const cancel='<button data-a="cancel">Cancel</button>';
  if(space1)return`<div><strong>Drag over the space for it</strong>${cancel}</div>`;
  if(pick)return`<div><strong>${pick.length?'Now tap the opposite corner':'Tap one corner of the diagonal'}</strong>${cancel}</div>`;
  if(tool==='Select')return'';
  const t=TOOLS[tool],chips=t.chips?t.chips().map((n,i)=>`<button data-a="chip" data-i="${i}" aria-pressed="${ch()===i}">${n}</button>`).join('')+(tool==='Room'?'<button data-a="ready">Ready rooms</button>':''):'';
  let tip=typeof t.tip==='function'?t.tip():t.tip,extra='';
  if(tool==='Room'){
    if(ch()===3)tip='Drag the room to size';else if(ch()===2)tip='Draw around the room in one stroke';else if(!ch())tip='Drag the rough shape';
    else if(!draft)tip='Tap the first corner';
    else return`<div><strong>${draft.pts.length<3?'Tap the next corner':'Tap the first corner to close'}</strong><button data-a="back">Undo corner</button>${draft.pts.length>2?'<button class="pri" data-a="finish">Close room</button>':''}</div>`;
  }
  if(draft?.two){tip='Now tap the other end';extra=cancel;return`<div><strong>${tip}</strong>${extra}</div>`}
  return`<div class="tooltip"><strong>${tip}</strong>${chips?`<span class="chips">${chips}</span>`:''}<button class="done" data-a="cancel">Done</button></div>`;
}
// ---- 3D, rebuilt from the plan whenever it changes ----
let built='',f3=0;
function setMode(m){
  mode=m;document.body.dataset.view=m;try{localStorage.setItem(KEY+'-view',m)}catch{}
  $('#go3').setAttribute('aria-pressed',m!=='2d');$('#go3').textContent=small.matches&&m==='3d'?'Plan':'3D';
  if(m!=='2d'&&!space)try{
    const c=$('#view3');space=new PM.view3.View(c);built='';
    c.addEventListener('webglcontextlost',()=>{space=null;const n=c.cloneNode();c.replaceWith(n);wire3(n);if(mode!=='2d')setMode(mode)});
  }catch(e){console.warn(e);toast('This browser cannot show 3D. Try Google Chrome.');setMode('2d');return}
  bar3();draw3();requestAnimationFrame(()=>{fit();draw3()});
}
function draw3(){
  if(mode==='2d'||!space||f3)return;
  f3=requestAnimationFrame(()=>{
    f3=0;if(!space||mode==='2d')return;const b=$('#view3').getBoundingClientRect();if(b.width<10||b.height<10)return;
    const key=JSON.stringify([plan.id,plan.wall,plan.rooms,plan.items,plan.view3,plan.show.furniture,!!lib]);
    if(key!==built){if(!built.startsWith('["'+plan.id)){space.pan=[0,0];space.zoom=1}built=key;const keep=(held||space3?.move)&&space.mid&&{mid:space.mid,box:space.mesh.box};space.load(PM.view3.build(lib?{...plan,view3:{...plan.view3,cut:true}}:plan));if(keep){space.mid=keep.mid;space.mesh.box=keep.box}}
    space.choose(r=>sel&&(r.kind===sel.kind&&(r.room||'')===(sel.room||'')&&(r.item||'')===(sel.item||'')&&(r.id||'')===(sel.id||'')&&(r.i??-1)===(sel.i??-1)));
    space.size(b.width,b.height,Math.min((devicePixelRatio||1)*1.3,2.4,Math.sqrt(5e6/(b.width*b.height))));space.render();acts();
    $('#none3').hidden=!!G.bounds(plan);
  });
}
function bar3(){
  const v=plan.view3,b=(k,x,n)=>`<button data-v3="${k}" data-x="${x}" aria-pressed="${k==='roof'?v.roof===x&&!v.cut&&!lib:k==='cut'?v.cut||!!lib:!!v[k]}">${n}</button>`;
  $('#bar3').innerHTML=`<div>${b('roof','open','No roof')}${b('roof','flat','Flat')}${b('roof','slope','Sloped')}${b('roof','gable','Gable')}<i></i>${b('cut','','Cut open')}${b('trees','','Trees')}${b('people','','People')}<i></i><button data-v3="turn">Turn</button><button data-v3="shot">Save picture</button></div>`;
}
$('#bar3').addEventListener('click',e=>{
  const b=e.target.closest('[data-v3]');if(!b)return;const k=b.dataset.v3;
  if(k==='turn'){space.yaw+=Math.PI/2;draw3();return}if(k==='shot'){picture3();return}
  edit(()=>{if(k==='roof'){plan.view3.roof=b.dataset.x;plan.view3.cut=false}else plan.view3[k]=!plan.view3[k]});
});
function picture3(){
  if(!space)return;const c=$('#view3'),b=c.getBoundingClientRect();space.size(b.width,b.height,Math.min(4,Math.sqrt(1.4e7/(b.width*b.height))));const s=space.sel;space.sel=0;space.render();
  c.toBlob(x=>{space.sel=s;draw3();if(x)give(x,'png','image/png');else toast('The picture could not be made.')},'image/png');
}
function wire3(c){                                     // one finger turns, two fingers move and zoom, a tap selects
  const pts=new Map();let g=null;space3=null;const at=e=>{const b=c.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
  const slide=(dx,dy)=>{space.pan[0]-=dx/space.k;space.pan[1]+=dy/space.k};
  c.addEventListener('pointerdown',e=>{c.setPointerCapture(e.pointerId);pts.set(e.pointerId,at(e));if(space3?.move){space3=null;commit()}g={q:at(e),far:pts.size>1,pan:e.button>0||e.shiftKey};const i=item();if(pts.size===1&&space&&opening()&&space.pick(...g.q)?.id===sel.id)g.on={a:space.floor(...g.q),door:true};else if(pts.size===1&&space&&sel?.kind==='item'&&G.isBox(i)&&(space.pick(...g.q)?.item===i.id||G.inside(space.floor(...g.q),G.boxPts(i))))g.on={a:space.floor(...g.q),p:[...i.p]}});
  c.addEventListener('pointermove',e=>{
    if(!pts.has(e.pointerId)||!space||!g)return;const old=pts.get(e.pointerId),q=at(e);
    if(pts.size===2){const o=[...pts].find(([i])=>i!==e.pointerId)[1],d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);space.zoom=Math.max(.3,Math.min(12,space.zoom*d(q,o)/(d(old,o)||1)));slide((q[0]-old[0])/2,(q[1]-old[1])/2)}
    else if(g.far||Math.hypot(q[0]-g.q[0],q[1]-g.q[1])>5){g.far=true;if(g.on?.door&&opening()){const f=space.floor(...q);if(!g.move){begin();g.move=true;space3=g;g.mid=midOf()}slideTo(g,[f[0]-g.on.a[0],f[1]-g.on.a[1]]);pts.set(e.pointerId,q);redraw();return}if(g.on&&item()){const i=item(),f=space.floor(...q);if(!g.move){begin();own(i);g.move=true;space3=g}i.p=[g.on.p[0]+f[0]-g.on.a[0],g.on.p[1]+f[1]-g.on.a[1]];if(i.type==='furniture')againstWall(i,.18);pts.set(e.pointerId,q);redraw();return}if(g.pan)slide(q[0]-old[0],q[1]-old[1]);else{space.yaw-=(q[0]-old[0])*.008;space.pitch=Math.max(.12,Math.min(1.57,space.pitch+(q[1]-old[1])*.007))}}
    pts.set(e.pointerId,q);draw3();
  });
  const end=e=>{if(!pts.delete(e.pointerId))return;if(space3?.move){space3=null;g=null;commit();return}if(!pts.size&&g&&!g.far&&e.type==='pointerup'&&space){let r=space.pick(...g.q);if(tool!=='Select')setTool('Select');near3=true;if(r?.room&&!plan.rooms.some(x=>x.id===r.room)||r?.item&&!plan.items.some(x=>x.id===r.item))r=null;if(twice(r))visitor(r.item);else select(r?{...r}:null)}if(!pts.size)g=null};
  c.addEventListener('pointerup',end);c.addEventListener('pointercancel',end);
  c.addEventListener('wheel',e=>{e.preventDefault();if(!space)return;space.zoom=Math.max(.3,Math.min(12,space.zoom*Math.exp(-Math.max(-60,Math.min(60,e.deltaY))*.006)));draw3()},{passive:false});
}
wire3($('#view3'));

// ---- Catalogue with a preview box ----
const symbolSvg=(k,kind)=>{
  const d=kind==='furniture'?PM.lib.ITEMS.get(k):(kind==='door'?PM.lib.DOORS:PM.lib.WINDOWS)[k];let l;
  if(kind==='furniture')l=PM.lib.symbol({piece:k,w:d.w,l:d.l});
  else{const o={type:kind,style:k,width:d.w,height:d.h||2.1},t=.15,b=(a,c)=>({pts:[[a,0],[c,0],[c,t],[a,t],[a,0]],solid:true});l=[b(-.35,0),b(d.w,d.w+.35),...PM.lib.openLines(o,t).map(pts=>({pts}))]}
  const p=l.flatMap(x=>x.pts),x0=Math.min(...p.map(q=>q[0])),x1=Math.max(...p.map(q=>q[0])),y0=Math.min(...p.map(q=>q[1])),y1=Math.max(...p.map(q=>q[1])),m=Math.max(x1-x0,y1-y0)*.07;
  return`<svg class="sym" viewBox="${(x0-m).toFixed(3)} ${(y0-m).toFixed(3)} ${(x1-x0+2*m).toFixed(3)} ${(y1-y0+2*m).toFixed(3)}" aria-hidden="true">${l.map(x=>`<path d="M${x.pts.map(q=>q.map(n=>n.toFixed(3)).join(' ')).join('L')}" fill="${x.solid?'#000':x.fill?'#fff':'none'}"/>`).join('')}</svg>`;
};
const pic=(k,kind,px)=>{const u=PM.view3.thumb(k,kind,px);return u?`<img src="${u}" alt="">`:kind==='room'?'<svg class="sym" viewBox="0 0 4 3"><path d="M.2 .2H3.8V2.8H.2z"/></svg>':symbolSvg(k,kind)};
// The library sits beside the plan (below it on a phone). A tap shows a piece, a drag puts it on the plan.
const KINDS=[['furniture','Furniture'],['door','Doors'],['window','Windows'],['people','People'],['room','Rooms']],HOLD={furniture:'Furniture',people:'People',door:'Door',window:'Window',room:'Room'};
const drawn=k=>k==='people'?'furniture':k,isDoor=k=>k==='door'||k==='window';
let look={turn:0,tilt:.3,zoom:1},sizes={w:376,h:.46,pv:165,pw:150};try{sizes={...sizes,...JSON.parse(localStorage.getItem(KEY+'-lib'))}}catch{}
const libSet=()=>lib.kind==='room'?Object.entries(PM.layout.TYPES).map(([key,t])=>({key,name:t[0],group:t[1],w:t[2],l:t[3]})):isDoor(lib.kind)?Object.entries(lib.kind==='door'?PM.lib.DOORS:PM.lib.WINDOWS).map(([key,d])=>({key,...d})):[...PM.lib.ITEMS.values()].filter(d=>(d.group==='People')===(lib.kind==='people'));
function openLib(kind,done,now){
  if(kind==='furniture'&&PM.lib.FOLK[now])kind='people';
  tool='Select';draft=pick=space1=null;mark=null;const first=now||pickd[HOLD[kind]];look={turn:0,tilt:kind==='room'?.8:.3,zoom:1};
  lib={kind,done,key:first,q:'',group:kind==='furniture'?PM.lib.ITEMS.get(first).group:kind==='room'?PM.layout.TYPES[first][1]:'',sel:JSON.stringify(sel)};
  const was=document.body.dataset.lib;document.body.dataset.lib='on';libView();render();if(!was&&small.matches)settleView();
}
function closeLib(quiet){lib=null;delete document.body.dataset.lib;const b=$('#lib');b.hidden=true;b.innerHTML='';if(!quiet)render()}
const settleView=()=>requestAnimationFrame(()=>{const b=G.bounds(plan);if(!b)return;const r=view.getBoundingClientRect(),p=S(b.slice(0,2)),q=S(b.slice(2));if(p[0]<0||p[1]<0||q[0]>r.width||q[1]>r.height)fit()});
function libView(){
  const b=$('#lib'),groups=lib.kind==='furniture'?PM.lib.GROUPS.filter(g=>g!=='People'):lib.kind==='room'?PM.layout.GROUPS:[],find=lib.kind==='furniture'||lib.kind==='people';b.hidden=false;
  b.innerHTML=`<div id="grip" role="separator" tabindex="0" aria-label="Resize the library"></div>
  <div class="lhead">${lib.done?`<h2>${isDoor(lib.kind)?'Change type':lib.kind==='room'?'Furnish this room':'Change piece'}</h2>`:`<div class="chips kinds">${KINDS.map(([k,n])=>`<button data-l="kind" data-k="${k}" aria-pressed="${k===lib.kind}">${n}</button>`).join('')}</div>`}<button class="icon" data-a="libclose" aria-label="Close the library" title="Close the library"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  ${find||groups.length?`<div class="chips groups">${find?'<input id="find" type="search" placeholder="Search" aria-label="Search the library" autocomplete="off">':''}${groups.map(g=>`<button data-l="group" data-g="${g}">${g}</button>`).join('')}</div>`:''}
  <div class="lbody"><div id="look"><div class="turntable"><canvas id="spin" role="img"></canvas><button data-l="front">Front</button><span>Drag to turn</span></div><div class="facts"></div></div><div id="split" role="separator" tabindex="0" aria-label="Resize the preview"></div><div id="shelf"></div></div>`;
  grips();sizeLib();libShelf();libLook();b.querySelector('.kinds [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'center'});b.querySelector('.groups [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  $('#find')?.addEventListener('input',e=>{lib.q=e.target.value.trim().toLowerCase();libShelf()});
}
function libLook(){
  const d=lib&&libSet().find(x=>x.key===lib.key);if(!d)return;
  const size=isDoor(lib.kind)?`${fmt(d.w)} × ${fmt(d.h||2.1)}${lib.done?'':'. Drag it onto a wall.'}`:lib.kind==='room'?'Any size you draw':lib.kind==='people'?'Life size':`${fmt(d.w)} × ${fmt(d.l)}`;
  $('#look .facts').innerHTML=`<div><strong>${d.name}</strong><span>${size}</span></div>${lib.kind==='furniture'&&!lib.done?'<button class="out" data-l="space">Fit a space</button>':''}<button class="pri" data-l="use">${lib.done?'Use this':lib.kind==='room'?'Draw it':'Add'}</button>`;
  $('#spin').setAttribute('aria-label',d.name+' in 3D');spin();
}
let fs=0;const spin=()=>{if(!fs)fs=requestAnimationFrame(()=>{fs=0;if(lib&&!PM.view3.spin($('#spin'),lib.key,drawn(lib.kind),look.turn,look.tilt,look.zoom*.88))$('.turntable').hidden=true})};
let drawing=0;
const allShown=()=>{const s=$('#shelf');if(s)s.classList.toggle('still',s.scrollWidth-s.clientWidth<2&&s.scrollHeight-s.clientHeight<2)};   // nothing to scroll: any finger move picks a piece up
function libShelf(){
  const l=libSet().filter(d=>lib.q?(d.name+' '+(d.group||'')).toLowerCase().includes(lib.q):!lib.group||d.group===lib.group),s=$('#shelf'),kind=drawn(lib.kind),run=++drawing;
  $('#lib').querySelectorAll('[data-g]').forEach(b=>b.setAttribute('aria-pressed',!lib.q&&b.dataset.g===lib.group));
  s.innerHTML=l.length?l.map(d=>`<button class="tile" data-k="${d.key}" aria-pressed="${d.key===lib.key}"><i></i><span>${d.name}</span></button>`).join(''):'<p class="note">Nothing found. Try another word, such as chair or table.</p>';s.scrollTop=s.scrollLeft=0;allShown();
  const todo=[...s.querySelectorAll('.tile')],go=()=>{if(run!==drawing)return;const t=performance.now();while(todo.length&&performance.now()-t<14){const b=todo.shift();b.firstChild.innerHTML=pic(b.dataset.k,kind)}if(todo.length)requestAnimationFrame(go);else spin()};go();   // pictures arrive a few at a time, so the list opens at once
}
function choosePiece(k){if(lib.key!==k){lib.key=k;look.turn=0;look.zoom=1}if(!lib.done)pickd[HOLD[lib.kind]]=k;$('#shelf').querySelectorAll('.tile').forEach(x=>x.setAttribute('aria-pressed',x.dataset.k===k));libLook()}
function useLib(){
  const{kind,key,done}=lib;if(done){closeLib(true);done(key);return}
  if(kind==='room'){chip.Room=3;setTool('Room');return}
  if(isDoor(kind)){const h=host(),w=sel?.kind==='wall'?sel.i:sel?.kind==='item'&&h?.type==='wall'?0:-1;if(w<0){toast(`Drag the ${kind} onto a wall, or select a wall first.`);return}putOpening(h,w,kind,null,key);return}
  addNear(key);
}
$('#lib').addEventListener('click',e=>{
  const t=e.target.closest('.tile');if(t){choosePiece(t.dataset.k);return}
  const b=e.target.closest('[data-l]');if(!b||!lib)return;const a=b.dataset.l;
  if(a==='kind')openLib(b.dataset.k);
  if(a==='group'){lib.group=b.dataset.g;lib.q='';const f=$('#find');if(f)f.value='';libShelf()}
  if(a==='front'){look={turn:0,tilt:lib.kind==='room'?.8:.3,zoom:1};spin()}
  if(a==='use')useLib();
  if(a==='space'){space1=lib.key;if(mode==='3d')setMode('2d');if(small.matches){closeLib(true)}render()}
});
$('#lib').addEventListener('contextmenu',e=>{if(!e.target.closest('input'))e.preventDefault()});

// ---- The three things that can be resized: the library, and the line between preview and list ----
function sizeLib(){
  if(!lib)return;const b=$('#lib'),m=$('main').getBoundingClientRect(),n=small.matches,st=b.style;
  st.setProperty('--w',Math.round(Math.max(260,Math.min(m.width*.55,sizes.w)))+'px');st.setProperty('--h',Math.round(Math.max(210,Math.min(m.height*.74,sizes.h*m.height)))+'px');
  const y=b.querySelector('.lbody').getBoundingClientRect(),pv=Math.min(sizes.pv,y.height-210);b.classList.toggle('nopic',!n&&pv<70);st.setProperty('--pv',Math.max(0,pv)+'px');st.setProperty('--pw',Math.max(120,Math.min(y.width-130,sizes.pw))+'px');allShown();spin();
}
function grips(){
  const keep=()=>{try{localStorage.setItem(KEY+'-lib',JSON.stringify(sizes))}catch{}};
  const bar=(el,by)=>{let q=null;
    el.addEventListener('pointerdown',e=>{q=[e.clientX,e.clientY,{...sizes}];el.setPointerCapture(e.pointerId);e.preventDefault()});
    el.addEventListener('pointermove',e=>{if(q){by(e.clientX-q[0],e.clientY-q[1],q[2]);sizeLib()}});
    for(const t of['pointerup','pointercancel'])el.addEventListener(t,()=>{if(q){q=null;keep()}});
    el.addEventListener('keydown',e=>{const d={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[e.key];if(d){e.preventDefault();by(...d,{...sizes});sizeLib();keep()}});
  };
  bar($('#grip'),(x,y,o)=>{if(small.matches)sizes.h=Math.max(.2,Math.min(.75,o.h-y/$('main').clientHeight));else sizes.w=Math.max(260,Math.min($('main').clientWidth*.55,o.w-x))});
  bar($('#split'),(x,y,o)=>{const b=$('#lib .lbody');if(small.matches)sizes.pw=Math.max(120,Math.min(b.clientWidth-130,o.pw+x));else sizes.pv=Math.max(0,Math.min(b.clientHeight-210,Math.min(o.pv,b.clientHeight-210)+y))});
  const c=$('#spin');let p=null;
  c.addEventListener('pointerdown',e=>{p=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId)});
  c.addEventListener('pointermove',e=>{if(!p)return;look.turn-=(e.clientX-p[0])*.011;look.tilt=Math.max(.05,Math.min(1.5,look.tilt+(e.clientY-p[1])*.008));p=[e.clientX,e.clientY];spin()});
  for(const t of['pointerup','pointercancel'])c.addEventListener(t,()=>{p=null});
  c.addEventListener('wheel',e=>{e.preventDefault();look.zoom=Math.max(.6,Math.min(4,look.zoom*Math.exp(-Math.max(-60,Math.min(60,e.deltaY))*.006)));spin()},{passive:false});
}
new ResizeObserver(sizeLib).observe($('main'));

// ---- Putting pieces on the plan ----
function put(i){                                        // always one step to undo
  delete i.id;const r=plan.rooms.find(x=>G.inside(i.p,x.pts));edit(()=>{if(r?.layout)own({lay:r.id});const o={...i,id:G.uid()};plan.items.push(o);select({kind:'item',item:o.id},true)});
}
const flat=i=>/^(Rug|Lamp)/.test(i.piece||'')||PM.lib.FOLK[i.piece];
function clash(i,j){                                    // do two turned rectangles overlap?
  const a=G.boxPts(i),b=G.boxPts(j);for(const q of[a,b])for(const k of[0,1]){const u=[q[k+1][0]-q[k][0],q[k+1][1]-q[k][1]],l=Math.hypot(...u)||1,f=p=>(p[0]*u[0]+p[1]*u[1])/l,A=a.map(f),B=b.map(f);if(Math.max(...A)<Math.min(...B)+.02||Math.max(...B)<Math.min(...A)+.02)return false}return true;
}
function addNear(key){                                  // the Add button: a free spot in the room you are working in
  const b=view.getBoundingClientRect(),c=mode==='3d'||!b.width?null:W(b.width/2,b.height/2),it=item(),r=room()||it?.p&&plan.rooms.find(x=>G.inside(it.p,x.pts))||c&&plan.rooms.find(x=>G.inside(c,x.pts))||plan.rooms[0],[w,l]=G.PIECES[key];
  const xs=r?.pts.map(p=>p[0]),ys=r?.pts.map(p=>p[1]),m=r?[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2]:c||[0,0],others=plan.items.filter(i=>G.isBox(i)&&!flat(i));let first=null,best=null;
  const wall=PM.lib.WALL.has(key),N=r?Math.ceil(Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))/.4):0;
  search:for(let q=0;q<=Math.min(N,40);q++)for(let x=-q;x<=q;x++)for(let y=-q;y<=q;y++){
    if(Math.max(Math.abs(x),Math.abs(y))!==q)continue;const i={type:'furniture',piece:key,p:[m[0]+x*.2,m[1]+y*.2],w,l,rot:0},onwall=wall&&againstWall(i,.3);first=first||i;
    if(!r)break search;if(wall&&!onwall)continue;if(!G.boxPts(i).every(p=>G.inside([p[0]+(i.p[0]-p[0])*.04,p[1]+(i.p[1]-p[1])*.04],r.pts)))continue;if(!flat(i)&&others.some(o=>clash(i,o)))continue;best=i;break search;
  }
  const i=best||first;greet(i);put(i);if(r&&!best)toast('There is no free space for it here, so it is in the middle. Drag it where you want it.');
}
function copyItem(){
  const i=item();if(!i||!G.isBox(i))return;const t=(i.rot||0)*Math.PI/180,{lay,...o}=JSON.parse(JSON.stringify(i)),r=plan.rooms.find(x=>G.inside(i.p,x.pts)),at=s=>[i.p[0]+Math.cos(t)*(i.w+.05)*s,i.p[1]+Math.sin(t)*(i.w+.05)*s];
  o.p=!r||G.inside(at(1),r.pts)||!G.inside(at(-1),r.pts)?at(1):at(-1);put(o);
}
function seeFront(){                                    // looks at the selected piece from the front, in 3D
  const i=item();if(!i||!G.isBox(i))return;const go=()=>{if(!space?.scale||!item())return;const h=i.type==='furniture'?PM.lib.heightOf(i)*(i.tall||1):1.5;near3=true;space.face(...i.p,(Number.isFinite(h)?h:1)/2,Math.max(i.w,i.l,1.2),-(i.rot||0)*Math.PI/180+(/^(Car|Hatch|SUV|Van|Motorbike|Bicycle)$/.test(i.piece)?Math.PI:0));draw3()};
  if(mode==='2d'){setMode(small.matches?'3d':'both');setTimeout(go,120)}else go();
}

// ---- Dragging out of the library ----
const within=(el,x,y)=>{const b=el.getBoundingClientRect();return b.width>0&&x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom?[x-b.left,y-b.top]:null};
function lift(e,k){                                     // the piece leaves the list
  choosePiece(k);const g=document.createElement('div');g.id='carry';g.innerHTML=pic(k,drawn(lib.kind))+'<span></span>';document.body.append(g);
  held={id:e.pointerId,key:k,kind:lib.kind,up:e.pointerType==='mouse'?0:46,g};if(held.kind==='furniture'||held.kind==='people'){const t={piece:k};greet(t);held.who=t.who}document.body.classList.add('carrying');clearTimeout(tt);$('#toast').classList.remove('on');
}
function clearHeld(){if(held.item)plan.items=plan.items.filter(i=>i!==held.item);if(held.o)held.h.openings=held.h.openings.filter(o=>o!==held.o);held.item=held.o=held.h=null;draft=null}
function carryTo(x,y){
  clearHeld();const Y=y-held.up,a=space&&mode!=='2d'?within($('#space'),x,Y):null,b=a?null:within($('#stage'),x,Y),p=a?space.floor(...a):b?W(...b):null;held.p=p;held.in3=!!a;held.at=null;let say='';
  if(p&&isDoor(held.kind)){const w=wallAt(p,.6);if(w){const d=(held.kind==='door'?PM.lib.DOORS:PM.lib.WINDOWS)[held.key],L=G.hostEdge(w.h,{wall:w.w}).len,n=Math.min(d.w,L*.9),o={id:'held',type:held.kind,...(w.h.pts?{wall:w.w}:{}),style:held.key,pos:w.s-n/2,width:n,height:d.h||2.1,sill:d.sill||0,right:false,outward:false};w.h.openings.push(o);G.fitOpening(w.h,o);held.o=o;held.h=w.h;held.at=w}else say='Move it onto a wall'}
  else if(p&&held.kind==='room'){const T=PM.layout.TYPES[held.key],w=T[2]/2,l=T[3]/2;draft={rect:true,pts:[[p[0]-w,p[1]-l],[p[0]+w,p[1]-l],[p[0]+w,p[1]+l],[p[0]-w,p[1]+l]]};if(a)say='Let go to add the room'}
  else if(p){const[w,l]=G.PIECES[held.key],i={id:'held',type:'furniture',piece:held.key,p,w,l,rot:0,...(held.who?{who:held.who}:{})};againstWall(i,.3);plan.items.push(i);held.item=i}
  const g=held.g;g.style.transform=`translate(${x}px,${y-held.up}px)`;g.classList.toggle('off',!!(held.item||held.o||draft&&!a));g.lastChild.textContent=say;redraw();
}
function drop(ok){
  if(!held)return;const{p,at:w,kind,key,item:i,in3}=held;let q=draft?.pts;clearHeld();held.g.remove();held=null;document.body.classList.remove('carrying');
  if(!ok||!p){redraw();return}
  near3=in3;
  if(isDoor(kind)){if(w)putOpening(w.h,w.w,kind,w.s,key);else{redraw();toast(`Drop the ${kind} on a wall.`)}return}
  if(kind==='room'){pickd.Room=key;chip.Room=3;tool='Room';finishRoom(q);return}
  put(i);
}
let press=null;
$('#lib').addEventListener('pointerdown',e=>{
  const t=e.target.closest('.tile');if(!t||e.button||lib.done||held||press)return;
  const x=e.clientX,y=e.clientY,k=t.dataset.k;press={id:e.pointerId,x,y,k,e:{pointerId:e.pointerId,pointerType:e.pointerType}};
  if(e.pointerType!=='mouse')press.wait=setTimeout(()=>{if(press&&!held){lift(press.e,k);navigator.vibrate?.(15);carryTo(press.x,press.y)}},330);   // holding still also picks it up
});
addEventListener('pointermove',e=>{
  if(!press||e.pointerId!==press.id)return;const dx=e.clientX-press.x,dy=e.clientY-press.y;
  if(!held){
    const out=$('#shelf').classList.contains('still')?Math.hypot(dx,dy)>9:small.matches?dy<-9&&-dy>Math.abs(dx)*.8:dx<-9&&-dx>Math.abs(dy)*.8,far=Math.hypot(dx,dy);
    if(press.e.pointerType==='mouse'?far<6:!out){if(far>12)clearTimeout(press.wait);return}
    clearTimeout(press.wait);lift(press.e,press.k);
  }
  carryTo(e.clientX,e.clientY);
});
for(const t of['pointerup','pointercancel'])addEventListener(t,e=>{if(!press||e.pointerId!==press.id)return;clearTimeout(press.wait);press=null;if(held){if(t==='pointerup')carryTo(e.clientX,e.clientY);drop(t==='pointerup')}});
$('#lib').addEventListener('touchmove',e=>{if(held&&e.cancelable)e.preventDefault()},{passive:false});
$('#lib').addEventListener('dragstart',e=>e.preventDefault());
function render(){
  bad=G.issues(plan);const ck=$('#check');ck.hidden=!bad.length||!!pick;ck.textContent=`${bad.length} to check`;
  $('#planname').textContent=plan.name;$('#unitb').textContent=plan.unit;titled();
  $('#undo').disabled=!undo.length;$('#redo').disabled=!redo.length;$('#export').disabled=!G.bounds(plan);
  view.classList.toggle('draw',tool!=='Select'||!!pick);view.setAttribute('aria-label',`Floor plan with ${plan.rooms.length} ${plan.rooms.length===1?'room':'rooms'}`);
  rail();const o=options(),box=$('#opts');if(box.dataset.o!==o){const x=box.querySelector('.chips')?.scrollLeft||0;box.dataset.o=o;box.innerHTML=o;const n=box.querySelector('.chips');if(n)n.scrollLeft=x}
  const top=panel.scrollTop,was=panel.dataset.k,k=JSON.stringify([sel,plan.id]);panel.innerHTML=panelHTML();panel.dataset.k=k;panel.scrollTop=was===k?top:0;
  const u=$('#unit');if(u)u.value=plan.unit;
  if(focusText){focusText=false;const t=$('#itext');if(t){t.focus();t.select()}}
  if(mode!=='2d')bar3();
  acts();redraw();
}
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),4200)}


function fit(){
  const b=G.bounds(plan),{width:w,height:h}=view.getBoundingClientRect();
  if(!b){cam={k:60,x:-w/120,y:-h/120};redraw();return}
  const g=a=>plan.show.dims&&plan.items.some(i=>i.type==='grid'&&i.axis===a),sec=plan.items.some(i=>i.type==='section')?30:0,l=g('h')?100:36,t=(g('v')?100:36)+sec,r=w>560&&!small.matches?70:36,d=44+sec;
  cam.k=Math.max(4,Math.min(160,(w-l-r)/Math.max(.5,b[2]-b[0]),(h-t-d)/Math.max(.5,b[3]-b[1])));
  cam.x=(b[0]+b[2])/2-(l+w-r)/2/cam.k;cam.y=(b[1]+b[3])/2-(t+h-d)/2/cam.k;redraw();
}
function keepVisible(){                                // a real length can push the room off screen
  const r=room();if(!r)return;const{width,height}=view.getBoundingClientRect();
  if(r.pts.some(p=>{const[x,y]=S(p);return x<14||y<14||x>width-14||y>height-14}))fit();
}
function zoom(f,x,y){
  const{width,height}=view.getBoundingClientRect();x??=width/2;y??=height/2;
  const p=W(x,y);cam.k=Math.max(4,Math.min(600,cam.k*f));cam.x=p[0]-x/cam.k;cam.y=p[1]-y/cam.k;redraw();
}

// ---- Touch, pen and mouse ----
const ptr=new Map();let ges=null;
const at=e=>{const b=view.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
function itemDist(i,p){
  if(G.isSeg(i)){if(i.type==='line'&&i.style==='centre'&&!plan.show.centre||i.type==='dim'&&!plan.show.dims)return Infinity;return Math.max(0,G.segDist(p,i.a,i.b)-(i.type==='wall'?i.thick/2:0))}
  if(G.isBox(i))return i.type==='furniture'&&!plan.show.furniture?Infinity:G.inside(p,G.boxPts(i))?0:Infinity;
  if(i.type==='grid'){
    if(!plan.show.dims&&!plan.show.centre)return Infinity;const f=D.gridFrame(plan),q=74/cam.k,v=i.axis==='v',c=v?[i.at,f[1]-q]:[f[0]-q,i.at];
    return Math.min(Math.max(0,Math.hypot(p[0]-c[0],p[1]-c[1])-10/cam.k),v?G.segDist(p,c,[i.at,f[3]]):G.segDist(p,c,[f[2],i.at]));
  }
  return Math.max(0,Math.hypot(p[0]-i.p[0],p[1]-i.p[1])-8/cam.k);
}
function hit(x,y){
  const p=W(x,y),on=plan.items.findLast(i=>G.isBox(i)&&itemDist(i,p)===0),near=px=>(on?Math.min(px,6):px)/cam.k;let best=null,bd=Infinity;   // a piece under the finger wins over lines that only pass close by
  for(const h of G.hosts(plan))for(const o of h.openings){const t=G.hostThick(h,plan,o),m=G.openingShape(h,o,t).mid,d=G.segDist(p,...m);if(d<(on?near(14):Math.max(near(14),t/2))&&d<bd){bd=d;best={kind:'opening',[h.pts?'room':'item']:h.id,id:o.id}}}
  if(best)return best;
  for(const i of plan.items)if(!G.isBox(i)){const d=itemDist(i,p)+(i.type==='grid'||i.style==='centre'?near(5):0);if(d<near(16)&&d<bd){bd=d;best={kind:'item',item:i.id}}}
  for(const r of plan.rooms)r.walls.forEach((_,i)=>{const e=G.edge(r,i),d=G.segDist(p,e.a,e.b)-(sel?.room===r.id?near(3):0);if(d<near(18)&&d<bd){bd=d;best={kind:'wall',room:r.id,i}}});
  if(best)return best;
  if(on)return{kind:'item',item:on.id};
  const r=plan.rooms.findLast(r=>G.inside(p,r.pts));return r?{kind:'room',room:r.id}:null;
}
function snapCorner(p){
  const l=draft?.pts.at(-1);if(!l)return p;
  const f=draft.pts[0],dx=p[0]-l[0],dy=p[1]-l[1],q=[...p],t=14/cam.k;
  if(Math.abs(p[0]-f[0])<t)q[0]=f[0];if(Math.abs(p[1]-f[1])<t)q[1]=f[1];
  if(Math.abs(dy)<Math.abs(dx)*.22)q[1]=l[1];else if(Math.abs(dx)<Math.abs(dy)*.22)q[0]=l[0];
  return q;
}
// Snaps to corners and line ends, then keeps lines straight, then lands on walls.
function snap(p,from,not){
  mark=null;const segs=not?G.segments({...plan,items:plan.items.filter(i=>!not.has(i))}):G.segments(plan),t=18/cam.k;let best=null,bd=t;
  const ends=[...segs.flat(),...plan.rooms.flatMap(r=>G.outer(r,plan.wall))];
  for(const c of ends){const d=Math.hypot(c[0]-p[0],c[1]-p[1]);if(d<bd){bd=d;best=c}}
  if(best){mark=[...best];mark.kind='end';return[...best]}
  let q=[...p],ax=-1;
  if(from){const dx=Math.abs(p[0]-from[0]),dy=Math.abs(p[1]-from[1]);if(dy<dx*.15){q[1]=from[1];ax=0}else if(dx<dy*.15){q[0]=from[0];ax=1}}
  bd=12/cam.k;let r=q;
  for(const[a,b]of segs){
    let c;
    if(ax>=0){const n=b[1-ax]-a[1-ax];if(Math.abs(n)<1e-9)continue;const s=(q[1-ax]-a[1-ax])/n;if(s<-.001||s>1.001)continue;c=[...q];c[ax]=a[ax]+(b[ax]-a[ax])*s}
    else{const x=b[0]-a[0],y=b[1]-a[1],s=((q[0]-a[0])*x+(q[1]-a[1])*y)/(x*x+y*y);if(s<0||s>1)continue;c=[a[0]+x*s,a[1]+y*s]}
    const d=Math.hypot(c[0]-q[0],c[1]-q[1]);if(d<bd){bd=d;r=c}
  }
  if(r!==q){mark=[...r];mark.kind='on'}
  return r;
}
function grab(p){                                      // what a drag would move
  if(tool!=='Select'||pick)return null;
  const i=item(),r=room(),near=q=>Math.hypot(q[0]-p[0],q[1]-p[1])*cam.k<20;
  if(sel?.kind==='item'&&i&&G.isBox(i)){const b=G.boxPts(i),r=G.inside(p,b)?Math.min(20,Math.min(i.w,i.l)*cam.k*.27):20,k=b.findIndex(q=>Math.hypot(q[0]-p[0],q[1]-p[1])*cam.k<r);if(k>=0)return'size:'+k;if(near(spinAt(i)[1]))return'spin'}
  if(sel?.kind==='item'&&i&&G.isSeg(i))for(const k of['b','a'])if(near(i[k]))return'end:'+k;
  if(r&&(sel.kind==='room'||sel.kind==='wall')){const v=r.pts.findIndex((q,n)=>(sel.kind==='room'||n===sel.i||n===(sel.i+1)%r.pts.length)&&near(q));if(v>=0)return'corner:'+v}
  if(sel?.kind==='opening'&&opening()&&G.segDist(p,...G.openingShape(host(),opening(),G.hostThick(host(),plan,opening())).mid)<26/cam.k)return'opening';
  if(sel?.kind==='item'&&item()&&itemDist(item(),p)<24/cam.k)return'item';
  if(room()&&sel.kind!=='opening'&&G.inside(p,room().pts))return'room';
  return null;
}
// Everything a joined group of rooms carries with it when it is dragged.
function taken(r){
  const g=G.group(plan,r.id),outs=g.map(x=>G.outer(x,plan.wall)),inr=p=>outs.some(o=>G.inside(p,o)||o.some((c,k)=>G.segDist(p,c,o[(k+1)%o.length])<.01)),list=[];
  const add=(get,set)=>{const s=get();list.push({put:d=>set([s[0]+d[0],s[1]+d[1]])})};
  for(const x of g)x.pts.forEach((_,i)=>add(()=>x.pts[i],v=>{x.pts[i]=v}));
  for(const i of plan.items){
    if(i.type==='line'&&i.style==='centre'){const m=[(i.a[0]+i.b[0])/2,(i.a[1]+i.b[1])/2];if(inr(m))for(const k of['a','b'])add(()=>i[k],v=>{i[k]=v});continue}
    for(const k of['a','b','p'])if(i[k]&&inr(i[k]))add(()=>i[k],v=>{i[k]=v});
  }
  return list;
}
function dragCorner(r,v,p){                             // moves one corner; only the two walls that meet there change
  const n=r.pts.length,a=(v+n-1)%n,b=(v+1)%n,t=12/cam.k,q=[...p];mark=null;
  for(const k of[0,1])for(const o of[r.pts[a],r.pts[b]])if(Math.abs(p[k]-o[k])<t){q[k]=o[k];break}
  if(Math.hypot(q[0]-r.pts[a][0],q[1]-r.pts[a][1])<.1||Math.hypot(q[0]-r.pts[b][0],q[1]-r.pts[b][1])<.1)return;
  const was=r.pts[v];r.pts[v]=q;if(G.crosses(r.pts)||G.area(r.pts)<.05){r.pts[v]=was;return}
  for(const i of[a,v]){const w=r.walls[i],e=G.edge(r,i);if(w.len)ges.lost=true;w.len=null;delete w.sum;delete w.parts;w.axis=Math.abs(e.u[1])<1e-6?'h':Math.abs(e.u[0])<1e-6?'v':null;for(const o of r.openings)if(o.wall===i)G.fitOpening(r,o)}
  r.angles=r.angles.filter(g=>g.v!==v&&g.v!==a&&g.v!==b);for(const d of r.diags)if(d.a===v||d.b===v)d.len=null;
}
// Slides a door or window along its wall, or lifts it over to another wall.
const midOf=()=>{const o=opening();if(!o)return null;const e=G.hostEdge(host(),o),s=o.pos+o.width/2;return{p:[e.a[0]+e.u[0]*s,e.a[1]+e.u[1]*s],w:o.width}};
function slideTo(g,d){
  const o=opening(),p=[g.mid.p[0]+d[0],g.mid.p[1]+d[1]];let h=host(),e=G.hostEdge(h,o);
  if(G.segDist(p,e.a,e.b)>.4){const w=wallAt(p,.4);if(w&&(w.h!==h||w.w!==(o.wall||0))){
    G.forgetParts(plan,h,o.wall||0);h.openings=h.openings.filter(x=>x!==o);h=w.h;if(h.pts)o.wall=w.w;else delete o.wall;h.openings.push(o);o.width=g.mid.w;sel={kind:'opening',[h.pts?'room':'item']:h.id,id:o.id};e=G.hostEdge(h,o);
  }}
  o.pos=(p[0]-e.a[0])*e.u[0]+(p[1]-e.a[1])*e.u[1]-o.width/2;G.fitOpening(h,o);G.forgetParts(plan,h,o.wall||0);
}
function dropped(g){
  if(g.g==='room')for(const x of G.group(plan,sel.room))joined(G.joinRoom(plan,x),x);
  if(g.g.startsWith('corner:')){fix(room());if(g.lost)toast('Two walls changed, so they need measuring again.')}
  if(g.g.startsWith('end:')&&['wall','line'].includes(item().type)){const m=mark;G.node(plan,item(),g.g[4]).forEach(([o,k])=>G.rejoin(plan,o,k));if(m?.kind==='end')toast('Joined.')}
  mark=null;
}
const focusSel=()=>{const r=room();if(r){keepVisible()}redraw()};
view.addEventListener('pointerdown',e=>{
  $('#toast').classList.remove('on');near3=false;
  if(e.button>1)return;view.setPointerCapture(e.pointerId);const q=at(e);ptr.set(e.pointerId,q);
  if(document.activeElement?.closest?.('#panel'))document.activeElement.blur();
  if(ptr.size===2){
    if(ges?.type==='move'&&before){const p=JSON.parse(before);plans[plans.indexOf(plan)]=p;plan=p;before=null}
    if(draft?.rect||draft?.b||draft?.area||draft?.free)draft=null;
    const[a,b]=[...ptr.values()];ges={type:'pinch',d:Math.hypot(a[0]-b[0],a[1]-b[1]),m:[(a[0]+b[0])/2,(a[1]+b[1])/2]};redraw();return;
  }
  if(ptr.size>2)return;
  const g=e.button||space1?null:grab(W(...q));
  ges={type:e.button?'pan':tool==='Room'&&ch()===2?'free':space1?'area':tool==='Room'&&(!ch()||ch()===3)?'rect':isTwo()?'two':g?'maybe':'pan',g,q,last:q,far:false};
});
view.addEventListener('pointermove',e=>{
  const q=at(e);
  if(!ptr.has(e.pointerId)){if(draft&&(draft.two||draft.pts)&&!draft.rect&&!draft.area){draft.next=draft.two?snap(W(...q),draft.a):snapCorner(W(...q));redraw()}return}
  ptr.set(e.pointerId,q);if(!ges)return;
  if(ges.type==='pinch'){
    if(ptr.size<2)return;const[a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    cam.x-=(m[0]-ges.m[0])/cam.k;cam.y-=(m[1]-ges.m[1])/cam.k;zoom(d/(ges.d||1),...m);ges.d=d;ges.m=m;return;
  }
  if(ges.type==='free'){(draft||(draft={free:[W(...ges.q)]})).free.push(W(...q));ges.far=true;redraw();return}
  if(!ges.far&&Math.hypot(q[0]-ges.q[0],q[1]-ges.q[1])<7)return;
  ges.far=true;
  if(ges.type==='maybe'){begin();ges.type='move';if(ges.g==='item'||ges.g==='spin'||ges.g.startsWith('size:'))own(item());if(ges.g==='room')ges.take=taken(room());ges.pts=room()?.pts.map(p=>[...p]);ges.mid=midOf();ges.at=item()?.p&&[...item().p];ges.a=W(...ges.q)}
  if(ges.type==='pan'){cam.x-=(q[0]-ges.last[0])/cam.k;cam.y-=(q[1]-ges.last[1])/cam.k}
  if(ges.type==='area'){const a=W(...ges.q),b=W(...q);draft={area:true,pts:[a,[b[0],a[1]],b,[a[0],b[1]]]}}
  if(ges.type==='rect'){const a=W(...ges.q),b=W(...q);draft={rect:true,pts:[a,[b[0],a[1]],b,[a[0],b[1]]]}}
  if(ges.type==='two'){const a=draft?.two&&!ges.own?draft.a:(ges.own=true,snap(W(...ges.q)));draft={two:true,a,b:snap(W(...q),a)}}
  if(ges.type==='move'){
    const d=[(q[0]-ges.q[0])/cam.k,(q[1]-ges.q[1])/cam.k];
    if(ges.g==='room'){
      const r=room();ges.take.forEach(t=>t.put(d));const x=G.snapRoom(r,plan,14/cam.k);if(x[0]||x[1])ges.take.forEach(t=>t.put([d[0]+x[0],d[1]+x[1]]));
    }
    if(ges.g==='item'){const i=item(),v=[(q[0]-ges.last[0])/cam.k,(q[1]-ges.last[1])/cam.k];if(i.type==='wall'||i.type==='line')G.moveEnds(plan,i,['a','b'],...v);else if(i.type==='furniture'){i.p=[ges.at[0]+d[0],ges.at[1]+d[1]];againstWall(i,14/cam.k)}else G.moveItem(i,...v)}
    if(ges.g==='spin'){const i=item(),p=W(...q),d=(Math.atan2(p[1]-i.p[1],p[0]-i.p[0])*180/Math.PI+270)%360,n=Math.round(d/45)*45;i.rot=(Math.abs(d-n)<6?n:Math.round(d/5)*5)%360}
    if(ges.g.startsWith('size:')){
      const i=item(),b=ges.box||(ges.box={pts:G.boxPts(i),k:+ges.g[5]}),o=b.pts[(b.k+2)%4],t=(i.rot||0)*Math.PI/180,c=Math.cos(t),n=Math.sin(t),p=W(...q),x=p[0]-o[0],y=p[1]-o[1],cm=v=>Math.max(.1,Math.round(Math.abs(v)*100)/100),sx=b.k===1||b.k===2?1:-1,sy=b.k>1?1:-1,w=cm(Math.max(.1,(x*c+y*n)*sx)),l=cm(Math.max(.1,(-x*n+y*c)*sy)),u=sx*w/2,v=sy*l/2;
      i.w=w;i.l=l;i.p=[o[0]+u*c-v*n,o[1]+u*n+v*c];
    }
    if(ges.g.startsWith('end:')){
      const i=item(),k=ges.g[4],n=i.type==='wall'||i.type==='line'?G.node(plan,i,k):[[i,k]],o=i[k==='a'?'b':'a'],t=snap(W(...q),o,new Set(n.map(x=>x[0])));if(Math.hypot(t[0]-o[0],t[1]-o[1])>.05)G.moveEnds(plan,i,[k],t[0]-i[k][0],t[1]-i[k][1]);
    }
    if(ges.g.startsWith('corner:'))dragCorner(room(),+ges.g.slice(7),W(...q));
    if(ges.g==='opening')slideTo(ges,d);
  }
  ges.last=q;redraw();
});
function up(e){
  if(!ptr.delete(e.pointerId))return;const g=ges;
  if(g?.type==='pinch'){if(!ptr.size)ges=null;return}
  if(ptr.size)return;ges=null;if(!g)return;
  if(e.type==='pointercancel'){mark=null;if(g.type==='move'){dropped(g);commit()}if(draft?.rect||draft?.b||draft?.area||draft?.free){draft=null;render()}return}
  if(g.type==='move'){dropped(g);commit();return}
  if(g.type==='free'){const p=draft?.free;draft=null;const q=p&&p.length>8?tidy(p):null;if(q)finishRoom(q);else{render();toast('Draw once all the way around the room, back to where you started.')}return}
  if(g.type==='area'){
    const p=g.far&&draft?draft.pts:null,a=W(...g.q),area=p?[Math.min(p[0][0],p[2][0]),Math.min(p[0][1],p[2][1]),Math.max(p[0][0],p[2][0]),Math.max(p[0][1],p[2][1])]:[a[0],a[1],a[0],a[1]];
    if(p&&Math.min(area[2]-area[0],area[3]-area[1])<.15){draft=null;render();toast('Drag a bigger space, at least 15 cm each way.');return}
    const k=space1,{i,fits,need}=fitPiece(k,area);space1=draft=null;put(i);if(!fits)toast(`That space is small for it. It needs ${fmt(need[0])} × ${fmt(need[1])}.`);return;
  }
  if(g.type==='rect'){const p=g.far&&draft?draft.pts:(()=>{const[x,y]=W(...g.q);return[[x,y],[x+4,y],[x+4,y+3],[x,y+3]]})();finishRoom(p);return}
  if(g.type==='two'){
    if(g.far&&draft?.b){twoPoint(draft.a,draft.b);return}
    const p=W(...g.q);if(draft?.two)twoPoint(draft.a,snap(p,draft.a));else{select(null,true);draft={two:true,a:snap(p)};render()}
    return;
  }
  if(g.far){redraw();return}
  const p=W(...g.q);
  if(pick){const i=room().pts.findIndex(c=>{const s=S(c);return Math.hypot(s[0]-g.q[0],s[1]-g.q[1])<26});if(i>=0)pickCorner(i);return}
  if(tool==='Room'){
    if(!draft){draft={pts:[p]};render();return}
    const s=S(draft.pts[0]);
    if(draft.pts.length>2&&Math.hypot(s[0]-g.q[0],s[1]-g.q[1])<24){finishRoom(draft.pts);return}
    const c=snapCorner(p),l=S(draft.pts.at(-1)),n=S(c);if(Math.hypot(l[0]-n[0],l[1]-n[1])<8)return;
    draft.pts.push(c);draft.next=null;render();return;
  }
  if(tool!=='Select'){placeAt(p);return}
  const h=hit(...g.q);if(twice(h)){visitor(h.item);return}select(h);
}
view.addEventListener('pointerup',up);view.addEventListener('pointercancel',up);
view.addEventListener('wheel',e=>{
  e.preventDefault();const q=at(e);
  if(e.ctrlKey||e.metaKey||(e.deltaMode===0&&Math.abs(e.deltaY)>=100&&!e.deltaX))zoom(Math.exp(-Math.max(-60,Math.min(60,e.deltaY))*.008),...q);
  else{cam.x+=e.deltaX/cam.k;cam.y+=e.deltaY/cam.k;redraw()}
},{passive:false});
if('ongesturechange'in window&&!navigator.maxTouchPoints)for(const q of['#view','#view3','#lib']){      // trackpad pinch in Safari and the Mac app
  let z=1;const c=$(q);c.addEventListener('gesturestart',e=>{e.preventDefault();z=1});c.addEventListener('gestureend',e=>e.preventDefault());
  c.addEventListener('gesturechange',e=>{e.preventDefault();e.target.dispatchEvent(new WheelEvent('wheel',{deltaY:-Math.log(e.scale/z)/.008,ctrlKey:true,clientX:e.clientX,clientY:e.clientY,bubbles:true,cancelable:true}));z=e.scale});
}
document.addEventListener('keydown',e=>{
  if(dlg.open||atHome())return;const typingNow=/INPUT|SELECT/.test(e.target.tagName),z=(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z';
  if(held){if(e.key==='Escape')drop(false);return}
  if(e.key==='Escape'){if(lib&&!typing&&!draft&&!space1&&tool==='Select'){closeLib();return}if(typing){typing=false;render()}else if(draft||tool!=='Select'||pick||space1)ACTIONS.cancel();else select(null);return}
  if(typingNow)return;
  if(z){e.preventDefault();e.shiftKey?step(redo,undo):step(undo,redo);return}
  if(/separator|tablist/.test(e.target.getAttribute?.('role')||''))return;
  const i=sel?.kind==='item'?item():null,go={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(i&&G.isBox(i)){
    if(go){e.preventDefault();const d=e.shiftKey?.1:.01;edit(()=>{own(i);G.moveItem(i,go[0]*d,go[1]*d)});return}
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='d'){e.preventDefault();copyItem();return}
    if(e.key.toLowerCase()==='r'&&!e.metaKey&&!e.ctrlKey){ACTIONS.rotate();return}
  }
  if((e.key==='Delete'||e.key==='Backspace')&&exists()){e.preventDefault();({item:ACTIONS.delitem,opening:ACTIONS.delopening,diag:ACTIONS.deldiag,room:ACTIONS.delroom})[sel.kind]?.()}
});

// ---- Dialogs, files ----
function openCalc(id,apply){calc={id,v:{},f:0,typing:false,apply};calcView()}
function calcList(){
  calc=null;const g=[...new Set(PM.calc.CALCS.map(c=>c.group))];
  show(`<div class="head"><h2>Site calculator</h2><button class="link" data-d="close">Close</button></div><p class="note">Use the laser or type. Pick what you need to find.</p>${g.map(n=>`<h3>${n}</h3><ul class="list">${PM.calc.CALCS.filter(c=>c.group===n).map(c=>`<li><button class="item" data-d="pickcalc" data-id="${c.id}"><span>${c.name}</span></button></li>`).join('')}</ul>`).join('')}`);
}
const calcFmt=(r)=>r.type==='len'?fmt(r.v):r.type==='deg'?r.v.toFixed(1)+'°':r.type==='area'?fmtA(r.v):esc(r.v);
function calcView(){
  const c=PM.calc.find(calc.id),full=c.fields.every(f=>calc.v[f.id]>0),res=full?c.run(calc.v):null;
  show(`<div class="head"><h2>${c.name}</h2><button class="link" data-d="${calc.apply?'close':'calc'}">${calc.apply?'Cancel':'All'}</button></div><p>${c.about}</p>
  <svg class="pic" viewBox="0 0 165 118" aria-hidden="true"><path d="${c.pic.path}"/><path class="d" d="${c.pic.dash}"/>${c.pic.at.map(([t,x,y])=>`<text x="${x}" y="${y}">${t}</text>`).join('')}</svg>
  ${c.fields.map((f,i)=>{const v=calc.v[f.id],live=calc.f===i,s=v>0?f.type==='deg'?v.toFixed(1)+'°':fmt(v):'Not measured';return live&&calc.typing?`<form id="cform" class="meas live"><label class="cap" for="cv">${f.label}</label><div class="in"><input id="cv" autocomplete="off" inputmode="${plan.unit==='ft'&&f.type==='len'?'text':'decimal'}" value="${v>0?esc(s.replace(/ [cm]?m$|°/,'')):''}"><button class="pri">Set</button></div></form>`:`<div class="meas ${live?'live':''}"><div class="cap">${f.label}</div><div class="in"><button class="val ${v>0?'':'guess'}" data-d="cf" data-i="${i}">${s}</button><button class="out" data-d="ctype" data-i="${i}">Type</button></div></div>`}).join('')}
  ${res===null?`<p class="note">${link==='on'?'Press the laser button for each one.':'Connect the laser or type each one.'}</p>`:typeof res==='string'?`<p class="warn">${res}</p>`:`<div class="answer"><div class="cap">${res[0].name}</div><strong>${calcFmt(res[0])}</strong></div><ul class="list">${res.slice(1).map(r=>fact(r.name,calcFmt(r))).join('')}</ul>${calc.apply&&c.apply?'<button class="pri wide" data-d="capply">Use for this corner</button>':''}`}`);
  if(calc.typing){const i=$('#cv');i.focus();i.select()}
}
function calcSet(v){
  const c=PM.calc.find(calc.id),f=c.fields[calc.f];if(!(v>0)||(f.type==='deg'&&v>=180)){toast('Enter a value above zero.');return}
  calc.v[f.id]=v;calc.typing=false;const n=c.fields.findIndex(x=>!(calc.v[x.id]>0));if(n>=0)calc.f=n;else calc.f=-1;calcView();
}
function calcReading(mode,v){
  const f=PM.calc.find(calc.id).fields[calc.f];if(!f)return;if((mode===1)!==(f.type==='deg')){const p=dlg.querySelector('.note');if(p)p.textContent=f.type==='deg'?'This one needs an angle. Switch the laser to angle mode.':'This one needs a length. Switch the laser to distance mode.';return}
  calcSet(v);
}
function show(html){dlg.innerHTML=html;if(!dlg.open)dlg.showModal()}
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
// ---- Start page: new project, recent projects ----
const home=$('#home'),OPEN=KEY+'-open',atHome=()=>!home.hidden;
const seen={set:v=>{try{v?sessionStorage.setItem(OPEN,v):sessionStorage.removeItem(OPEN)}catch{}},get:()=>{try{return sessionStorage.getItem(OPEN)}catch{}}};
// iPhone and iPad (which calls itself a Mac), in the browser and not yet on the Home Screen
const apple=(/iPhone|iPad|iPod/.test(navigator.userAgent)||/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1)&&!navigator.standalone&&!navigator.bluetooth&&!matchMedia('(display-mode:standalone)').matches;
let seek='';
const titled=()=>{document.title=atHome()?'Space Trace':plan.name+' - Space Trace'};
function closeHome(){seen.set(plan.id);if(!atHome())return;home.hidden=true;titled();for(const e of document.querySelectorAll('header,main'))e.inert=false;$('#stage').append($('#toast'));draw3()}
function openHome(){
  if(held)drop(false);if(lib)closeLib(true);if(draft||tool!=='Select')ACTIONS.cancel();select(null);seen.set(null);seek='';
  home.hidden=false;for(const e of document.querySelectorAll('header,main'))e.inert=true;$('#toast').classList.remove('on');home.append($('#toast'));homeView();titled();home.scrollTop=0;
}
const when=t=>{
  const d=new Date(t),n=new Date(),day=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()),ago=Math.round((day(n)-day(d))/864e5),h=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
  return ago<=0?'Today, '+h:ago===1?'Yesterday, '+h:d.toLocaleDateString([],{day:'numeric',month:'short',...(d.getFullYear()===n.getFullYear()?{}:{year:'numeric'})});
};
const about=p=>{const n=p.rooms.length;return n?`${n} ${n===1?'room':'rooms'}, ${G.fmtArea(p.rooms.reduce((s,r)=>s+G.area(r.pts),0),p.unit)}`:G.bounds(p)?'No rooms yet':'Nothing drawn yet'};
const mine=()=>plans.filter(p=>!p.temp).sort((a,b)=>b.updated-a.updated);
const plus='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg>',dots='<svg viewBox="0 0 24 24" aria-hidden="true"><path class="b" d="M5 12h.01M12 12h.01M19 12h.01" stroke-linecap="round"/></svg>';
function homeView(){
  const all=mine(),back=all.includes(plan);
  $('#homein').innerHTML=`<div class="top"><h1>${PM.logo.line}</h1>${back?`<button data-h="back">Back to ${esc(plan.name)}</button>`:''}</div>
  <div class="start"><button class="fresh" data-h="new">${plus}<span>New project</span></button>
    <button data-h="code"><strong>Open with a code</strong><span>Sent from your tablet, phone or computer</span></button>
    <button data-h="file"><strong>Open a backup file</strong><span>A .json file saved from Space Trace</span></button></div>
  <div class="rhead"><h2>Recent projects</h2>${all.length>6?`<input id="seek" type="search" placeholder="Find a project" aria-label="Find a project" autocomplete="off" value="${esc(seek)}">`:''}</div>
  <ul class="cards" id="cards"></ul>${apple?'<div class="tip"><p><strong>Use Space Trace like an app.</strong> Add it to your Home Screen. It opens full screen and works without internet.</p><button data-h="add">Show me how</button></div>':''}`;
  cards();
}
function cards(){
  const all=mine(),q=seek.trim().toLowerCase(),l=all.filter(p=>p.name.toLowerCase().includes(q));
  $('#cards').innerHTML=l.map(p=>`<li><button class="proj" data-h="open" data-id="${esc(p.id)}"><canvas data-pic="${esc(p.id)}" aria-hidden="true"></canvas><strong>${esc(p.name)}</strong><span>${about(p)}</span><span>${when(p.updated)}</span></button><button class="icon more" data-h="more" data-id="${esc(p.id)}" aria-label="More for ${esc(p.name)}" title="More">${dots}</button></li>`).join('')||`<li class="none">${all.length?'No project has that name.':'Your projects will appear here. Press New project to begin.'}</li>`;
  watch.disconnect();for(const c of home.querySelectorAll('canvas'))watch.observe(c);
}
// Small drawings of each project, made only when a card comes into view.
const watch=new IntersectionObserver(l=>{for(const e of l)if(e.isIntersecting){watch.unobserve(e.target);const p=plans.find(x=>x.id===e.target.dataset.pic);if(p)try{thumb(e.target,p)}catch(err){console.warn(err)}}},{root:home,rootMargin:'200px'});
function thumb(c,p){
  const w=c.clientWidth||240,h=c.clientHeight||180,z=Math.min(2,devicePixelRatio||1),b=G.bounds(p),x=c.getContext('2d');c.width=w*z;c.height=h*z;if(!b)return;
  const k=Math.min((w-28)/Math.max(.5,b[2]-b[0]),(h-28)/Math.max(.5,b[3]-b[1]),90),v=[(b[0]+b[2])/2-w/2/k,(b[1]+b[3])/2-h/2/k];
  x.setTransform(k*z,0,0,k*z,-v[0]*k*z,-v[1]*k*z);
  D.paint(x,{...p,items:p.items.filter(i=>!['grid','dim','section','text'].includes(i.type)),show:{...p.show,dims:false,contours:false,shade:false,centre:false}},[...v,v[0]+w/k,v[1]+h/k],k,{names:false,plain:true});
}
const freeName=(n,skip)=>{const has=x=>plans.some(p=>p!==skip&&!p.temp&&p.name===x);if(!has(n))return n;let i=2;while(has(`${n} (${i})`))i++;return`${n} (${i})`};
function addDialog(){
  show(`<div class="head"><h2>Add to Home Screen</h2><button class="link" data-d="close">Close</button></div><ol class="steps"><li>Tap the <strong>Share</strong> button <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M8 10H5v11h14V10h-3"/></svg>. On newer iPhones, tap the <strong>menu button</strong> next to the web address first.</li><li>Choose <strong>Add to Home Screen</strong>. If you do not see it, tap <strong>View More</strong> or scroll down.</li><li>Tap <strong>Add</strong>, then open Space Trace from its new icon.</li></ol>${mine().length?'<p class="note">The Home Screen app starts with an empty list. To move a project across, open it here, press Export, then Send to computer, and type the code in the app.</p>':''}`);
}
function newDialog(){
  let i=mine().length+1;while(plans.some(p=>!p.temp&&p.name==='Project '+i))i++;
  const last=mine()[0]||plan,W=[.1,.15,.2,.23,.3];if(!W.some(w=>Math.abs(w-last.wall)<.001)){W.push(last.wall);W.sort((a,b)=>a-b)}
  show(`<form id="newp"><div class="head"><h2>New project</h2><button type="button" class="link" data-d="close">Cancel</button></div>
  <div class="field"><label for="np">Project name</label><input id="np" maxlength="60" autocomplete="off" value="Project ${i}"></div>
  <div class="field"><label for="nu">Measure in</label><select id="nu">${[['cm','Centimetres'],['m','Metres'],['mm','Millimetres'],['ft','Feet and inches']].map(([k,t])=>`<option value="${k}" ${k===last.unit?'selected':''}>${t}</option>`).join('')}</select></div>
  <div class="field"><label for="nw">Wall thickness</label><select id="nw">${W.map(w=>`<option value="${w}" ${Math.abs(w-last.wall)<.001?'selected':''}>${+(w*100).toFixed(1)} cm (${+(w/.0254).toFixed(1)} in)</option>`).join('')}</select></div>
  <p class="note">You can change all of these later.</p><button class="pri wide">Start drawing</button></form>`);
  $('#np').select();
}
function makeProject(){
  const last=mine()[0]||plan,p=G.newPlan($('#np').value.trim()||$('#np').defaultValue);p.unit=$('#nu').value;p.wall=+$('#nw').value;p.show={...last.show};
  plans=plans.filter(x=>!x.temp);plans.push(p);dlg.close();openPlan(p);navigator.storage?.persist?.().catch(()=>{});
}
function moreDialog(id){
  const p=plans.find(x=>x.id===id),n=`data-id="${esc(id)}"`;if(!p)return;
  show(`<div class="head"><h2>${esc(p.name)}</h2><button class="link" data-d="close">Close</button></div>
  <form class="field" id="ren" ${n}><label for="pn">Project name</label><div class="meas"><input id="pn" maxlength="60" autocomplete="off" value="${esc(p.name)}"><button>Rename</button></div></form>
  <ul class="list"><li><button class="item" data-d="open" ${n}><span>Open</span></button></li><li><button class="item" data-d="send" ${n}><span>${sendName}</span></button></li><li><button class="item" data-d="copy" ${n}><span>Make a copy</span></button></li><li><button class="item del" data-d="del" ${n}><span>Delete</span></button></li></ul>`);
}
home.addEventListener('click',e=>{const b=e.target.closest('[data-h]');if(b)({new:newDialog,code:codeDialog,add:addDialog,file:()=>$('#file').click(),back:closeHome,open:()=>openPlan(plans.find(p=>p.id===b.dataset.id)),more:()=>moreDialog(b.dataset.id)})[b.dataset.h]()});
home.addEventListener('input',e=>{if(e.target.id==='seek'){seek=e.target.value;cards()}});

// ---- Send to another device: the plan waits up to 10 minutes behind a 6 digit code ----
const API='https://plan-api.teamfourfolds.work',hand=matchMedia('(pointer:coarse)').matches,sendName=hand?'Send to computer':'Send to tablet or phone';
let sent=0;
async function ask(method,path,body,ms=20000){
  const r=await fetch(API+path,{method,body,signal:AbortSignal.timeout(ms)}),d=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(Error('Transfer '+r.status),{status:r.status});return d;
}
async function sendPlan(p){
  const me=++sent,here=()=>me===sent&&dlg.open&&!!$('#sending'),head=`<div class="head" id="sending"><h2>${sendName}</h2><button class="link" data-d="close">Close</button></div>`,id=`data-id="${esc(p.id)}"`;
  const fail=t=>show(`${head}<p class="warn">${t}</p><div class="row"><button class="pri" data-d="send" ${id}>Try again</button><button data-d="sendfile" ${id}>Save backup file</button></div>`);
  show(`${head}<p role="status">Sending ${esc(p.name)}</p>`);
  let a;try{a=await ask('POST','/send',JSON.stringify(p))}catch(e){console.warn(e);if(here())fail(e.status===413?'This project is too large to send. Save the backup file and copy it across instead.':e.status===429?'Too many projects were sent from here in the last ten minutes. Wait a little, then try again.':'The project could not be sent. Check the internet connection, then try again.');return}
  if(!here())return;const end=performance.now()+a.life,other=hand?'the computer':'the other device';
  show(`${head}<p>On ${other}, open <strong>plan.teamfourfolds.work</strong>, press <strong>Open with a code</strong> and type:</p><p class="code" aria-label="${[...a.code].join(' ')}">${a.code.slice(0,3)} ${a.code.slice(3)}</p><p class="note" id="wait" role="status"></p>`);
  for(let n=0;here();n++){
    const left=Math.ceil((end-performance.now())/60000);
    if(n%3===0){
      let st='';try{st=(await ask('POST','/state/'+a.code,a.key,8000)).state}catch{}
      if(!here())return;
      if(st==='opened'){show(`${head}<p><strong>${esc(p.name)} is open on ${other}.</strong></p><p class="note">It is a separate copy. Changes here do not change it. The copy used for sending has been erased.</p><button class="pri wide" data-d="close">Done</button>`);return}
      if(st==='expired'||left<=0){fail('This code has stopped working. Nobody used it, and the project was erased from the sending service.');return}
    }
    const w=$('#wait'),t=`Works once, for ${left} more ${left===1?'minute':'minutes'}.`;if(w&&w.textContent!==t)w.textContent=t;
    await new Promise(r=>setTimeout(r,1000));
  }
}
function codeDialog(){
  show(`<form id="getc"><div class="head"><h2>Open with a code</h2><button type="button" class="link" data-d="close">Cancel</button></div>
  <p>On the device that has the project, press <strong>Export</strong>, then <strong>${hand?'Send to tablet or phone':'Send to computer'}</strong>. It shows six numbers.</p>
  <div class="field"><label for="gc">Code</label><input id="gc" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="9" placeholder="000 000"></div><p class="warn" id="gcw" role="alert" hidden></p><button class="pri wide">Open project</button></form>`);
  $('#gc').focus();
}
async function getPlan(){
  const code=$('#gc').value.replace(/\D/g,''),w=$('#gcw'),b=$('#getc .pri'),say=t=>{if(w.isConnected){w.textContent=t;w.hidden=!t;b.disabled=false;b.textContent='Open project'}};
  if(code.length!==6){say('Type all six numbers.');return}
  if(b.disabled)return;say('');b.disabled=true;b.textContent='Opening';let p;
  try{p=G.clean(await ask('GET','/plan/'+code))}
  catch(e){console.warn(e);say(e.status===404?'That code is not working. Check the numbers, or send the project again for a new code.':e.status===429?'Too many wrong codes. Wait ten minutes, then try again.':'The project could not be opened. Check the internet connection, then try again.');return}
  if(!w.isConnected)return;                              // cancelled: the code still works
  p.id=G.uid();p.name=freeName(p.name);plans=plans.filter(x=>!x.temp);plans.push(p);dlg.close();openPlan(p);
  ask('DELETE','/plan/'+code).catch(e=>console.warn(e));exportDialog(`${esc(p.name)} is here`);
}
function exportDialog(got){
  const left=plan.rooms.reduce((s,r)=>s+r.walls.filter(w=>!w.len).length,0);got=typeof got==='string'?got:'';
  show(`<div class="head"><h2>${got||'Export'}</h2><button class="link" data-d="close">${got?'Start editing':'Close'}</button></div>
  ${got?'<p>It is saved in your recent projects on this device. Save a file too, if you need one.</p>':`<button class="pri wide send" data-d="send" data-id="${esc(plan.id)}">${sendName}</button>`}
  ${left?`<p class="warn">${left} ${left===1?'wall is':'walls are'} not measured yet. Those lengths are marked with ~ in the files.</p>`:''}
  <ul class="list">${[['dwg','DWG drawing','AutoCAD 2000 and newer'],['dxf','DXF drawing','SketchUp and other CAD'],['pdf','PDF drawing','To scale, for printing'],['png','Plan picture','PNG, for sharing'],['shot3','3D picture','PNG of the 3D view'],['json','Backup file','Opens in Space Trace']].map(([k,a,b])=>`<li><button class="item" data-d="${k}"><span>${a}</span><span>${b}</span></button></li>`).join('')}</ul>`);
}
async function give(data,ext,type,from=plan){
  const name=(from.name.replace(/[\\/:*?"<>|\x00-\x1f]+/g,' ').trim()||'plan')+'.'+ext,file=new File([data],name,{type});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);
  toast(name+' saved to your downloads.');
}
const DLG={
  close:()=>dlg.close(),
  shot3:()=>{dlg.close();if(mode==='2d')setMode(small.matches?'3d':'both');setTimeout(picture3,400)},
  calc:calcList,pickcalc:b=>openCalc(b.dataset.id),cf:b=>{calc.f=+b.dataset.i;calc.typing=false;calcView()},ctype:b=>{calc.f=+b.dataset.i;calc.typing=true;calcView()},
  capply:()=>{const c=PM.calc.find(calc.id),v=c.result(c.run(calc.v)),f=calc.apply;dlg.close();f(v)},
  check:()=>{dlg.close();ACTIONS.check()},
  usereading:b=>{const v=readings[+b.dataset.i].v;dlg.close();if(sel&&field)setValue(v);else toast('Select a wall first, then use the reading.')},
  open:b=>{dlg.close();openPlan(plans.find(p=>p.id===b.dataset.id))},
  send:b=>sendPlan(plans.find(p=>p.id===b.dataset.id)||plan),
  sendfile:b=>{const p=plans.find(x=>x.id===b.dataset.id)||plan;dlg.close();give(JSON.stringify(p),'json','application/json',p)},
  copy:b=>{const p=G.clean(JSON.parse(JSON.stringify(plans.find(x=>x.id===b.dataset.id))));p.id=G.uid();p.name=freeName(p.name+' copy');p.updated=Date.now();plans.push(p);save();dlg.close();homeView();toast(p.name+' made.')},
  del:b=>{const p=plans.find(x=>x.id===b.dataset.id);show(`<div class="head"><h2>Delete ${esc(p.name)}?</h2></div><p>This removes the project and its ${p.rooms.length} ${p.rooms.length===1?'room':'rooms'} from this device. It cannot be undone.</p><div class="row"><button data-d="keep" data-id="${esc(p.id)}">Keep project</button><button class="del" data-d="really" data-id="${esc(p.id)}">Delete project</button></div>`)},
  keep:b=>moreDialog(b.dataset.id),
  really:b=>{plans=plans.filter(p=>p.id!==b.dataset.id);if(!plans.length)plans=[blank()];if(!plans.includes(plan))usePlan(mine()[0]||plans[0]);else save();dlg.close();homeView()},
  pdf:()=>{dlg.close();give(PM.out.pdf(plan,new Date(),PM.out.backdrop(plan)).bytes,'pdf','application/pdf')},
  png:async()=>{dlg.close();try{give(await PM.out.png(plan),'png','image/png')}catch(e){console.warn(e);toast('The picture could not be made. Try the PDF instead.')}},
  dxf:()=>{dlg.close();give(PM.out.dxf(plan),'dxf','application/dxf')},
  dwg:async()=>{dlg.close();if(!PM.dwg)toast('Making the DWG drawing.');const p=plan;try{give(await PM.out.dwg(p),'dwg','application/acad',p)}catch(e){console.warn(e);toast('The DWG could not be made. Connect to the internet once and try again, or use DXF.')}},
  json:()=>{dlg.close();give(JSON.stringify(plan),'json','application/json')},
  search:()=>{dlg.close();finder.connect(false)},all:()=>{dlg.close();finder.connect(true)},off:()=>{dlg.close();finder.disconnect()},
};
dlg.addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(b)DLG[b.dataset.d](b)});
dlg.addEventListener('close',()=>{if(!dlg.open)calc=null});
dlg.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='cform'){const f=PM.calc.find(calc.id).fields[calc.f],t=$('#cv').value;calcSet(f.type==='deg'?parseFloat(t.replace(',','.')):G.parse(t,plan.unit));return}
  if(e.target.id==='newp'){makeProject();return}if(e.target.id==='getc'){getPlan();return}
  const p=plans.find(x=>x.id===e.target.dataset.id),v=$('#pn').value.trim();if(p&&v){p.name=v;save();render();dlg.close();if(atHome())homeView()}});
$('#file').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const p=G.clean(JSON.parse(await f.text()));p.id=G.uid();p.name=freeName(p.name);plans=plans.filter(x=>!x.temp);plans.push(p);dlg.close();openPlan(p);toast(p.name+' opened.')}
  catch(err){dlg.close();toast('That file could not be opened. Choose a Space Trace backup file, ending in .json.')}
});

// ---- Laser ----
async function stayAwake(){                             // the screen must not sleep in the middle of a survey
  try{if(link==='on'&&!awake&&document.visibilityState==='visible'){awake=await navigator.wakeLock?.request('screen');awake?.addEventListener('release',()=>{awake=null})}else if(link==='off'&&awake)awake.release()}catch(e){console.warn(e)}
}
document.addEventListener('visibilitychange',stayAwake);
const finder=new PM.ble.RangeFinder((s,msg,o)=>{
  if(s==='connecting'||s==='on'&&o?.fresh){if(!dlg.open)PM.card.show(s,finder.name);else if(s==='on')toast(finder.name+' connected.')}else if(s==='off')PM.card.show('fail');
  link=s;stayAwake();const b=$('#link'),t={off:'Connect laser',connecting:'Connecting',on:'Laser connected',lost:'Reconnecting'}[s];
  b.dataset.state=s;b.lastElementChild.textContent=t;b.setAttribute('aria-label',t);b.title=t;
  if(msg)toast(msg);if(!typing&&!ges)render();
},onReading);
function linkDialog(){
  if(link==='on'||link==='lost')show(`<div class="head"><h2>Laser connected</h2><button class="link" data-d="close">Close</button></div><p>Select a wall, then press the button on the range finder. The wall takes that length and the next wall is selected.</p><p>Area mode adds a whole rectangle room from its two readings. Volume mode adds the ceiling height too.</p>${readings.length?`<h3>Last readings</h3><ul class="list">${readings.slice(0,8).map((x,i)=>`<li><div class="item"><span>${x.mode===1?x.v.toFixed(1)+'°':x.mode===3||x.mode===4?'Area or volume':fmt(x.v)}</span><span>${new Date(x.t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</span></div>${[1,3,4].includes(x.mode)?'':`<button class="link" data-d="usereading" data-i="${i}">Use</button>`}</li>`).join('')}</ul>`:''}<p class="note">${finder.native||globalThis.STshell?'This range finder connects by itself when you turn it on. Disconnect stops that.':''}</p><button data-d="off">Disconnect</button>`);
  else if(!finder.supported)show(`<div class="head"><h2>Bluetooth is not available here</h2><button class="link" data-d="close">Close</button></div><p>Browsers on iPhone and iPad, and Safari, cannot connect to the laser. Use the Space Trace app, or open this page in Google Chrome on an Android device, Mac or Windows computer.</p><p>You can still draw here and type the lengths.</p>`);
  else show(`<div class="head"><h2>Connect the laser</h2><button class="link" data-d="close">Close</button></div><p>Turn on the range finder and its Bluetooth, and close the FNIRSI app.</p><div class="row"><button class="pri" data-d="search">Find range finder</button><button data-d="all">Show all devices</button></div>`);
}
$('#link').onclick=linkDialog;small.addEventListener('change',render);tiny.addEventListener('change',render);$('#plans').onclick=openHome;$('#export').onclick=()=>exportDialog();
$('#undo').onclick=()=>step(undo,redo);$('#redo').onclick=()=>step(redo,undo);
$('#zin').onclick=()=>zoom(1.3);$('#zout').onclick=()=>zoom(1/1.3);$('#fit').onclick=fit;
$('#link').setAttribute('aria-label','Connect laser');

load();learn();render();
$('#go3').onclick=ACTIONS.mode3;$('#wide3').onclick=()=>setMode(mode==='3d'?'both':'3d');$('#shut3').onclick=()=>setMode('2d');
{let m='2d';try{m=localStorage.getItem(KEY+'-view')||'2d'}catch{}if(m!=='2d')setMode(small.matches?'2d':m)}
new ResizeObserver(()=>{if(!sized){sized=true;fit()}else{keepVisible();redraw()}}).observe($('#stage'));
new ResizeObserver(draw3).observe($('#space'));
if(plan.temp||seen.get()!==plan.id)openHome();              // a tab the tablet reloads by itself goes straight back to the drawing
if(location.protocol.startsWith('http')){
  const l=document.createElement('link');l.rel='manifest';l.href='manifest.webmanifest';document.head.append(l);
  navigator.serviceWorker?.register('sw.js').catch(e=>console.warn(e));
}
// Asked for from outside: app shortcuts (?do=new) and the menus of the Mac and Windows apps
const inText=()=>{const e=document.activeElement;return e?.tagName==='INPUT'&&e.offsetWidth>0};
const DO={new:()=>{openHome();newDialog()},code:()=>{openHome();codeDialog()},file:()=>$('#file').click(),home:openHome,export:()=>{if(!atHome()&&!$('#export').disabled)exportDialog()},send:()=>{if(!atHome())sendPlan(plan)},laser:()=>{if(!atHome())linkDialog()},'3d':()=>{if(!atHome())ACTIONS.mode3()},in:()=>zoom(1.3),out:()=>zoom(1/1.3),fit:()=>fit(),
  undo:()=>inText()?document.execCommand('undo'):atHome()||dlg.open||step(undo,redo),redo:()=>inText()?document.execCommand('redo'):atHome()||dlg.open||step(redo,undo)};
const run=n=>{if(!Object.hasOwn(DO,n)||held)return false;if(dlg.open&&!/do$/.test(n))dlg.close();DO[n]();return true};
{const q=new URLSearchParams(location.search).get('do');if(q){history.replaceState(null,'',location.pathname);if(q==='new'||q==='code')run(q)}}
// The keyboard of a phone covers the page instead of shrinking it: give the drawing and the boxes only the space that is left.
{const v=visualViewport,tall={};let keys=false,was=null;const fitKeys=()=>{const e=document.activeElement,full=tall[innerWidth]=Math.max(tall[innerWidth]||0,innerHeight),k=full-v.height>120&&v.scale<1.05&&/^(INPUT|TEXTAREA|SELECT)$/.test(e?.tagName);if(!k&&!keys)return;if(k&&!keys)was={...cam};keys=k;document.body.toggleAttribute('data-keys',k);document.body.style.height=k?v.height+'px':'';document.body.style.setProperty('--seen',v.height+'px');if(k){scrollTo(0,0);e.scrollIntoView({block:e.closest('#panel')?'center':'nearest'})}else if(was){const c=was;was=null;setTimeout(()=>{cam=c;keepVisible();redraw()},80)}};fitKeys();v?.addEventListener('resize',fitKeys);v?.addEventListener('scroll',()=>{if(keys)scrollTo(0,0)});document.addEventListener('focusin',()=>{if(keys)setTimeout(fitKeys,60)})}
setTimeout(()=>finder.auto(),600);
// The back button of an Android device: close what is on top, then go to the projects. false: nothing left to close.
const back=()=>{if(dlg.open)dlg.close();else if(PM.card.up)PM.card.hide();else if(atHome())return false;else if(lib)closeLib();else if(draft||tool!=='Select')ACTIONS.cancel();else if(sel)select(null);else if(mode==='3d')setMode('2d');else openHome();return true};
PM.app={back,get finder(){return finder},do:run,onReading,toScreen:S,put:(k,p)=>{const[w,l]=G.PIECES[k],i={type:'furniture',piece:k,p,w,l,rot:0};againstWall(i,.45);greet(i);put(i)},open:(type,style,p)=>{const w=wallAt(p,.5);putOpening(w.h,w.w,type,w.s,style)},hit:p=>hit(...S(p)),get space(){return space},get plan(){return plan},get sel(){return sel}};
})(globalThis.PM=globalThis.PM||{});
