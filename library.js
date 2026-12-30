// Furniture, doors and windows. Each one is built from simple solids, and those solids
// give the plan symbol, the 3D model and the thumbnail. Sizes are metres.
// Furniture: x across, y from back (-) to front (+), centred. Openings: s along the wall
// from the left, d through the wall from the inside face, with the swing on the minus side.
(function(PM){
'use strict';
let out,xf=null;                                       // the solids of the piece being built, and where they go
const put=s=>{if(xf)s.xf=xf;out.push(s)};
// Runs fn in its own coordinates, moved to x,y and turned by quarter turns or any angle.
const at=(x,y,deg,fn)=>{const c=Math.cos(deg*Math.PI/180),s=Math.sin(deg*Math.PI/180),old=xf,f=([a,b])=>[x+a*c-b*s,y+a*s+b*c];xf=old?p=>old(f(p)):f;fn();xf=old};
// Solids: box, any outline, soft box (rounded and padded), loft through rounded sections, cylinder, tube.
const R=(x,y,w,l,z0,z1,o)=>put({poly:[[x,y],[x+w,y],[x+w,y+l],[x,y+l]],z0,z1,...o});
const P=(poly,z0,z1,o)=>put({poly,z0,z1,...o}),Ln=(...pts)=>put({line:pts});
const Lo=(sec,o)=>put({loft:sec,...o});                // sections [cx,cy,w,l,z,corner radius]; going back down makes it hollow
const S=(x,y,w,l,z0,z1,r=.05,b=.03,o)=>{const c=x+w/2,d=y+l/2,k=Math.min(b,(z1-z0)/2.5,w/4,l/4),q=Math.min(r,w/2,l/2);Lo([[c,d,w-k,l-k,z0,q*.8],[c,d,w,l,z0+k/2,q],[c,d,w,l,z1-k,q],[c,d,w-1.5*k,l-1.5*k,z1,q*.8]],o)};
const C=(x,y,rx,ry,z0,z1,o)=>Lo([[x,y,2*rx,2*ry,z0,9],[x,y,2*rx,2*ry,z1,9]],o);
const T=(p,q,r,r2=r,o)=>put({tube:[p,q],r,r2,plan:false,...o});
const no={plan:false},glass={glass:true},soft={tone:.94},mid={tone:.82},dark={tone:.42};
const bowl=(cx,cy,w,l,top,deep,r,t=.012,o)=>Lo([[cx,cy,w,l,top-deep-t,.004],[cx,cy,w,l,top,.004],[cx,cy,w-2*t,l-2*t,top,r],[cx,cy,w*.86-2*t,l*.86-2*t,top-deep,r]],{tone:.9,...o});
// A slab with a row of openings cut out of it, left as one seamless piece.
const slab=(x,y,w,l,z0,z1,holes,o)=>{
  const g='s'+out.length,q={...o,g},line=o?.plan!==false;let a=x;const hs=holes.map(([cx,cy,hw,hl])=>[cx-hw/2,cy-hl/2,hw,hl]).sort((m,n)=>m[0]-n[0]);
  for(const[hx,hy,hw,hl]of hs){if(hx>a)R(a,y,hx-a,l,z0,z1,{...q,plan:false});if(hy>y)R(hx,y,hw,hy-y,z0,z1,{...q,plan:false});if(hy+hl<y+l)R(hx,hy+hl,hw,y+l-hy-hl,z0,z1,{...q,plan:false});a=hx+hw}
  if(a<x+w)R(a,y,x+w-a,l,z0,z1,{...q,plan:false});if(line)Ln([x,y],[x+w,y],[x+w,y+l],[x,y+l],[x,y]);
};
const legs=(x,y,w,l,h,r=.022,i=.05)=>{for(const a of[x+i,x+w-i])for(const b of[y+i,y+l-i])T([a,b,0],[a,b,h],r*.65,r)};
const feet=(x,y,w,l,h=.08)=>legs(x,y,w,l,h,.025,.07);
const top=(x,y,w,l,h,o)=>{const t=.035;legs(x,y,w,l,h-t-.06,.026,.06);const a=.025;R(x+a,y+a,w-2*a,.02,h-t-.06,h-t,no);R(x+a,y+l-a-.02,w-2*a,.02,h-t-.06,h-t,no);for(const b of[x+a,x+w-a-.02])R(b,y+a+.02,.02,l-2*a-.04,h-t-.06,h-t,no);for(const c of[x+.06,x+w-.06])for(const d of[y+.06,y+l-.06])R(c-.015,d-.015,.03,.03,h-t-.06,h-t,no);S(x,y,w,l,h-t,h,.03,.008,o)};
const pillar=(x,y,h,r,foot)=>{Lo([[x,y,2*foot,2*foot,0,9],[x,y,2*foot,2*foot,.015,9],[x,y,2*r+.02,2*r+.02,.04,9]],no);T([x,y,.04],[x,y,h],r)};
const round=(x,y,r,h,o)=>{pillar(x,y,h-.03,.035,r*.5);Lo([[x,y,2*r-.02,2*r-.02,h-.03,9],[x,y,2*r,2*r,h-.015,9],[x,y,2*r,2*r,h,9]],o)};
const chairIn=(s=.44)=>{                               // back of the chair at the top
  const h=s/2;for(const a of[-h+.03,h-.03])for(const b of[-h+.03,h-.03])T([a,b*1.08,0],[a*.94,b*.94,.43],.011,.016);
  S(-h,-h,s,s,.43,.475,.07,.02,soft);for(const a of[-h+.06,h-.06])T([a,-h+.035,.475],[a,-h+.035,.6],.011);S(-h+.02,-h+.015,s-.04,.04,.6,.84,.02,.012);
};
const TURN={n:0,e:90,s:180,w:270},chair=(x,y,side,s)=>at(x,y,TURN[side],()=>chairIn(s));
const ring=(n,r,f)=>{for(let i=0;i<n;i++){const a=i/n*2*Math.PI-Math.PI/2;f(r*Math.cos(a),r*Math.sin(a),a*180/Math.PI+90)}};
const stool=(x,y,h=.46,r=.17)=>{for(let i=0;i<4;i++){const a=(i+.5)*Math.PI/2,c=Math.cos(a),s=Math.sin(a);T([x+c*r*.95,y+s*r*.95,0],[x+c*r*.6,y+s*r*.6,h-.045],.01,.013)}Lo([[x,y,2*r-.03,2*r-.03,h-.045,9],[x,y,2*r,2*r,h-.02,9],[x,y,2*r-.03,2*r-.03,h,9]],soft)};
const swivelIn=()=>{
  Lo([[0,0,.09,.09,.055,9],[0,0,.07,.07,.12,9]],no);for(let i=0;i<5;i++){const a=i*1.2566,c=Math.cos(a),s=Math.sin(a);T([c*.042,s*.042,.09],[c*.25,s*.25,.07],.018,.012);Lo([[c*.262,s*.262,.05,.05,0,9],[c*.262,s*.262,.05,.05,.058,9]],{plan:false,tone:.5})}
  T([0,0,.12],[0,0,.42],.025);S(-.24,-.23,.48,.48,.42,.5,.1,.03,soft);T([0,-.2,.5],[0,-.2,.6],.022);S(-.21,-.225,.42,.055,.6,1.02,.027,.02);
  for(const x of[-.215,.215]){T([x,.02,.5],[x,.02,.64],.011);S(x-.03,-.1,.06,.25,.64,.665,.03,.008)}
};
const swivel=(x,y,side)=>at(x,y,TURN[side],swivelIn);
const front=(x,y,w,z0,z1,o={})=>{                      // a door or drawer front with its handle
  R(x+.004,y,w-.008,.018,z0+.004,z1-.004,no);if(o.bare)return;const c=x+w/2;
  if(o.tall){const a=o.left?x+.045:x+w-.045;R(a-.006,y+.018,.012,.016,(z0+z1)/2-.12,(z0+z1)/2+.12,{plan:false,tone:.5})}
  else R(c-Math.min(.07,w*.25),y+.018,Math.min(.14,w*.5),.016,z1-.05,z1-.038,{plan:false,tone:.5});
};
const cupboard=(x,y,w,l,z0,z1,cols,rows,o={})=>{       // carcass with fronts; the front faces +y
  const d=l-.034;if(z0>0)R(x+.02,y+.01,w-.04,d-.05,0,z0,{plan:false,tone:.7});R(x,y,w,d,z0,z1,no);if(!o.quiet)Ln([x,y],[x+w,y],[x+w,y+l],[x,y+l],[x,y]);
  for(let c=0;c<cols;c++)for(let r=0;r<rows;r++)front(x+c*w/cols,y+d,w/cols,z0+r*(z1-z0)/rows,z0+(r+1)*(z1-z0)/rows,{tall:o.tall,left:c%2===1,...o});
};
const sofa=(W,L,n)=>{                                  // feet, base, arms, back, then cushions between them
  const a=.17,b=.2;feet(-W/2,-L/2,W,L);S(-W/2,-L/2,W,L,.08,.27,.05,.015);
  for(const x of[-W/2,W/2-a])S(x,-L/2,a,L,.27,.61,.06,.04);S(-W/2+a,-L/2,W-2*a,b,.27,.78,.04,.04);
  const s=(W-2*a)/n;for(let i=0;i<n;i++){const x=-W/2+a+i*s;S(x,-L/2+b,s,L-b,.27,.44,.04,.035,soft);S(x+.015,-L/2+b,s-.03,.15,.44,.76,.05,.045,soft)}
};
const bed=(W,L,n)=>{
  R(-W/2,-L/2,W,.06,0,1.02);for(const x of[-W/2+.08,W/2-.08])for(const y of[-L/2+.2,L/2-.1])T([x,y,0],[x,y,.12],.02,.028);
  S(-W/2,-L/2+.06,W,L-.06,.12,.3,.03,.01);S(-W/2+.015,-L/2+.06,W-.03,L-.075,.3,.5,.06,.04,soft);
  const p=(W-.08*(n+1))/n;for(let i=0;i<n;i++)S(-W/2+.08+i*(p+.08),-L/2+.1,p,.4,.5,.63,.08,.05);S(-W/2+.015,-L/2+.56,W-.03,L-.58,.5,.57,.06,.03,{tone:.98});S(-W/2+.015,-L/2+.56,W-.03,.28,.57,.6,.04,.012,soft);
};
const books=(x,y,w,l,z,h,k)=>{let q=x+.02,i=k;while(q<x+w-.12){const t=.035+((i*37)%5)*.011,u=h*(.62+((i*53)%7)*.045);if((i*29)%6)R(q,y+.01,t,l*.75,z,z+u,{plan:false,tone:.8+((i*31)%4)*.05});q+=t+.002;i++}};
const shelf=(W,L,H,n,full=true)=>{
  const t=.025;for(const x of[-W/2,W/2-t])R(x,-L/2,t,L,0,H,no);R(-W/2+t,-L/2,W-2*t,.012,0,H,no);
  for(let i=0;i<=n;i++){const z=i===n?H-t:.06+i*(H-.06)/n;R(-W/2+t,-L/2+.012,W-2*t,L-.012,z,z+t,no);if(full&&i<n)books(-W/2+t,-L/2+.012,W-2*t,L-.03,z+t,(H-.06)/n-t,i*7+1)}
  Ln([-W/2,-L/2],[W/2,-L/2],[W/2,L/2],[-W/2,L/2],[-W/2,-L/2]);Ln([-W/2,-L/2],[W/2,L/2]);
};
const monitor=(x,y,z=.74)=>{S(x-.11,y-.08,.22,.16,z,z+.012,.02,.004,no);R(x-.02,y-.03,.04,.015,z+.012,z+.14,no);R(x-.29,y-.03,.58,.025,z+.14,z+.5,dark);S(x-.21,y+.12,.42,.13,z,z+.016,.015,.005,no)};
const tap=(x,y,z,h=.2,reach=.13)=>{T([x,y,z],[x,y,z+h],.011);T([x,y+.011,z+h-.012],[x,y+reach,z+h-.012],.009)};
const worktop=(W,D,holes)=>slab(-W/2,-D/2,W,D,.86,.9,holes);
const baseUnits=(W,D,holes=[],n=Math.max(1,Math.round(W/.6)))=>{   // cupboards under a worktop, hollow where a sink hangs
  const d=D-.054;R(-W/2+.01,-D/2+.02,W-.02,d-.07,0,.1,{plan:false,tone:.6});
  if(holes.length){R(-W/2,-D/2,W,d,.1,.66,{plan:false,g:'b'});slab(-W/2,-D/2,W,d,.66,.86,holes,{plan:false});}else R(-W/2,-D/2,W,d,.1,.86,no);
  for(let i=0;i<n;i++)front(-W/2+i*W/n,-D/2+d,W/n,.1,.86,{tall:true,left:i%2===1});worktop(W,D,holes);
};
const hob=(x,y,z,s=.52)=>{S(x-s/2,y-s/2,s,s,z,z+.01,.02,.003,{tone:.5});for(const a of[-s*.24,s*.24])for(const b of[-s*.23,s*.23])Lo([[x+a,y+b,s*.3,s*.3,z+.01,9],[x+a,y+b,s*.3,s*.3,z+.026,9],[x+a,y+b,s*.2,s*.2,z+.026,9],[x+a,y+b,s*.2,s*.2,z+.012,9]],{tone:.75})};
const wheel=(x,y,r,t,o)=>{T([x-t/2,y,r],[x+t/2,y,r],r,r,{tone:.4,...o});for(const k of[-1,1])T([x+k*t/2,y,r],[x+k*(t/2+.006),y,r],r*.6,r*.6,{tone:.85})};

// People: flat figures in 3D (drawn in people.js), and a matching figure seen from above in plan.
// Plan figures face +y, the front. Sizes are metres.
const pill=(a,b,r,r2=r)=>{const d=Math.atan2(b[1]-a[1],b[0]-a[0]),p=[];for(let i=0;i<=8;i++){const t=d+Math.PI/2+i/8*Math.PI;p.push([a[0]+r*Math.cos(t),a[1]+r*Math.sin(t)])}for(let i=0;i<=8;i++){const t=d-Math.PI/2+i/8*Math.PI;p.push([b[0]+r2*Math.cos(t),b[1]+r2*Math.sin(t)])}return p};
const blob=(x,y,a,b,n=2.6)=>Array.from({length:28},(_,i)=>{const t=i/14*Math.PI,c=Math.cos(t),s=Math.sin(t);return[x+a*Math.sign(c)*Math.abs(c)**(2/n),y+b*Math.sign(s)*Math.abs(s)**(2/n)]});
function planFigure(o){
  const k=o.k||1,f=[],w=(o.wide||.225),add=(...p)=>f.push(...p);
  if(o.sit){for(const x of[-.09,.09])add(pill([x,.36],[x*1.05,.5],.045,.05),pill([x,.02],[x,.38],.078,.066))}
  else if(o.step)add(pill([-.085,-.1],[-.085,-.3],.06,.045),pill([.085,.08],[.085,.3],.06,.05));
  else if(o.lie)add(pill([-.09,.1],[-.09,.85],.08,.055),pill([.09,.1],[.09,.85],.08,.055));
  else for(const x of[-.09,.09])add(pill([x,.05],[x*1.25,.17],.048,.046));
  if(o.dress)add(blob(0,o.sit?.12:.02,.235,o.sit?.27:.2,2));
  if(o.pack)add(blob(0,-.2,.15,.1,4));
  const arm=(s,h,e)=>{const a=[s*(w-.035),.0],m=e||[s*(w+.03),(h[1])*.45+.0];add(pill(m,h,.036,.03));add(blob(h[0],h[1]+.02,.03,.036,2));add(pill(a,m,.05,.04))};
  const A=o.arms||[[-w-.03,.12],[w+.03,.12]];A.forEach((h,i)=>h&&arm(i?1:-1,h,o.elbows?.[i]));
  add(blob(0,0,w,.115,2.7));if(o.strap)f.push({line:[[-.13,-.1],[.13,.1]]});
  if(o.bag)add(blob(w+.09,.12,.045,.13,5));if(o.box)add([[-.2,.26],[.2,.26],[.2,.54],[-.2,.54]]);if(o.book)add([[-.13,.27],[.13,.27],[.13,.42],[-.13,.42]]);if(o.phone)add([[-.045,.28],[.02,.28],[.02,.38],[-.045,.38]]);
  if(o.stick)f.push({line:[[w+.05,.2],[w+.09,.34]]});
  if(o.hair==='long')add(blob(0,-.075,.085,.09,2.2));if(o.hair==='bun')add(blob(0,-.125,.045,.045,2));add(blob(0,.025,.085,.105,2));if(o.cap)add(blob(0,.13,.07,.045,2.4),blob(0,.03,.09,.1,2));
  if(o.dog){f.push({line:[[w+.03,.14],[.52,.62]]});const x=.55,y=.72;add(pill([x,y+.18],[x,y+.24],.05,.03),pill([x,y-.14],[x,y+.1],.065,.075),pill([x-.01,y-.2],[x-.02,y-.3],.014,.01))}
  return k===1?f:f.map(p=>p.line?{line:p.line.map(([a,b])=>[a*k,b*k])}:p.map(([a,b])=>[a*k,b*k]));
}
const U=[[-.13,.3],[.13,.3]];                           // hands together in front
const FOLK={                                            // key: [name, plan figure, height, second plan figure]
  Person:['Man walking',{step:1,arms:[[-.25,.24],[.25,-.16]]},1.78],Woman:['Woman walking, bag',{step:1,dress:1,hair:'long',bag:1,strap:1},1.7],Stand:['Man standing',{},1.8],Lady:['Woman, long dress',{dress:1,hair:'bun'},1.72],Coat:['Man in coat and cap',{wide:.25,cap:1,arms:[[-.2,.06],[.2,.06]]},1.8],
  Phone:['Man on the phone',{arms:[[-.27,.12],[.12,.1]],elbows:[0,[.28,.16]],phone:0},1.8],Wave:['Waving',{arms:[[-.27,.12],[.4,.22]]},1.95],Point:['Pointing',{arms:[[-.27,.1],[.24,.55]]},1.78],Shop:['Woman shopping',{dress:1,bag:1,hair:'long'},1.7],Pack:['Traveller, backpack',{step:1,pack:1,strap:1,arms:[[-.14,.12],[.14,.12]]},1.78],
  Dog:['Man with dog',{dog:1,arms:[[-.27,.1],[.25,.16]]},1.8],DogW:['Woman with dog',{dog:1,dress:1,hair:'bun',arms:[[-.27,.1],[.25,.16]]},1.72],Stick:['Older person, stick',{stick:1,arms:[[-.24,.12],[.27,.22]]},1.62],Parent:['Parent and child',{arms:[[-.27,.1],[.33,.1]],hair:'long',dress:1},1.72,{k:.66,x:.5}],Pair:['Two people talking',{arms:[[-.24,.12],[.2,.3]],x:-.33},1.8,{x:.33,dress:1,hair:'long'}],
  Carry:['Carrying a box',{step:1,box:1,arms:[[-.19,.36],[.19,.36]]},1.78],Cook:['Working at a counter',{arms:[[-.13,.36],[.13,.42]]},1.72],Read:['Standing with a book',{book:1,arms:U},1.76],Violin:['Violin player',{dress:1,hair:'bun',arms:[[.05,.3],[.3,.3]],elbows:[[-.3,.16],0]},1.72],Jog:['Running',{step:1,arms:[[-.22,.24],[.24,-.2]]},1.74],
  Child:['Child running',{k:.7,step:1,arms:[[-.36,.1],[.36,.1]]},1.2],Kid:['Child standing',{k:.68},1.18],
  SketchMan:['Sketch, tall man',{wide:.28},1.9],SketchWoman:['Sketch, woman',{hair:'bun'},1.76],SketchKid:['Sketch, child',{k:.68},1.15],SketchDress:['Sketch, dress',{dress:1},1.72],
  Sit:['Sitting',{sit:1,arms:[[-.13,.3],[.13,.3]]},1.32],SitW:['Woman sitting',{sit:1,dress:1,hair:'bun',arms:U},1.3],SitPhone:['Sitting with phone',{sit:1,phone:1,arms:[[-.1,.27],[.02,.3]]},1.3],SitRead:['Sitting, reading',{sit:1,book:1,arms:U},1.3],SitType:['Sitting, working',{sit:1,arms:[[-.13,.4],[.13,.4]]},1.32],SitTalk:['Sitting, talking',{sit:1,arms:[[-.15,.28],[.28,.36]]},1.32],SitKid:['Child sitting',{sit:1,k:.78},1.08],Recline:['Relaxing',{lie:1,arms:[[-.2,.24],[.2,.24]]},1.1],Pianist:['Playing piano',{sit:1,dress:1,hair:'long',arms:[[-.2,.42],[.2,.42]]},1.3],
};
const SEATED=['Sit','SitW','SitPhone','SitRead','SitTalk'],WORKING=['SitType','SitRead','SitTalk'],STANDING=['Stand','Lady','Read','Phone','Coat','Shop'];
// Puts a figure at x,y, turned so that it faces deg (0 is the front), with its seat z above a normal chair.
function person(key,x,y,deg,z=0,near=.42){
  const f=FOLK[key];if(!f)return;const list=[];
  for(const o of[f[1],f[3]&&(key==='Pair'?{arms:[[-.2,.3],[.24,.12]],...f[3]}:{...f[3]})])if(o)for(const p of planFigure(o)){const m=([a,b])=>[a+(o.x||0),b];list.push(p.line?{line:p.line.map(m)}:p.map(m))}
  at(x,y,deg,()=>{for(const p of list)p.line?put({line:p.line,plan:true}):put({flat:true,plan:true,poly:p});put({bill:key,person:true,near,x:0,y:0,z,w:1.48,h:1.975,real:f[2],tops:list.filter(p=>!p.line)})});
}
// Who uses each piece, and where: [people to choose from, x, y, facing, seat height above a chair]
const n1=(W,s)=>Math.max(1,Math.round(W/s)),mid1=(W,s)=>{const n=n1(W,s);return-W/2+W*(Math.floor(n/2)+.5)/n};
const row=s=>(W,D)=>[SEATED,mid1(W,s),D/2+.2,180],work=(W,D)=>[WORKING,0,D/2+.2,180],before=(W,D)=>[['Cook','Stand','Lady'],W>1.2?-W*.2:0,D/2+.28,180],look=(W,D)=>[STANDING,0,D/2+.42,180];
const USE={
  Sofa:(W,D)=>[SEATED,-(W-.34)/4,-.02,0,-.02],Sofa3:(W,D)=>[SEATED,(W-.34)/3,-.02,0,-.02],SofaL:(W,D)=>[SEATED,W*.16,-D/2+.42,0,-.02],Armchair:(W,D)=>[SEATED,0,-.02,0,-.02],Lounge:(W,D)=>[['Recline'],0,-D/2+.36,0,-.02],Piano:(W,D)=>[['Pianist'],0,D/2+.36,180],Bookshelf:look,Fireplace:look,
  Bed:(W,D)=>[SEATED,W/2-.12,D*.2,270,.08],BedKing:(W,D)=>[SEATED,W/2-.12,D*.2,270,.08],BedSingle:(W,D)=>[SEATED,W/2-.12,D*.15,270,.08],Wardrobe:look,Dresser:(W,D)=>[['SitW','Sit'],0,D/2+.24,180],Drawers:look,
  Table:row(.72),Table4:row(.62),Table8:row(.72),TableR:(W,D)=>[SEATED,0,D/2+.2,180],TableBench:row(.6),Chair:()=>[SEATED,0,0,0],
  Counter:before,CounterPlain:before,Sink:before,Hob:before,Island:(W,D)=>[['SitTalk','Sit','SitW'],-W/2+W*.5/Math.max(2,Math.floor(W/.6)),D/2+.2,180,.2],Fridge:look,Washer:before,Basin:before,Vanity:before,
  Desk:work,DeskL:(W,D)=>{const s=Math.min(.7,D*.5,W*.5);return[WORKING,-W/2+s+.42,-D/2+s+.36,180]},Work4:(W,D)=>[WORKING,-W/2+W/n1(W,1.4)*.5,D/2+.22,180],OfficeChair:()=>[WORKING,0,0,0,.03],Meeting8:(W,D)=>[WORKING,mid1(W,.8),D/2+.24,180],MeetingR:(W,D)=>[WORKING,0,-D/2-.24,0],Reception:(W,D)=>[WORKING,0,-D/2-.12,0],Printer:look,Booth:(W,D)=>[['SitPhone'],0,-D/2+.27,0],
  Cafe2:(W,D)=>[SEATED,-W/2-.22,0,270],Cafe4:(W,D)=>[SEATED,0,D/2+.2,180],BoothSeat:(W,D)=>[SEATED,-W*.25,-D/2+.36,0],Bar:(W,D)=>[['SitTalk','SitW','Sit'],-W/2+W*1.5/Math.max(2,Math.floor(W/.6)),D/2+.27,180,.29],Display:look,BarStool:()=>[['SitTalk','SitW'],0,0,0,.29],Banquet:(W,D)=>[SEATED,0,-D/2-.24,0],
  Gondola:look,Rail:look,Checkout:(W,D)=>[['Cook','Stand'],W*.2,-D/2-.3,0],ShowTable:look,SchoolDesk:(W,D)=>[['SitKid'],mid1(W,.6),D/2+.24,180],Teacher:(W,D)=>[['SitType','Sit'],0,-D/2-.22,0],Board:(W,D)=>[['Point'],W*.25,.5,120],Library:look,Lab:(W,D)=>[['SitType'],mid1(W,.8),D/2+.2,180,.15],Lecture:(W,D)=>[SEATED,mid1(W,.55),D/2-.25,180],
  Hospital:(W,D)=>[['Stand','Lady'],W/2+.35,-D*.1,90],Couch:(W,D)=>[['Stand'],W/2+.35,0,90],Dental:()=>[['Recline'],0,-.25,0,0],Waiting:(W,D)=>[SEATED,mid1(W,.55),0,0],Wheelchair:()=>[['Sit','SitW'],0,-.08,0,.05],Treadmill:()=>[['Jog'],0,.2,180,.17],Pew:(W,D)=>[SEATED,-W*.25,.02,0],Bench:(W,D)=>[SEATED,-W*.2,.02,0],Sunbed:(W,D)=>[['Recline'],0,-D*.12,0,-.08],Parasol:()=>[SEATED,0,.68,180],TableTennis:(W,D)=>[['Cook'],-W/2-.4,0,270],Pool8:(W,D)=>[['Cook'],0,D/2+.35,180],Shower:null,
};
const users=i=>USE[i.piece]?.(i.w,i.l)?.[0]||[];

// A road car: a skin stretched over cross sections, with the lower edge rising over each wheel.
const mixAt=(k,y)=>{for(let i=1;i<k.length;i++)if(y<=k[i][0]){const[a,p]=k[i-1],[b,q]=k[i],t=(y-a)/(b-a),e=t*t*(3-2*t);return p+(q-p)*e}return k.at(-1)[1]};
function car(W,D,c){                                   // front at the back edge (-y), so it parks nose in
  const u=D/4.4,w=W/2,d=D/2,ax=[-d+c.over*u,d-c.over2*u],R0=c.wheel,arch=R0+.055,G=[],Y=[];
  const top=y=>mixAt(c.deck,y/u),half=y=>{const e=Math.min(1,(d-Math.abs(y))/(.5*u));return w*(.80+.20*Math.sqrt(Math.max(0,1-(1-e)**2)))};
  const low=y=>{let z=.2+.1*Math.max(0,(Math.abs(y)-d+.35)/.35)**2;for(const a of ax){const q=y-a;if(Math.abs(q)<arch)z=Math.max(z,R0+Math.sqrt(arch*arch-q*q))}return z};
  for(let i=0;i<=22;i++)Y.push(-d+D*i/22);for(const a of ax)for(let i=0;i<=10;i++)Y.push(a-arch*Math.cos(i/10*Math.PI));for(const y of[c.door[0],c.door[1],c.door[2]])Y.push(y*u);
  Y.sort((a,b)=>a-b);const ys=Y.filter((y,i)=>!i||y-Y[i-1]>.012);
  for(const y of ys){const h=half(y),t=top(y),b=Math.min(low(y),t-.12),m=(k)=>b+(t-b)*k;const p=[[h*.93,b],[h*.985,b+Math.min(.07,(t-b)*.2)],[h,m(.45)],[h*.985,m(.78)],[h*.93,m(.93)],[h*.78,t],[h*.4,t+.018],[0,t+.022]];G.push([...p,...p.slice(0,-1).reverse().map(([x,z])=>[-x,z])].map(([x,z])=>[x,y,z]))}
  const n=G[0].length,door=(y0,y1)=>{const m=(y0+y1)/2/u;return m>c.door[0]&&m<c.door[1]?1:m>c.door[1]&&m<c.door[2]?2:0};
  put({hull:G,close:true,plan:false,look:(k,i)=>{const m=(ys[k]+ys[k+1])/2,side=Math.min(i,n-2-i),q=door(ys[k],ys[k+1]);if(i===n-1)return['under',.5];
    if(m<-d+.2*u&&side===3)return['lamp',.62];if(m>d-.2*u&&side===3)return['lamp2',.62];if(q&&side>=1&&side<=3)return['door'+q+(i>n/2),1];if(m<-d*.42&&side>=5)return['bonnet',1];if(m>d-c.boot*u&&side>=5)return['boot',1];return['body',1]}});
  // cabin
  const K=c.cab.map(([y,z])=>[y*u,z]),H=[],cy=[];const y0=K[0][0],y1=K.at(-1)[0];for(let i=0;i<=26;i++)cy.push(y0+(y1-y0)*i/26);for(const p of c.pillar)cy.push(p*u-.035,p*u+.035);cy.sort((a,b)=>a-b);
  const line=y=>{for(let i=1;i<K.length;i++)if(y<=K[i][0]+1e-9){const t=(y-K[i-1][0])/(K[i][0]-K[i-1][0]);return K[i-1][1]+(K[i][1]-K[i-1][1])*t}return K.at(-1)[1]};
  for(const y of cy){const b=top(y)-.004,z=Math.max(line(y),b+.012),f=(z-b)/(c.roof-b),h=half(y)*.90,g=h*(1-.19*f);const p=[[h,b],[h-(h-g)*.12,b+(z-b)*.1],[g+.015,b+(z-b)*.86],[g-.03,z-.012],[g*.6,z+.012],[0,z+.02]];H.push([...p,...p.slice(0,-1).reverse().map(([x,q])=>[-x,q])].map(([x,q])=>[x,y,q]))}
  const hn=H[0].length,roof0=K[1][0],roof1=K[K.length-2][0];
  put({hull:H,close:false,plan:false,look:(k,i)=>{const m=(cy[k]+cy[k+1])/2,side=Math.min(i,hn-2-i);if(m>roof0&&m<roof1){if(side!==1)return['roof',1];return c.pillar.some(p=>Math.abs(m-p*u)<.034)?['roof',1]:['glass'+(i>hn/2)+c.pillar.filter(p=>m>p*u).length,.4]}if(m<roof0)return side>=3?['screen',.4]:side===1&&m>y0+(roof0-y0)*.62?['glassF'+i,.4]:['roof',1];return side>=3?['back',.4]:side===1&&m<roof1+(y1-roof1)*.3?['glassR'+i,.4]:['roof',1]}});
  // wheels, mirrors, bumpers, handles
  for(const a of ax){T([-w+.24,a,R0],[w-.24,a,R0],.035,.035,{tone:.4});for(const k of[-1,1]){const x=k*(w-.13);T([x-.105,a,R0],[x+.105,a,R0],R0,R0,{tone:.3,ring:R0*.34});T([x-.09,a,R0],[x+k*.075,a,R0],R0*.655,R0*.655,{tone:.62});for(let i=0;i<5;i++){const t=i*1.2566+.3;T([x+k*.086,a+Math.cos(t)*.05,R0+Math.sin(t)*.05],[x+k*.086,a+Math.cos(t)*R0*.63,R0+Math.sin(t)*R0*.63],.024,.02,{tone:1,g:'sp'+a+k})}T([x+k*.075,a,R0],[x+k*.108,a,R0],.055,.045,{tone:.95})}}
  const my=c.door[0]*u+.16,mz=top(my)+.1;for(const k of[-1,1]){S(k*(half(my)*.93+.055)-.07,my-.05,.14,.1,mz-.06,mz+.07,.03,.03,no);for(const q of[c.door[1],c.door[2]])S(k*(half(q*u)+.004)-.012,q*u-.3,.024,.15,top(q*u)-.17,top(q*u)-.14,.01,.006,{plan:false,tone:.75})}
  const f=half(-d);S(-f*.55,-d-.012,f*1.1,.03,.36,.5,.012,.006,{plan:false,tone:.35});S(-.24,-d-.02,.48,.03,.52,.62,.01,.004,{plan:false,tone:.95});S(-.24,d-.012,.48,.03,.5,.6,.01,.004,{plan:false,tone:.95});
  // plan symbol
  const out2=ys.map(y=>[half(y),y]),all=[...out2,...out2.slice().reverse().map(([x,y])=>[-x,y])];put({flat:true,plan:true,poly:all});
  const sec=(y,k=.9)=>half(y)*k,q=[[y0,.88],[roof0,.74],[roof1,.74],[y1,.86]];Ln(...q.map(([y,k])=>[sec(y,k),y]),...q.slice().reverse().map(([y,k])=>[-sec(y,k),y]),[sec(q[0][0],.88),q[0][0]]);for(const[y,k]of[q[1],q[2]])Ln([-sec(y,k),y],[sec(y,k),y]);
  for(const k of[-1,1]){Ln([k*sec(roof0,.74),roof0],[k*sec(roof1,.74),roof1]);Ln([k*w*.95,my-.04],[k*(w+.13),my-.02],[k*(w+.13),my+.06],[k*w*.97,my+.06]);Ln([k*w*.62,-d+.08*u],[k*w*.72,y0-.1*u])}
}
const SEDAN={over:.86,over2:.98,wheel:.32,boot:.62,roof:1.43,deck:[[-2.2,.62],[-1.9,.76],[-.95,.9],[.2,.94],[1.4,.98],[2.05,.96],[2.2,.86]],cab:[[-1.02,.91],[-.28,1.36],[.2,1.43],[.75,1.4],[1.62,.98]],door:[-.62,.28,1.02],pillar:[.28]};
const HATCH={over:.78,over2:.66,wheel:.31,boot:.1,roof:1.5,deck:[[-2.2,.64],[-1.92,.8],[-1.15,.94],[.2,.97],[2,1],[2.2,.92]],cab:[[-1.25,.95],[-.5,1.42],[.1,1.5],[1.5,1.44],[2.02,1]],door:[-.85,.2,1.08],pillar:[.2,1.12]};
const SUV={over:.82,over2:.84,wheel:.38,boot:.08,roof:1.78,deck:[[-2.2,.78],[-2,.98],[-1.1,1.08],[.2,1.1],[2.05,1.12],[2.2,1.02]],cab:[[-1.12,1.09],[-.55,1.66],[0,1.77],[1.75,1.74],[2.08,1.12]],door:[-.72,.22,1.05],pillar:[.22,1.1]};
const VAN={over:.8,over2:.85,wheel:.34,boot:.05,roof:2.12,deck:[[-2.2,.8],[-2.02,1.02],[-1.6,1.14],[.2,1.16],[2.1,1.16],[2.2,1.12]],cab:[[-1.72,1.14],[-1.12,1.92],[-.6,2.1],[2,2.1],[2.15,1.16]],door:[-1.2,-.2,.95],pillar:[-.2,.95]};

const L=[
// key, name, group, width, depth, build
['Sofa','Sofa, two seats','Living',2,.9,(W,D)=>sofa(W,D,Math.max(1,Math.round((W-.34)/.75)))],
['Sofa3','Sofa, three seats','Living',2.1,.95,(W,D)=>sofa(W,D,Math.max(2,Math.round((W-.34)/.6)))],
['SofaL','Corner sofa','Living',2.7,1.8,(W,D)=>{
  const s=.92,a=.17,b=.2,x=-W/2,y=-D/2;for(const[u,v]of[[x+.07,y+.07],[W/2-.07,y+.07],[W/2-.07,y+s-.07],[x+.07,D/2-.07],[x+s-.07,D/2-.07]])T([u,v,0],[u,v,.08],.016,.025);
  P([[x,y],[W/2,y],[W/2,y+s],[x+s,y+s],[x+s,D/2],[x,D/2]],.08,.27);S(x,y,W-a,b,.27,.78,.04,.04);S(x,y+b,b,D-b,.27,.78,.04,.04);S(W/2-a,y,a,s,.27,.61,.06,.04);
  const n=Math.max(1,Math.round((W-a-s)/.65)),w=(W-a-s)/n;S(x+b,y+b,s-b,s-b,.27,.44,.04,.035,soft);for(let i=0;i<n;i++){S(x+s+i*w,y+b,w,s-b,.27,.44,.04,.035,soft);S(x+s+i*w+.015,y+b,w-.03,.15,.44,.76,.05,.045,soft)}S(x+b,y+s,s-b,D-s,.27,.44,.04,.035,soft);S(x+b,y+s+.015,.15,Math.max(.2,D-s-.03),.44,.76,.05,.045,soft)}],
['Armchair','Armchair','Living',.85,.85,(W,D)=>sofa(W,D,1)],
['Lounge','Lounge chair and stool','Living',.8,1.45,(W,D)=>{const d=.82;legs(-W/2,-D/2,W,d,.28,.018,.06);S(-W/2,-D/2,W,d,.28,.42,.12,.045,soft);S(-W/2+.03,-D/2+.01,W-.06,.16,.42,.95,.07,.06);const y=D/2-.46;legs(-W/2+.08,y,W-.16,.46,.26,.016,.06);S(-W/2+.08,y,W-.16,.46,.26,.4,.1,.045,soft)}],
['Coffee','Coffee table','Living',1.1,.6,(W,D)=>{legs(-W/2,-D/2,W,D,.36,.018,.05);S(-W/2,-D/2,W,D,.36,.4,.06,.012)}],
['CoffeeR','Round coffee table','Living',.8,.8,(W,D)=>{for(let i=0;i<3;i++){const a=i*2.094+.5;T([Math.cos(a)*W*.42,Math.sin(a)*D*.42,0],[Math.cos(a)*W*.3,Math.sin(a)*D*.3,.36],.012,.018)}Lo([[0,0,W-.03,D-.03,.36,9],[0,0,W,D,.375,9],[0,0,W,D,.4,9]])}],
['Side','Side table','Living',.45,.45,(W,D)=>{pillar(0,0,.5,.014,W*.36);Lo([[0,0,W-.02,D-.02,.5,9],[0,0,W,D,.51,9],[0,0,W,D,.525,9]])}],
['TV','TV unit','Living',1.8,.42,(W,D)=>{cupboard(-W/2,-D/2,W,D,.1,.46,Math.max(2,Math.round(W/.6)),1);const w=Math.min(W*.8,1.5);S(-w*.25,-.09,w*.5,.2,.46,.475,.03,.004,no);R(-.05,-.01,.1,.02,.475,.56,no);R(-w/2,-.02,w,.04,.56,.56+w*.56,dark)}],
['Bookshelf','Bookshelf','Living',1,.3,(W,D)=>shelf(W,D,2,5)],
['Fireplace','Fireplace','Living',1.4,.45,(W,D)=>{const s=W*.22;R(-W/2,-D/2,s,D,0,1,no);R(W/2-s,-D/2,s,D,0,1,no);R(-W/2+s,-D/2,W-2*s,D*.35,0,1,{plan:false,tone:.5});R(-W/2+s,-D*.15,W-2*s,D*.65,.75,1,no);R(-W/2+s,-D*.15,W-2*s,D*.65,0,.05,no);for(const q of[0,.1])T([-.2,D*-.05+q*D*2,.095],[.2,D*-.02+q*D*2,.095],.042,.038,{tone:.7});S(-W/2-.05,-D/2,W+.1,D+.05,1,1.07,.01,.01);R(-W*.3,-D/2,W*.6,D*.6,1.07,2.6,no)}],
['Piano','Grand piano','Living',1.5,1.6,(W,D)=>{
  const Y=D/2-.2,body=[[-W/2,Y],[-W/2,-D/2+.1],[-W/2+.1,-D/2],[-W*.12,-D/2],[W*.05,-D*.36],[W*.16,-D*.12],[W*.34,D*.02],[W/2,D*.1],[W/2,Y]];P(body,.68,.98);P(body.map(([x,y])=>[x*.97,y*.97+.004]),.98,1.005);
  R(-W/2,Y,W,.2,.68,.74);R(-W/2+.06,Y+.03,W-.12,.14,.74,.755,{tone:.99});for(const[x,y]of[[-W/2+.12,Y-.1],[W/2-.12,Y-.1],[-W*.3,-D/2+.22]])T([x,y,0],[x,y,.68],.028,.045);R(-W*.3,Y-.02,W*.6,.012,1.005,1.2,no);
  legs(-.38,D/2+.22,.76,.34,.42,.018,.05);S(-.38,D/2+.22,.76,.34,.42,.49,.04,.025,soft)}],
['Rug','Rug','Living',2.4,1.6,(W,D)=>{R(-W/2,-D/2,W,D,0,.012,{tone:.9});const i=Math.min(.12,W*.1,D*.1);Ln([-W/2+i,-D/2+i],[W/2-i,-D/2+i],[W/2-i,D/2-i],[-W/2+i,D/2-i],[-W/2+i,-D/2+i])}],
['Lamp','Floor lamp','Living',.4,.4,(W,D)=>{pillar(0,0,1.4,.011,.13);Lo([[0,0,W,D,1.4,9],[0,0,W*.72,D*.72,1.68,9]]);Ln([-.08,0],[.08,0]);Ln([0,-.08],[0,.08])}],

['Bed','Double bed','Bedroom',1.6,2.1,(W,D)=>bed(W,D,2)],
['BedKing','King bed','Bedroom',1.8,2.1,(W,D)=>bed(W,D,2)],
['BedSingle','Single bed','Bedroom',.95,2.05,(W,D)=>bed(W,D,1)],
['Bunk','Bunk bed','Bedroom',1,2.05,(W,D)=>{
  const p=.06,x=-W/2,y=-D/2;for(const a of[x,W/2-p])for(const b of[y,D/2-p])R(a,b,p,p,0,1.75,no);
  for(const z of[.25,1.2]){R(x+p,y,W-2*p,.03,z,z+.12,no);R(x+p,D/2-.03,W-2*p,.03,z,z+.12,no);for(const a of[x,W/2-.03])R(a,y+p,.03,D-2*p,z,z+.12,no);R(x+.03,y+.06,W-.06,D-.12,z+.02,z+.06,no);S(x+.035,y+.065,W-.07,D-.13,z+.06,z+.22,.05,.03,z>1?soft:{...soft,plan:false});S(x+.15,y+.1,W-.3,.34,z+.22,z+.32,.08,.04,z>1?{}:no)}
  R(W/2-.03,y+p,.03,D*.6,1.55,1.6,no);for(const b of[y+D*.3,y+D*.55])R(W/2-.03,b,.03,.03,1.32,1.55,no);R(x,y+p,.03,D-2*p,1.55,1.6,no);R(x,-.015,.03,.03,1.32,1.55,no);
  for(const b of[D/2-.5,D/2-.14])R(W/2,b,.035,.035,0,1.6,no);for(let i=1;i<6;i++)R(W/2+.005,D/2-.465,.025,.325,i*.25,i*.25+.025,no);Ln([W/2,D/2-.5],[W/2+.035,D/2-.5],[W/2+.035,D/2-.105],[W/2,D/2-.105])}],
['Cot','Baby cot','Bedroom',.7,1.3,(W,D)=>{
  const p=.04,x=-W/2,y=-D/2;for(const a of[x,W/2-p])for(const b of[y,D/2-p])R(a,b,p,p,0,.95,no);
  for(const z of[.25,.91]){for(const a of[x+.008,W/2-.032])R(a,y+p,.024,D-2*p,z,z+.04,no);for(const b of[y+.008,D/2-.032])R(x+p,b,W-2*p,.024,z,z+.04,no)}
  const n=Math.round((D-2*p)/.1),m=Math.round((W-2*p)/.1);for(let i=1;i<n;i++)for(const a of[x+.02,W/2-.02])T([a,y+p+i*(D-2*p)/n,.29],[a,y+p+i*(D-2*p)/n,.91],.007);for(let i=1;i<m;i++)for(const b of[y+.02,D/2-.02])T([x+p+i*(W-2*p)/m,b,.29],[x+p+i*(W-2*p)/m,b,.91],.007);
  R(x+.032,y+.04,W-.064,D-.08,.25,.29,no);S(x+.045,y+.045,W-.09,D-.09,.29,.4,.04,.025,soft);S(x+.14,y+.1,W-.28,.24,.4,.45,.05,.02);Ln([x,y],[W/2,y],[W/2,D/2],[x,D/2],[x,y])}],
['Bedside','Bedside table','Bedroom',.48,.42,(W,D)=>{legs(-W/2,-D/2,W,D-.03,.14,.014,.04);R(-W/2,-D/2,W,D-.034,.14,.5);for(const z of[.14,.32])front(-W/2,D/2-.034,W,z,z+.18);pillar(-W*.15,-D*.12,.5,.0,.0)}],
['Wardrobe','Wardrobe','Bedroom',1.8,.6,(W,D)=>{cupboard(-W/2,-D/2,W,D,.08,2.2,Math.max(1,Math.round(W/.5)),1,{tall:true});Ln([-W/2,0],[W/2,0]);const k=Math.floor(W/.12);for(let i=1;i<k;i++)Ln([-W/2+W*i/k,-D*.3],[-W/2+W*i/k,D*.3])}],
['Dresser','Dressing table','Bedroom',1.1,.48,(W,D)=>{legs(-W/2,-D/2,W,D-.03,.6,.02,.05);R(-W/2,-D/2,W,D-.034,.6,.72,no);for(let i=0;i<2;i++)front(-W/2+i*W/2,D/2-.034,W/2,.6,.72);S(-W/2,-D/2,W,D,.72,.745,.02,.005);R(-W*.3,-D/2+.01,W*.6,.025,.745,1.55);stool(0,D/2+.24,.45,.19)}],
['Drawers','Chest of drawers','Bedroom',1,.48,(W,D)=>{feet(-W/2,-D/2,W,D-.03,.1);R(-W/2,-D/2,W,D-.034,.1,.86,no);for(let r=0;r<4;r++)for(let c=0;c<2;c++)front(-W/2+c*W/2,D/2-.034,W/2,.1+r*.19,.29+r*.19);S(-W/2,-D/2,W,D,.86,.885,.01,.005)}],

['Table','Dining table, six','Dining',1.5,.9,(W,D)=>{const n=Math.max(1,Math.round(W/.72));for(let k=0;k<n;k++){const x=-W/2+W*(k+.5)/n;chair(x,-D/2-.2,'n');chair(x,D/2+.2,'s')}if(D>=.8){chair(-W/2-.2,0,'w');chair(W/2+.2,0,'e')}top(-W/2,-D/2,W,D,.75)}],
['Table4','Dining table, four','Dining',1.2,.8,(W,D)=>{const n=Math.max(1,Math.round(W/.62));for(let k=0;k<n;k++){const x=-W/2+W*(k+.5)/n;chair(x,-D/2-.2,'n');chair(x,D/2+.2,'s')}top(-W/2,-D/2,W,D,.75)}],
['Table8','Dining table, eight','Dining',2.2,1,(W,D)=>{const n=Math.max(1,Math.round(W/.72));for(let k=0;k<n;k++){const x=-W/2+W*(k+.5)/n;chair(x,-D/2-.2,'n');chair(x,D/2+.2,'s')}chair(-W/2-.2,0,'w');chair(W/2+.2,0,'e');top(-W/2,-D/2,W,D,.75)}],
['TableR','Round table, four','Dining',1.1,1.1,(W,D)=>{const n=Math.max(3,Math.round(Math.PI*W/.86));ring(n,W/2+.2,(x,y,a)=>at(x,y*D/W,a,()=>chairIn()));pillar(0,0,.72,.045,W*.27);Lo([[0,0,W-.03,D-.03,.72,9],[0,0,W,D,.735,9],[0,0,W,D,.75,9]])}],
['TableBench','Table with benches','Dining',1.8,.8,(W,D)=>{for(const y of[-D/2-.4,D/2+.06]){legs(-W/2+.1,y,W-.2,.34,.41,.018,.05);S(-W/2+.1,y,W-.2,.34,.41,.455,.02,.01,soft)}top(-W/2,-D/2,W,D,.75)}],
['Chair','Chair','Dining',.46,.46,W=>chairIn(W)],
['Sideboard','Sideboard','Dining',1.6,.45,(W,D)=>{feet(-W/2,-D/2,W,D-.03,.16);R(-W/2,-D/2,W,D-.034,.16,.78,no);const n=Math.max(2,Math.round(W/.45));for(let i=0;i<n;i++)front(-W/2+i*W/n,D/2-.034,W/n,.16,.78,{tall:true,left:i%2===1});S(-W/2,-D/2,W,D,.78,.805,.01,.005)}],

['Counter','Kitchen counter, sink and hob','Kitchen',2.4,.6,(W,D)=>{const s=[-W/2+Math.min(.5,W*.24),.02,Math.min(.55,W*.3),D*.6];baseUnits(W,D,[s]);bowl(s[0],s[1],s[2],s[3],.9,.17,.05);tap(s[0],-D*.38,.9);hob(W/2-Math.min(.42,W*.2),0,.9,Math.min(.52,D*.85))}],
['CounterPlain','Kitchen counter','Kitchen',1.8,.6,(W,D)=>baseUnits(W,D)],
['Sink','Kitchen sink unit','Kitchen',1.2,.6,(W,D)=>{const w=W*.36,h=[-W*.2,W*.2].map(x=>[x,.02,w,D*.6]);baseUnits(W,D,h);for(const q of h)bowl(q[0],q[1],q[2],q[3],.9,.17,.05);tap(0,-D*.38,.9)}],
['Hob','Cooker','Kitchen',.6,.6,(W,D)=>{R(-W/2+.01,-D/2+.02,W-.02,D-.1,0,.1,{plan:false,tone:.6});R(-W/2,-D/2,W,D-.03,.1,.9);R(-W/2+.05,D/2-.03,W-.1,.015,.2,.66,{plan:false,tone:.55});T([-W/2+.08,D/2-.02+.012,.7],[W/2-.08,D/2-.02+.012,.7],.008);for(const x of[-W/2+.1,W/2-.1])R(x-.008,D/2-.03,.016,.017,.692,.708,no);for(let i=0;i<4;i++)T([-W*.3+i*W*.2,D/2-.03,.81],[-W*.3+i*W*.2,D/2-.01,.81],.018,.018,{tone:.6});hob(0,-.015,.9,Math.min(W,D)*.86)}],
['Fridge','Fridge','Kitchen',.7,.7,(W,D)=>{const d=D-.09;R(-W/2+.02,-D/2+.02,W-.04,d-.04,0,.05,{plan:false,tone:.6});R(-W/2,-D/2,W,d,.05,1.86);for(const[a,b]of[[.05,1.18],[1.19,1.86]]){S(-W/2,-D/2+d,W,.06,a,b,.015,.008,no);T([W/2-.07,D/2-.012,a+.1],[W/2-.07,D/2-.012,Math.min(b-.1,a+.6)],.009);for(const z of[a+.13,Math.min(b-.13,a+.57)])T([W/2-.07,D/2-.03,z],[W/2-.07,D/2-.021,z],.006)}Ln([-W/2,-D/2],[W/2,D/2-.09]);Ln([W/2,-D/2],[-W/2,D/2-.09])}],
['Island','Kitchen island with stools','Kitchen',2,.9,(W,D)=>{const n=Math.max(2,Math.floor(W/.6));for(let i=0;i<n;i++)stool(-W/2+W*(i+.5)/n,D/2+.2,.65,.17);at(0,-.13,180,()=>{const d=D-.3;R(-W/2+.06,-d/2+.01,W-.12,d-.09,0,.1,{plan:false,tone:.6});R(-W/2+.04,-d/2,W-.08,d-.034,.1,.87,no);const m=Math.max(2,Math.round(W/.55));for(let i=0;i<m;i++)front(-W/2+.04+i*(W-.08)/m,d/2-.034,(W-.08)/m,.1,.87,{tall:true,left:i%2===1})});S(-W/2,-D/2,W,D,.87,.91,.01,.006)}],
['TallUnit','Tall kitchen cabinet','Kitchen',.6,.6,(W,D)=>{cupboard(-W/2,-D/2,W,D,.1,2.2,Math.max(1,Math.round(W/.6)),2,{tall:true});Ln([-W/2,-D/2],[W/2,D/2])}],
['Washer','Washing machine','Kitchen',.6,.6,(W,D)=>{S(-W/2,-D/2,W,D-.05,.0,.85,.02,.01);T([0,D/2-.05,.42],[0,D/2-.02,.42],W*.33,W*.3,{tone:.9});T([0,D/2-.02,.42],[0,D/2-.008,.42],W*.22,W*.22,{tone:.5});R(-W*.42,D/2-.05,W*.3,.012,.72,.8,{plan:false,tone:.7});T([W*.3,D/2-.05,.76],[W*.3,D/2-.025,.76],.03,.03,{tone:.7});Lo([[0,-.02,W*.62,W*.62,.85,9],[0,-.02,W*.62,W*.62,.853,9]],{tone:.95})}],

['WC','Toilet','Bathroom',.38,.7,(W,D)=>{const b=.17,y=-D/2+b,l=D-b,c=y+l/2,r=W*.46;S(-W*.3,-D/2,W*.6,b,0,.38,.03,.01,no);S(-W/2,-D/2,W,b,.38,.78,.03,.012);S(-W/2-.006,-D/2,W+.012,b+.008,.78,.81,.03,.008,no);T([0,-D/2+b/2,.81],[0,-D/2+b/2,.818],.025);
  Lo([[0,y+l*.44,W*.56,l*.88,0,.09],[0,y+l*.42,W*.5,l*.84,.14,.09],[0,y+l*.48,W*.8,l*.96,.31,r*.8],[0,c,W*.94,l,.38,r],[0,c,W*.94,l,.4,r],[0,c+.01,W*.6,l*.68,.4,W*.3],[0,c+.01,W*.4,l*.45,.22,W*.2]]);
  Lo([[0,c+.005,W*.96,l-.012,.4,r],[0,c+.005,W*.96,l-.012,.425,r],[0,c+.01,W*.62,l*.7,.425,W*.3],[0,c+.01,W*.62,l*.7,.4,W*.3],[0,c+.005,W*.96,l-.012,.4,r]],{tone:.97,loop:true})}],
['WCSquat','Squat toilet','Bathroom',.45,.6,(W,D)=>{const q=[0,0,W*.4,D*.76];slab(-W/2,-D/2,W,D,0,.12,[q]);bowl(q[0],q[1],q[2],q[3],.12,.09,W*.19);for(const x of[-W*.36,W*.36]){S(x-W*.09,-D*.24,W*.18,D*.46,.12,.135,.03,.005);for(let i=0;i<4;i++)Ln([x-W*.07,-D*.16+i*D*.1],[x+W*.07,-D*.16+i*D*.1])}}],
['Urinal','Urinal','Bathroom',.38,.36,(W,D)=>{R(-W/2,-D/2,W,.05,0,1.25);const l=D-.05,c=-D/2+.05+l/2;Lo([[0,c-.05,W*.4,l*.5,.42,.05],[0,c,W*.84,l,.62,.13],[0,c,W*.84,l,.66,.13],[0,c,W*.66,l*.7,.66,.1],[0,c,W*.3,l*.35,.5,.05]]);T([0,-D/2+.05,1.02],[0,-D/2+.08,1.02],.02)}],
['Basin','Wash basin','Bathroom',.6,.46,(W,D)=>{Lo([[0,-.03,.24,.22,0,.09],[0,-.03,.15,.14,.18,.07],[0,-.03,.15,.14,.5,.07],[0,-.03,.26,.22,.7,.1]],no);const r=Math.min(W,D)*.32;Lo([[0,0,W*.62,D*.7,.7,r],[0,0,W,D,.8,r],[0,0,W,D,.86,r],[0,.035,W*.8,D*.68,.86,r],[0,.035,W*.45,D*.36,.74,r*.7]]);tap(0,-D*.4,.86,.14,.11)}],
['Vanity','Double vanity','Bathroom',1.4,.5,(W,D)=>{const n=W<1?1:2,w=Math.min(.46,W/n*.7),h=Array.from({length:n},(_,i)=>[-W/2+W*(i+.5)/n,.03,w,D*.62]);R(-W/2+.03,-D/2+.02,W-.06,D-.13,0,.1,{plan:false,tone:.6});R(-W/2,-D/2,W,D-.054,.1,.68,no);slab(-W/2,-D/2,W,D-.054,.68,.82,h,no);for(let i=0;i<2*n;i++)front(-W/2+i*W/2/n,D/2-.054,W/2/n,.1,.82,{tall:true,left:i%2===1});slab(-W/2,-D/2,W,D,.82,.86,h);for(const q of h){bowl(q[0],q[1],q[2],q[3],.86,.12,.12);tap(q[0],-D*.38,.86,.15,.1)}R(-W/2+.02,-D/2,W-.04,.015,.86,1.85,{plan:false,tone:.97})}],
['Shower','Shower','Bathroom',.9,.9,(W,D)=>{const t=.012,x=-W/2,y=-D/2;Lo([[0,0,W,D,0,.02],[0,0,W,D,.08,.02],[0,0,W-.08,D-.08,.08,.03],[0,0,W-.12,D-.12,.055,.03]]);R(x,y,.03,.03,.08,2,no);R(W/2-.03,y,.03,.03,.08,2,no);R(x,D/2-.03,.03,.03,.08,2,no);R(W/2-.03,D/2-.03,.03,.03,.08,2,no);
  R(x+.03,D/2-.02,W-.06,t,.08,1.97,{...glass,plan:false});R(W/2-.02,y+.03,t,D-.06,.08,1.97,{...glass,plan:false});R(x+.03,D/2-.028,W-.06,.028,1.97,2,no);R(W/2-.028,y+.03,.028,D-.06,1.97,2,no);R(x+.03,y,W-.06,.012,.08,2,no);T([0,y+.012,1.9],[0,y+.26,1.9],.01);Lo([[0,y+.28,.18,.18,1.86,9],[0,y+.28,.18,.18,1.889,9]],no);T([0,y+.012,1.05],[0,y+.05,1.05],.03);
  Ln([x,y],[W/2,D/2]);Ln([W/2,y],[x,D/2])}],
['Bath','Bathtub','Bathroom',1.7,.75,(W,D)=>{const r=Math.min(.12,D*.2);Lo([[0,0,W-.04,D-.04,0,.05],[0,0,W-.04,D-.04,.5,.05],[0,0,W,D,.5,.05],[0,0,W,D,.56,.05],[0,0,W-.14,D-.14,.56,r*1.8],[0,0,W-.4,D-.3,.16,r*1.4]]);T([W/2-.035,0,.56],[W/2-.035,0,.7],.012);T([W/2-.047,0,.69],[W/2-.17,0,.69],.01);Ln(...Array.from({length:13},(_,i)=>[W/2-.32+.025*Math.cos(i/6*Math.PI),.025*Math.sin(i/6*Math.PI)]))}],

['Desk','Desk and chair','Office',1.6,.8,(W,D)=>{swivel(0,D/2+.22,'s');top(-W/2,-D/2,W,D,.74);monitor(0,-D*.2)}],
['DeskL','Corner desk','Office',1.6,1.6,(W,D)=>{const s=Math.min(.7,D*.5,W*.5),x=-W/2,y=-D/2;swivel(x+s+.42,y+s+.36,'s');for(const[a,b]of[[x+.05,y+.05],[W/2-.05,y+.05],[W/2-.05,y+s-.05],[x+.05,D/2-.05],[x+s-.05,D/2-.05]])T([a,b,0],[a,b,.705],.018,.025);P([[x,y],[W/2,y],[W/2,y+s],[x+s,y+s],[x+s,D/2],[x,D/2]],.705,.74);monitor(x+s+.3,y+.24);cupboard(x+.1,D/2-.5,s-.2,.4,.04,.6,1,3,{quiet:true})}],
['Work4','Workstation, four','Office',2.8,1.6,(W,D)=>{const n=Math.max(1,Math.round(W/1.4)),w=W/n;for(let i=0;i<n;i++){const x=-W/2+w*(i+.5);swivel(x,-D/2-.22,'n');swivel(x,D/2+.22,'s');at(x,-D/4-.01,180,()=>{top(-w/2+.005,-D/4+.01,w-.01,D/2-.02,.74);monitor(0,-D*.1)});at(x,D/4+.01,0,()=>{top(-w/2+.005,-D/4+.01,w-.01,D/2-.02,.74);monitor(0,-D*.1)})}R(-W/2,-.02,W,.04,.0,1.15)}],
['OfficeChair','Office chair','Office',.6,.6,()=>swivelIn()],
['Meeting8','Meeting table, eight','Office',2.4,1.1,(W,D)=>{const n=Math.max(1,Math.round(W/.8));for(let i=0;i<n;i++){const x=-W/2+W*(i+.5)/n;swivel(x,-D/2-.24,'n');swivel(x,D/2+.24,'s')}swivel(-W/2-.24,0,'w');swivel(W/2+.24,0,'e');for(const x of[-W*.28,W*.28]){S(x-.05,-D*.3,.1,D*.6,0,.05,.03,.01,no);R(x-.03,-D*.12,.06,D*.24,.05,.705,no)}S(-W/2,-D/2,W,D,.705,.745,.12,.01)}],
['MeetingR','Round meeting table','Office',1.2,1.2,(W,D)=>{const n=Math.max(3,Math.round(Math.PI*W/.94));ring(n,W/2+.24,(x,y,a)=>at(x,y*D/W,a,swivelIn));pillar(0,0,.71,.05,W*.27);Lo([[0,0,W-.03,D-.03,.71,9],[0,0,W,D,.725,9],[0,0,W,D,.745,9]])}],
['Reception','Reception desk','Office',2.4,.85,(W,D)=>{swivel(0,-D/2-.12,'n');R(-W/2,D/2-.1,W,.1,0,1.08,no);for(const x of[-W/2,W/2-.04])R(x,-D/2,.04,D-.1,0,.7,no);R(-W/2,-D/2,W,D-.1,.7,.74);S(-W/2-.02,D/2-.3,W+.04,.34,1.08,1.12,.01,.008);R(-W/2,D/2-.13,W,.03,.74,1.08,no);monitor(-W*.18,-D*.12)}],
['Filing','Filing cabinet','Office',.46,.62,(W,D)=>{cupboard(-W/2,-D/2,W,D,.03,1.33,1,4);Ln([-W/2,D*.3],[W/2,D*.3])}],
['Printer','Printer','Office',.6,.65,(W,D)=>{cupboard(-W/2,-D/2,W,D,.05,.62,1,2);S(-W/2,-D/2,W,D-.04,.62,.98,.03,.015);S(-W*.45,-D*.47,W*.9,D*.66,.98,1.06,.02,.01,soft);R(W*.12,D*.2+.006,W*.3,D*.18,.98,1.03,{plan:false,tone:.6});R(-W*.3,D/2-.04,W*.6,.04,.7,.72,no)}],
['Rack','Server rack','Office',.6,1,(W,D)=>{R(-W/2,-D/2,W,D-.03,0,2);const n=16;for(let i=0;i<n;i++)R(-W/2+.04,D/2-.03,W-.08,.02,.08+i*.118,.08+i*.118+.1,{plan:false,tone:i%3?.5:.75});Ln([-W/2,-D/2],[W/2,D/2-.03])}],
['Booth','Phone booth','Office',1.05,1.05,(W,D)=>{const t=.07;R(-W/2,-D/2,W,t,0,2.2);for(const x of[-W/2,W/2-t])R(x,-D/2+t,t,D-t,0,2.2);R(-W/2+t,-D/2+t,W-2*t,D-t,0,.04,no);R(-W/2+t,-D/2+t,W-2*t,D-t,2.14,2.2,no);R(-W/2+t,D/2-.04,.04,.03,.04,2.14,no);R(W/2-t-.04,D/2-.04,.04,.03,.04,2.14,no);R(-W/2+t+.04,D/2-.03,W-2*t-.08,.012,.04,2.14,glass);S(-W/2+t,-D/2+t,W-2*t,.36,.4,.48,.02,.02,soft);R(-W/2+t,-D/2+t,W-2*t,.3,.04,.4,no)}],

['Cafe2','Cafe table, two','Cafe and restaurant',.65,.65,(W,D)=>{chair(-W/2-.22,0,'w');chair(W/2+.22,0,'e');pillar(0,0,.71,.03,W*.32);Lo([[0,0,W-.02,D-.02,.71,9],[0,0,W,D,.72,9],[0,0,W,D,.74,9]])}],
['Cafe4','Cafe table, four','Cafe and restaurant',.85,.85,(W,D)=>{chair(0,-D/2-.2,'n');chair(0,D/2+.2,'s');chair(-W/2-.2,0,'w');chair(W/2+.2,0,'e');pillar(0,0,.71,.035,W*.3);S(-W/2,-D/2,W,D,.71,.74,.04,.008)}],
['BoothSeat','Booth seating','Cafe and restaurant',1.2,1.9,(W,D)=>{const s=(D-.7)/2;for(const k of[0,180])at(0,0,k,()=>{R(-W/2,-D/2,W,s-.04,0,.3);R(-W/2,-D/2,W,.1,.3,1.15,no);const n=Math.max(1,Math.round(W/.6));for(let i=0;i<n;i++){S(-W/2+i*W/n,-D/2+.1,W/n,s-.1,.3,.46,.04,.035,soft);S(-W/2+i*W/n,-D/2+.1,W/n,.1,.46,1.1,.04,.035,soft)}});pillar(0,0,.72,.04,.2);S(-W/2+.04,-.32,W-.08,.64,.72,.755,.04,.01)}],
['Bar','Bar with stools','Cafe and restaurant',3,.65,(W,D)=>{const n=Math.max(2,Math.floor(W/.6));for(let i=0;i<n;i++)stool(-W/2+W*(i+.5)/n,D/2+.27,.75,.17);R(-W/2,D/2-.24,W,.06,0,1.05,no);R(-W/2,-D/2+.02,W,D-.26,.0,.86,no);S(-W/2,-D/2,W,D-.24,.86,.9,.01,.006);S(-W/2-.03,D/2-.36,W+.06,.36,1.05,1.1,.02,.012);R(-W/2,D/2-.3,W,.06,.9,1.05,no);T([-W/2+.05,D/2-.13,.2],[W/2-.05,D/2-.13,.2],.018);for(const x of[-W/2+.2,0,W/2-.2])T([x,D/2-.18,.2],[x,D/2-.148,.2],.012)}],
['Display','Food display counter','Cafe and restaurant',1.5,.8,(W,D)=>{R(-W/2+.02,-D/2+.02,W-.04,D-.06,0,.08,{plan:false,tone:.6});R(-W/2,-D/2,W,D,.08,.78);const y=-D/2+.25;for(const x of[-W/2,W/2-.03])for(const b of[y,D/2-.03])R(x,b,.03,.03,.78,1.22,no);R(-W/2+.03,D/2-.02,W-.06,.012,.78,1.22,{...glass,plan:false});for(const x of[-W/2+.008,W/2-.02])R(x,y+.03,.012,D/2-.06-y,.78,1.22,{...glass,plan:false});R(-W/2,y,W,D/2-y,1.22,1.25);R(-W/2+.03,y+.03,W-.06,D/2-y-.08,1,1.015,no);for(const x of[-W/2+.03,W/2-.05])R(x,y+.03,.02,.02,.78,1,no);
  const n=Math.round(W/.28);for(let i=0;i<n;i++)Lo([[-W/2+W*(i+.5)/n,y+.26,.17,.17,.78,9],[-W/2+W*(i+.5)/n,y+.26,.13,.13,.85,9]],{plan:false,tone:.85})}],
['BarStool','Bar stool','Cafe and restaurant',.36,.36,W=>stool(0,0,.75,W/2)],
['Banquet','Banquet table, ten','Cafe and restaurant',1.8,1.8,(W,D)=>{const n=Math.max(4,Math.round(Math.PI*(W+.4)/.69));ring(n,W/2+.24,(x,y,a)=>at(x,y*D/W,a,()=>chairIn(.42)));pillar(0,0,.71,.06,W*.24);Lo([[0,0,W-.03,D-.03,.71,9],[0,0,W,D,.725,9],[0,0,W,D,.75,9]])}],

['Gondola','Shop shelving','Shop',1.2,.8,(W,D)=>{R(-W/2,-.02,W,.04,0,1.55);for(const k of[0,180])at(0,0,k,()=>{R(-W/2,.02,W,D/2-.02,0,.14);for(const z of[.5,.86,1.22])R(-W/2,.02,W,D/2-.1,z,z+.025,no);const n=Math.round(W/.16);for(const z of[.14,.525,.885,1.245])for(let i=0;i<n;i++)R(-W/2+.02+i*(W-.03)/n,.06,(W-.03)/n-.02,.2,z,z+.15+((i*7+z*50|0)%4)*.03,{plan:false,tone:.86+((i*5+z*30|0)%4)*.04})})}],
['Rail','Clothes rail','Shop',1.3,.5,(W,D)=>{for(const x of[-W/2+.02,W/2-.02]){T([x,-D/2,.02],[x,D/2,.02],.018,.018);T([x,0,.038],[x,0,1.5],.014)}T([-W/2,0,1.514],[W/2,0,1.514],.014);const n=Math.max(4,Math.round(W/.11));for(let i=0;i<n;i++){const x=-W/2+.1+i*(W-.2)/(n-1);T([x,0,1.43],[x,0,1.5],.004);P([[x-.018,-D*.42],[x+.018,-D*.42],[x+.018,D*.42],[x-.018,D*.42]],.72+((i*3)%4)*.08,1.43,{tone:.84+((i*5)%4)*.05})}}],
['Checkout','Checkout','Shop',1.8,.9,(W,D)=>{R(-W/2,-D/2,W,D*.55,.0,.82,no);S(-W/2,-D/2,W,D*.55,.82,.86,.01,.006);R(-W/2+.05,-D/2+.08,W*.55,D*.36,.86,.872,{tone:.55});monitor(W*.3,-D*.27,.86);R(-W/2,-D/2+D*.55,W*.45,D*.45,0,.95,no);S(-W/2,-D/2+D*.55,W*.45,D*.45,.95,.98,.01,.006)}],
['ShowTable','Display table','Shop',1.4,.8,(W,D)=>{top(-W/2,-D/2,W,D,.75);const n=Math.max(2,Math.round(W/.42));for(let i=0;i<n;i++)for(const y of[-D*.22,D*.22])for(let k=0;k<3;k++)S(-W/2+W*(i+.5)/n-.13,y-.11,.26,.22,.75+k*.045,.795+k*.045,.02,.012,k<2?no:soft)}],
['Fitting','Fitting room','Shop',1.1,1.2,(W,D)=>{const t=.05;R(-W/2,-D/2,W,t,0,2.1);for(const x of[-W/2,W/2-t])R(x,-D/2+t,t,D-t,0,2.1);T([-W/2+t,D/2-.05,2.02],[W/2-t,D/2-.05,2.02],.012);const n=9,w=W*.42/n;for(let i=0;i<n;i++)R(-W/2+t+.01+i*w,D/2-.05-(i%2?.03:0),w,.03,.05,2.008,soft);R(-W/2+t,-D/2+t,W-2*t,.32,.0,.4,no);S(-W/2+t,-D/2+t,W-2*t,.32,.4,.46,.02,.02,soft);R(W/2-t-.012,-D/2+t+.34,.012,D*.4,.0,1.9,{plan:false,tone:.99})}],

['SchoolDesk','School desk, two','School',1.2,.5,(W,D)=>{const n=Math.max(1,Math.round(W/.6));for(let i=0;i<n;i++)chair(-W/2+W*(i+.5)/n,D/2+.24,'s',.4);top(-W/2,-D/2,W,D,.72)}],
['Teacher','Teacher desk','School',1.4,.7,(W,D)=>{chair(0,-D/2-.22,'n');for(const y of[-D/2+.05,D/2-.05])T([-W/2+.05,y,0],[-W/2+.05,y,.71],.018,.025);at(W/2-.23,0,180,()=>cupboard(-.2,-D/2+.03,.4,D-.06,.04,.71,1,3,{quiet:true}));R(-W/2+.09,D/2-.03,W-.56,.02,.3,.71,no);R(-W/2+.075,D/2-.03,.015,.02,.3,.71,no);S(-W/2,-D/2,W,D,.71,.75,.02,.008)}],
['Board','Whiteboard on stand','School',2.4,.5,(W,D)=>{for(const x of[-W/2+.04,W/2-.04]){T([x,-D/2,.02],[x,D/2,.02],.018);R(x-.018,-.018,.036,.036,.038,1.9,no)}R(-W/2+.058,-.014,W-.116,.028,.75,1.88);R(-W/2+.058,.014,W-.116,.06,.72,.75,no);R(-W/2+.058,-.014,W-.116,.028,.72,.75,no)}],
['Library','Library shelf, two sides','School',1.8,.6,(W,D)=>{for(const k of[0,180])at(0,D/4,0,()=>{});R(-W/2,-.01,W,.02,0,1.8,no);for(const k of[0,180])at(0,0,k,()=>{const l=D/2-.01,t=.025;for(const x of[-W/2,W/2-t])R(x,.01,t,l,0,1.8,no);for(let i=0;i<5;i++){const z=.06+i*.36;R(-W/2+t,.01,W-2*t,l,z,z+t,no);if(i<4||1)books(-W/2+t,.01,W-2*t,l-.02,z+t,.3,i*5+2)}});S(-W/2,-D/2,W,D,1.8,1.83,.005,.004);Ln([-W/2,0],[W/2,0])}],
['Lab','Lab bench','School',2.4,1.2,(W,D)=>{const n=Math.max(2,Math.round(W/.8));for(let i=0;i<n;i++){const x=-W/2+W*(i+.5)/n;stool(x,-D/2-.2,.6);stool(x,D/2+.2,.6)}const h=[[0,0,.42,.34]];R(-W/2+.08,-D/2+.2,W-.16,D-.4,0,.62,no);slab(-W/2+.08,-D/2+.2,W-.16,D-.4,.62,.86,h,no);slab(-W/2,-D/2,W,D,.86,.9,h);bowl(0,0,.42,.34,.9,.2,.05);tap(0,-.2,.9,.28,.16)}],
['Lecture','Lecture seats, five','School',2.75,.95,(W,D)=>{const n=Math.max(2,Math.round(W/.55));for(let i=0;i<n;i++)chair(-W/2+W*(i+.5)/n,D/2-.25,'s');for(const x of[-W/2+.03,0,W/2-.03])R(x-.02,-D/2+.05,.04,.22,0,.71,no);S(-W/2,-D/2,W,.32,.71,.74,.01,.006)}],

['Hospital','Hospital bed','Clinic',1,2.15,(W,D)=>{for(const x of[-W/2+.14,W/2-.14])for(const y of[-D/2+.2,D/2-.2]){wheel(x,y,.06,.04);T([x,y,.121],[x,y,.4],.018)}S(-W/2+.04,-D/2+.04,W-.08,D-.08,.4,.48,.02,.01,no);S(-W/2,-D/2,W,.04,.35,1.05,.02,.01);S(-W/2,D/2-.04,W,.04,.35,.9,.02,.01);S(-W/2+.05,-D/2+.05,W-.1,D-.1,.48,.64,.06,.035,soft);S(-W*.3,-D/2+.12,W*.6,.36,.64,.74,.08,.04);S(-W/2+.05,-D/2+D*.4,W-.1,D*.56,.64,.68,.05,.015,{tone:.98});for(const x of[-W/2+.02,W/2-.02]){for(const y of[-D/2+.45,-D/2+.8])T([x+(x<0?.0:0),y,.43],[x,y,.84],.01);T([x,-D/2+.4,.85],[x,-D/2+.85,.85],.012);R(x<0?-W/2+.03:W/2-.04,-D/2+.44,.01,.37,.42,.46,no)}}],
['Couch','Examination couch','Clinic',.65,1.85,(W,D)=>{legs(-W/2,-D/2,W,D,.55,.02,.06);R(-W/2+.03,-D/2+.03,W-.06,D-.06,.55,.6,no);S(-W/2,-D/2,W,D*.32,.6,.72,.05,.03,soft);S(-W/2,-D/2+D*.32,W,D*.68,.6,.72,.05,.03,soft);S(-W*.32,-D/2+.07,W*.64,.28,.72,.79,.07,.03);R(-W/2+.05,-D*.2,W-.1,D*.4,.2,.22,no);for(const x of[-W/2+.05,W/2-.06])for(const y of[-D*.2,D*.2-.01])R(x,y,.01,.01,.22,.55,no)}],
['Dental','Dental chair','Clinic',.75,1.9,(W,D)=>{S(-.25,-.3,.5,.6,0,.06,.1,.02,no);Lo([[0,0,.2,.24,.06,.06],[0,0,.16,.2,.42,.05]],no);S(-.27,-D*.08,.54,D*.58,.42,.54,.12,.04,soft);S(-.26,-D*.36,.52,D*.28,.42,.6,.1,.05,soft);S(-.13,-D/2,.26,D*.14,.46,.58,.08,.04,soft);T([.25,.2,.03],[W/2,.2,.03],.02);T([W/2+.0,.2,.05],[W/2+.0,.2,1.0],.016);T([W/2-.016,.2,.95],[.12,.05,.95],.014);S(-.16,-.12,.3,.22,.964,.985,.04,.006);T([W/2,.2,1],[W/2,.2,1.5],.014);T([W/2-.01,.19,1.5],[0,-D*.36,1.6],.012);Lo([[0,-D*.38,.22,.16,1.5,.05],[0,-D*.38,.16,.12,1.588,.05]],no)}],
['Waiting','Waiting seats, three','Clinic',1.65,.62,(W,D)=>{const n=Math.max(1,Math.round(W/.55)),w=W/n;for(const x of[-W/2+w/2,W/2-w/2]){T([x,-.24,.02],[x,.24,.02],.018);T([x,0,.038],[x,0,.3],.02)}R(-W/2+.05,-.03,W-.1,.06,.3,.36,no);for(let i=0;i<n;i++){const x=-W/2+w*(i+.5);R(x-.05,-.05,.1,.1,.36,.42,no);S(x-w/2+.02,-.2,w-.04,.46,.42,.46,.07,.015,soft);S(x-w/2+.03,-.24,w-.06,.04,.42,.86,.02,.012,soft)}}],
['Wheelchair','Wheelchair','Clinic',.66,1.05,(W,D)=>{const x=W/2-.045;for(const k of[-1,1]){T([k*x-.012,-.12,.3],[k*x+.012,-.12,.3],.3,.3,{tone:.9});T([k*(x-.012),-.12,.3],[k*(x-.05),-.12,.3],.02);T([k*(x-.062),-.3,.3],[k*(x-.062),.3,.3],.012);T([k*(x-.062),-.3,.312],[k*(x-.062),-.3,1],.011);T([k*(x-.062),.24,.312],[k*(x-.062),.24,.7],.011);T([k*(x-.062),-.289,.69],[k*(x-.062),.229,.69],.011);T([k*(x-.062),.3,.288],[k*(x-.062),.42,.12],.01);wheel(k*(x-.062),.26,.09,.03);T([k*(x-.062),.26,.181],[k*(x-.062),.26,.288],.009);R(k>0?.02:-(x-.05),.37,x-.07,.14,.094,.113,no)}S(-x+.074,-.28,2*x-.148,.52,.46,.5,.03,.012,soft);R(-x+.073,-.31,2*x-.146,.02,.5,.96,soft);R(-x+.073,-.31,2*x-.146,.02,.46,.5,no);for(const k of[-1,1])R(k>0?x-.0735-.02:-(x-.0735),-.0,.02,.04,.3,.46,no);Ln([-W/2,-.42],[-W/2,.18]);Ln([W/2,-.42],[W/2,.18])}],

['Treadmill','Treadmill','Gym and leisure',.8,1.8,(W,D)=>{Lo([[0,.1,W,D-.2,0,.04],[0,.1,W,D-.2,.16,.04]]);R(-W*.31,-D/2+.42,W*.62,D-.5,.16,.17,{tone:.55});for(const x of[-W/2+.05,W/2-.05]){T([x,-D/2+.32,.16],[x,-D/2+.24,1.18],.022);T([x,-D/2+.279,1],[x,-D/2+.7,.98],.016)}S(-W/2,-D/2+.1,W,.22,1.18,1.26,.03,.02);R(-W*.25,-D/2+.16,W*.5,.03,1.26,1.5,dark)}],
['Weights','Weight bench','Gym and leisure',1.6,1.4,(W,D)=>{for(const y of[-D*.1,D*.36]){T([-.22,y,.02],[.22,y,.02],.02);R(-.02,y-.02,.04,.04,.04,.4,no)}R(-.03,-D*.18,.06,D*.62,.4,.43,no);S(-.14,-D*.22,.28,D*.7,.43,.5,.05,.025,soft);for(const x of[-.42,.42]){T([x,-D*.45,.02],[x,-D*.08,.02],.02);T([x,-D*.27,.04],[x,-D*.27,1.08],.022);}T([-W/2,-D*.27,1.095],[W/2,-D*.27,1.095],.014);for(const k of[-1,1]){T([k*(W/2-.22),-D*.27,1.095],[k*(W/2-.18),-D*.27,1.095],.21,.21,{tone:.5,ring:.015});T([k*(W/2-.17),-D*.27,1.095],[k*(W/2-.14),-D*.27,1.095],.15,.15,{tone:.6,ring:.015});Ln([k*(W/2-.22),-D*.27-.2],[k*(W/2-.14),-D*.27-.2],[k*(W/2-.14),-D*.27+.2],[k*(W/2-.22),-D*.27+.2],[k*(W/2-.22),-D*.27-.2])}}],
['TableTennis','Table tennis','Gym and leisure',2.74,1.53,(W,D)=>{for(const x of[-W*.3,W*.3])for(const y of[-D*.35,D*.35])T([x,y,0],[x,y,.72],.02,.025);R(-W/2,-D/2,W,D,.72,.76);Ln([-W/2,0],[W/2,0]);R(-.004,-D/2-.12,.008,D+.24,.76,.91);}],
['Pool8','Pool table','Gym and leisure',2.5,1.4,(W,D)=>{for(const x of[-W/2+.14,W/2-.14])for(const y of[-D/2+.14,D/2-.14])Lo([[x,y,.1,.1,0,9],[x,y,.13,.13,.35,9],[x,y,.17,.17,.55,9]],no);R(-W/2+.04,-D/2+.04,W-.08,D-.08,.55,.76,no);Lo([[0,0,W,D,.76,.06],[0,0,W,D,.84,.06],[0,0,W-.24,D-.24,.84,.03],[0,0,W-.24,D-.24,.79,.03]]);R(-W/2+.121,-D/2+.121,W-.242,D-.242,.79,.8,{plan:false,tone:.72});for(const x of[-W/2+.09,0,W/2-.09])for(const y of[-D/2+.09,D/2-.09])Lo([[x,y,.08,.08,.84,9],[x,y,.08,.08,.843,9]],dark);for(const[x,y]of[[W*.2,0],[W*.24,.04],[W*.24,-.04],[-W*.2,.05]])Lo([[x,y,.02,.02,.8,9],[x,y,.055,.055,.828,9],[x,y,.02,.02,.855,9]],{plan:false,tone:.7})}],
['Pew','Long bench','Gym and leisure',2.4,.52,(W,D)=>{for(const x of[-W/2,W/2-.05])R(x,-D/2,.05,D,0,.9);S(-W/2+.05,-D/2+.05,W-.1,D-.07,.42,.46,.01,.01,soft);R(-W/2+.05,-D/2+.01,W-.1,.035,.42,.88);if(W>1.6)R(-.02,-D/2+.06,.04,D-.14,0,.42,no)}],

...[['Tree','Tree, broad','oak',4,1.15,1.35],['TreeTall','Tree, open','birch',3,1.1,1.95],['Pine','Pine tree','pine',2.6,1.05,2.4],['Palm','Palm tree','palm',3.6,1.15,1.75]].map(([k,n,b,w,q,h])=>[k,n,'Outside',w,w,(W,D)=>{put({bill:b,x:0,y:0,w:W*q,h:W*h});put({leaf:Math.min(W,D)/2,star:b==='palm'})}]),
['Shrub','Shrub','Outside',1,1,(W,D)=>{put({bill:'shrub',x:0,y:0,w:W*1.25,h:W*.85});put({leaf:Math.min(W,D)/2})}],
['Planter','Planter box','Outside',1.2,.4,(W,D)=>{Lo([[0,0,W-.06,D-.06,0,.02],[0,0,W,D,.45,.02],[0,0,W-.05,D-.05,.45,.02],[0,0,W-.05,D-.05,.4,.02]]);const n=Math.max(1,Math.round(W/.4));for(let i=0;i<n;i++)put({bill:'shrub',x:-W/2+W*(i+.5)/n,y:0,z:.38,w:.6,h:.55})}],
['Bench','Garden bench','Outside',1.5,.6,(W,D)=>{for(const x of[-W/2+.12,W/2-.12]){R(x-.025,D/2-.12,.05,.05,0,.38,no);R(x-.025,-D/2,.05,.05,0,.86,no);R(x-.025,-D/2+.05,.05,D-.05,.38,.42,no)}const n=Math.max(3,Math.round((D-.08)/.105));for(let i=0;i<n;i++)R(-W/2,-D/2+.06+i*(D-.06)/n,W,(D-.06)/n-.015,.42,.445);for(const z of[.55,.68,.81])R(-W/2,-D/2+.05,W,.02,z,z+.09,no)}],
['Sunbed','Sunbed','Outside',.7,1.95,(W,D)=>{legs(-W/2,-D/2,W,D,.24,.02,.08);R(-W/2,-D/2,W,D,.24,.29,no);S(-W/2+.02,-D/2+.62,W-.04,D-.64,.29,.37,.05,.025,soft);S(-W/2+.02,-D/2+.02,W-.04,.6,.29,.5,.05,.05,soft);S(-W*.3,-D/2+.06,W*.6,.22,.5,.56,.06,.025)}],
['Parasol','Table with parasol','Outside',2.4,2.4,(W,D)=>{for(const[a,b]of[[0,'n'],[90,'e'],[180,'s'],[270,'w']])at(0,0,a,()=>at(0,-.68,0,()=>chairIn()));Lo([[0,0,.5,.5,0,9],[0,0,.5,.5,.06,9]],no);T([0,0,.06],[0,0,.71],.022);Lo([[0,0,.9,.9,.71,9],[0,0,.9,.9,.74,9]]);T([0,0,.74],[0,0,2.15],.022);const n=8,r=q=>Array.from({length:n},(_,i)=>[W/2*q*Math.cos((i+.5)/n*2*Math.PI),D/2*q*Math.sin((i+.5)/n*2*Math.PI)]);put({peak:r(1),z0:2.15,z1:2.55});for(const p of r(1))Ln([0,0],p)}],
['Car','Saloon car','Outside',1.82,4.5,(W,D)=>car(W,D,SEDAN)],
['Hatch','Small car','Outside',1.72,3.9,(W,D)=>car(W,D,HATCH)],
['SUV','Large car, SUV','Outside',1.92,4.65,(W,D)=>car(W,D,SUV)],
['Van','Van','Outside',1.95,4.9,(W,D)=>car(W,D,VAN)],
['Motorbike','Motorbike','Outside',.7,2,(W,D)=>{const y=D/2-.3,sp=k=>{T([-.05,k,.3],[.05,k,.3],.3,.3,{tone:.3,ring:.09});T([-.03,k,.3],[.03,k,.3],.209,.209,{tone:.78});T([-.056,k,.3],[-.031,k,.3],.05,.05,{tone:.5});T([.031,k,.3],[.056,k,.3],.05,.05,{tone:.5});Ln([-.06,k-.3],[.06,k-.3],[.06,k+.3],[-.06,k+.3],[-.06,k-.3])};sp(y);sp(-y);
  S(-.13,-.24,.26,.46,.26,.54,.06,.05,{plan:false,tone:.6});for(const x of[-.075,.075]){T([x,y,.3],[x,.222,.4],.018);T([x,-y,.3],[x,-y+.2,.9],.019)}S(-.1,-y+.13,.2,.13,.9,.95,.03,.015,no);T([-W/2,-y+.24,.964],[W/2,-y+.24,.964],.014);for(const k of[-1,1])T([k*(W/2-.12),-y+.24,.979],[k*(W/2-.1),-y+.2,1.12],.006);for(const k of[-1,1])S(k*(W/2-.1)-.06,-y+.185,.12,.02,1.12,1.18,.02,.008,no);
  Lo([[0,-.12,.2,.36,.54,.09],[0,-.13,.32,.46,.66,.14],[0,-.12,.28,.42,.78,.13],[0,-.08,.16,.28,.82,.08]]);R(-.05,-y+.2,.1,Math.max(.02,y-.2-.35),.68,.76,no);R(-.08,.125,.16,.09,.54,.62,no);S(-.12,.125,.24,Math.max(.4,y-.02),.62,.74,.08,.04,{tone:.5});T([0,-y+.13,.8],[0,-y+.0,.8],.085,.075,{tone:.95});R(-.03,-y+.2,.06,.05,.76,.9,no);T([0,-y+.135,.8],[0,-y+.2,.8],.03);T([.15,.2,.32],[.15,y+.1,.36],.03,.035,{tone:.85});R(.13,.1,.02,.1,.3,.34,no)}],
['Bicycle','Bicycle','Outside',.55,1.75,(W,D)=>{
  const y=D/2-.33,r=.33,h=[0,-y,r],b=[0,y,r],c=[0,.08,.3],s=[0,.3,.78],f=[0,-y+.2,.8];for(const q of[h,b]){T([-.014,q[1],r],[.014,q[1],r],r,r,{tone:.35,ring:.035});T([-.035,q[1],r],[.035,q[1],r],.02,.02,{g:'f'});for(let i=0;i<4;i++){const a=i*Math.PI/4+.2;T([0,q[1]+Math.cos(a)*(r-.035),r+Math.sin(a)*(r-.035)],[0,q[1]-Math.cos(a)*(r-.035),r-Math.sin(a)*(r-.035)],.0025,.0025,{tone:.6,g:'sp'+q[1]})}Ln([-.02,q[1]-r],[.02,q[1]-r],[.02,q[1]+r],[-.02,q[1]+r],[-.02,q[1]-r])}
  const F={g:'f'};for(const x of[-.03,.03]){T([x,h[1],r],[x*.7,f[1],f[2]-.06],.011,.011,F);T([x,b[1],r],[x*.5,s[1],s[2]-.08],.008,.008,F);T([x,b[1],r],[x*.7,c[1],c[2]],.009,.009,F)}T(c,s,.015,.015,F);T(c,[f[0],f[1]+.01,f[2]-.06],.017,.017,F);T([0,s[1],s[2]-.05],[0,f[1],f[2]],.015,.015,F);T([0,f[1],f[2]-.08],[0,f[1]+.0,.95],.013,.013,F);T(s,[0,s[1]+.02,.9],.012,.012,F);T([-W/2,f[1]-.02,.96],[W/2,f[1]-.02,.96],.012,.012,F);Lo([[0,s[1]+.02,.05,.2,.9,.03],[0,s[1]+.04,.15,.25,.95,.07]],soft);T([-.03,c[1],c[2]],[.03,c[1],c[2]],.024,.024,F);T([.031,c[1],c[2]],[.037,c[1],c[2]],.09,.09,{tone:.7});for(const k of[-1,1]){T([k*.039,c[1],c[2]],[k*.06,c[1]+k*.05,c[2]+k*.15],.008);R(k>0?.055:-.135,c[1]+k*.05-.03,.08,.06,c[2]+k*.16-.01,c[2]+k*.16+.01,no)}T([-.02,.1,.274],[-.16,.12,0],.007,.007,F)}],
['Pool','Swimming pool','Outside',7,3.5,(W,D)=>{const e=.3;Lo([[0,0,W+2*e,D+2*e,0,.1],[0,0,W+2*e,D+2*e,.1,.1],[0,0,W,D,.1,.1],[0,0,W,D,.03,.1]]);S(-W/2+.005,-D/2+.005,W-.01,D-.01,.03,.055,.1,.002,{plan:false,tone:.84});for(const y of[-.22,.22]){T([W/2+.12,y,.1],[W/2+.12,y,.75],.018);T([W/2+.12,y,.765],[W/2-.12,y,.765],.018);T([W/2-.12,y,.747],[W/2-.12,y,.055],.018)}const n=Math.max(2,Math.round(D/.9));for(let i=1;i<n;i++)Ln([-W/2+.4,-D/2+i*D/n],[W/2-.4,-D/2+i*D/n])}],
...Object.entries(FOLK).map(([k,[n]])=>[k,n,'People',k==='Pair'?1.1:k==='Parent'?.95:.55,.5,()=>person(k,0,0,0)]),
];
const WALL=new Set('Sofa Sofa3 SofaL TV Bookshelf Fireplace Bed BedKing BedSingle Bunk Cot Bedside Wardrobe Dresser Drawers Sideboard Counter CounterPlain Sink Hob Fridge TallUnit Washer WC WCSquat Urinal Basin Vanity Shower Bath Filing Printer Rack Booth BoothSeat Board Fitting Couch Hospital Waiting Pew'.split(' '));   // pieces that stand against a wall
const ITEMS=new Map(L.map(([key,name,group,w,l,make])=>[key,{key,name,group,w,l,make}]));
const GROUPS=[...new Set(L.map(x=>x[2]))];
// Height of a piece as it is built, and its footprint with chairs and stools included.
const heightOf=i=>solids({...i,who:null}).reduce((m,s)=>Math.max(m,s.h?(s.z||0)+(s.real||s.h):0,s.z1||0,...(s.loft||[]).map(q=>q[4]),...(s.tube||[]).map(q=>q[2]+(Math.abs(s.tube[0][2]-s.tube[1][2])<1e-6?s.r:0)),...(s.hull||[]).flat().map(q=>q[2])),0);
const foot=(piece,w,l)=>{const p=symbol({piece,w,l}).flatMap(x=>x.pts);return[Math.min(-w/2,...p.map(q=>q[0])),Math.min(-l/2,...p.map(q=>q[1])),Math.max(w/2,...p.map(q=>q[0])),Math.max(l/2,...p.map(q=>q[1]))]};
const FLEX=new Set('Sofa Sofa3 SofaL TV Bookshelf Rug Wardrobe Dresser Drawers Table Table4 Table8 TableBench Sideboard Counter CounterPlain Sink Island Vanity Shower Bath Desk DeskL Work4 Meeting8 Reception Bar Display BoothSeat Gondola Rail Checkout ShowTable SchoolDesk Board Library Lab Lecture Waiting Pew Planter Bench Pool TallUnit Coffee'.split(' '));   // made to measure
function solids(i){                                     // i: {piece, w, l}
  const d=ITEMS.get(i.piece);out=[];xf=null;if(d)d.make(i.w,i.l);if(i.who&&USE[i.piece]){const u=USE[i.piece](i.w,i.l);person(i.who,u[1],u[2],u[3],u[4]||0,/^(Table|Desk|Work|Meeting|Cafe|Booth|SchoolDesk|Teacher|Lab|Lecture|Banquet|Parasol|Reception|Dresser|Piano)/.test(i.piece)?.06:.42)}const o=out;out=null;return o;
}
// The outline of a loft section: a rectangle with round corners, or an ellipse when the radius is large.
const N=24,CORNER=[[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]];
function section([cx,cy,w,l,,r]){
  if(r>=Math.min(w,l)/2-1e-6&&r>5)return Array.from({length:N},(_,i)=>{const a=(i+.5)/N*2*Math.PI;return[cx+w/2*Math.cos(a),cy+l/2*Math.sin(a)]});
  const q=Math.min(r,w/2,l/2),o=[];for(const[sx,sy,k]of CORNER)for(let i=0;i<N/4;i++){const a=(k+i/(N/4-1))*Math.PI/2;o.push([cx+sx*(w/2-q)+q*Math.cos(a),cy+sy*(l/2-q)+q*Math.sin(a)])}return o;
}
// Plan symbol: closed outlines (filled white, so later parts cover earlier ones) and loose lines.
function symbol(i){
  const res=[],add=(pts,fill,f)=>res.push({pts:f?pts.map(f):pts,fill}),close=p=>[...p,p[0]];
  for(const s of solids(i)){
    const f=s.xf;
    if(s.line)add(s.line,false,f);
    else if(s.star){for(let k=0;k<11;k++){const a=k/11*2*Math.PI,r=s.leaf,p=(q,b)=>[r*q*Math.cos(a+b),r*q*Math.sin(a+b)];add([[0,0],p(.4,.13),p(.8,.1),p(1,.02),p(.8,-.06),p(.4,-.1),[0,0]],true,f);add([[0,0],p(1,.02)],false,f)}}
    else if(s.leaf){const r=s.leaf,n=60,p=k=>{const a=k/n*2*Math.PI,q=r*(.93+.07*Math.sin(k*2.6)+.04*Math.sin(k*1.1));return[q*Math.cos(a),q*Math.sin(a)]};add(close(Array.from({length:n},(_,k)=>p(k))),true,f);for(let k=0;k<9;k++){const a=k/9*2*Math.PI+.2;add([[0,0],[r*.72*Math.cos(a),r*.72*Math.sin(a)]],false,f)}}
    else if(s.plan===false)continue;
    else if(s.peak)add(close(s.peak),true,f);
    else if(s.loft){
      const big=s.loft.reduce((a,b)=>b[2]*b[3]>a[2]*a[3]+1e-9?b:a);add(close(section(big)),true,f);
      for(let k=1;k<s.loft.length;k++)if(Math.abs(s.loft[k][4]-s.loft[k-1][4])<1e-6&&s.loft[k][2]<s.loft[k-1][2]-1e-6)add(close(section(s.loft[k])),false,f);
    }else if(s.poly)add(close(s.poly),!s.glass,f);
  }
  return res;
}

// ---- Openings ----
const arc=(h,sg,w,d0=0)=>{const p=[];for(let i=0;i<=16;i++){const a=i/16*Math.PI/2;p.push([h+sg*w*Math.sin(a),d0-w*Math.cos(a)])}return p};
const leafLines=(h,sg,w,d0=0)=>[[[h,d0],[h,d0-w]],arc(h,sg,w,d0)];
const B=(s,d,w,t,z0,z1,o)=>({poly:[[s,d],[s+w,d],[s+w,d+t],[s,d+t]],z0,z1,...o}),pane={glass:true};
const frame=(w,t,h,o={})=>{const d=o.sill?t*.3:0,k=o.sill?t*.4:t;return[B(0,d,.05,k,0,h),B(w-.05,d,.05,k,0,h),B(.05,d,w-.1,k,h-.05,h),...(o.sill?[B(.05,d,w-.1,k,0,.05)]:[])]};
const swung=(h,sg,w,H,o={})=>{                          // a leaf standing 70 degrees open
  const a=70*Math.PI/180,ux=sg*Math.cos(a),uy=-Math.sin(a),k=.04,q=(l,s)=>[h+ux*l-uy*s*sg,uy*l+ux*s*sg],P4=(l0,l1,s0,s1)=>[q(l0,s0),q(l1,s0),q(l1,s1),q(l0,s1)];
  if(!o.glass)return[{poly:P4(0,w,0,k),z0:.01,z1:H-.05},{poly:P4(w-.1,w-.06,-.04,k+.04),z0:1,z1:1.04}];
  return[{poly:P4(0,.08,0,k),z0:.01,z1:H-.05},{poly:P4(w-.08,w,0,k),z0:.01,z1:H-.05},{poly:P4(.08,w-.08,0,k),z0:.01,z1:.2},{poly:P4(.08,w-.08,0,k),z0:H-.13,z1:H-.05},{poly:P4(.08,w-.08,.015,.025),z0:.2,z1:H-.13,glass:true}];
};
const panel=(s,w,d,h,g)=>g?[B(s,d,.06,.04,0,h),B(s+w-.06,d,.06,.04,0,h),B(s+.06,d,w-.12,.04,0,.08),B(s+.06,d,w-.12,.04,h-.06,h),B(s+.06,d+.015,w-.12,.01,.08,h-.06,pane)]:[B(s,d,w,.04,0,h)];
const slide=(n,g)=>({lines:(w,t)=>{const o=[],p=w/n;for(let i=0;i<n;i++){const d=t*(i%2?.62:.38);o.push([[Math.max(0,i*p-.04),d],[Math.min(w,(i+1)*p+.04),d]])}return o},parts:(w,t,h)=>[...frame(w,t,h),...Array.from({length:n},(_,i)=>panel(Math.max(.05,i*w/n-.03),Math.min(w/n+.03,w-.05-Math.max(.05,i*w/n-.03)),t*(i%2?.6:.32),h-.05,g)).flat()]});
const DOORS={
  single:{name:'Single door',w:.9,turn:true,lines:w=>leafLines(0,1,w),parts:(w,t,h)=>[...frame(w,t,h),...swung(.05,1,w-.1,h)]},
  double:{name:'Double door',w:1.5,lines:w=>[...leafLines(0,1,w/2),...leafLines(w,-1,w/2)],parts:(w,t,h)=>[...frame(w,t,h),...swung(.05,1,w/2-.06,h),...swung(w-.05,-1,w/2-.06,h)]},
  unequal:{name:'Door and a half',w:1.2,turn:true,lines:w=>[...leafLines(0,1,w*.7),...leafLines(w,-1,w*.3)],parts:(w,t,h)=>[...frame(w,t,h),...swung(.05,1,w*.7-.06,h),...swung(w-.05,-1,w*.3-.06,h)]},
  glassdoor:{name:'Glass door',w:.9,turn:true,lines:w=>[...leafLines(0,1,w),[[.04,0],[.04,-w]]],parts:(w,t,h)=>[...frame(w,t,h),...swung(.05,1,w-.1,h,pane)]},
  french:{name:'French doors',w:1.5,lines:w=>[...leafLines(0,1,w/2),...leafLines(w,-1,w/2),[[.04,0],[.04,-w/2]],[[w-.04,0],[w-.04,-w/2]]],parts:(w,t,h)=>[...frame(w,t,h),...swung(.05,1,w/2-.06,h,pane),...swung(w-.05,-1,w/2-.06,h,pane)]},
  swing:{name:'Two-way swing door',w:.9,turn:true,lines:(w,t)=>[...leafLines(0,1,w),arc(0,1,w).map(([s,d])=>[s,t-d]),[[0,t],[0,t+w]]],parts:(w,t,h)=>[...frame(w,t,h),B(.05,t/2-.02,w-.1,.04,.01,h-.05),B(w*.6,t/2-.03,.15,.06,1.3,1.6,{tone:.6})]},
  sliding:{name:'Sliding door',w:1.8,...slide(2,false)},
  slideglass:{name:'Sliding glass door',w:2.4,...slide(2,true)},
  slide4:{name:'Sliding glass, four panels',w:3.6,...slide(4,true)},
  pocket:{name:'Pocket door',w:.9,turn:true,lines:(w,t)=>[[[-w*.9,t*.35],[0,t*.35]],[[-w*.9,t*.65],[0,t*.65]],[[-w*.9,t*.35],[-w*.9,t*.65]],[[-w*.55,t/2],[w*.4,t/2]]],parts:(w,t,h)=>[...frame(w,t,h),B(.05,t/2-.02,w*.35,.04,.01,h-.05)]},
  barn:{name:'Barn door',w:1,turn:true,lines:w=>[[[-w*.75,-.06],[w*.3,-.06],[w*.3,-.1],[-w*.75,-.1],[-w*.75,-.06]],[[-w,-.03],[w,-.03]]],parts:(w,t,h)=>[...frame(w,t,h),B(-w*.75,-.09,w*1.05,.05,.02,h+.05),B(-w,-.05,w*2,.03,h+.08,h+.13,{tone:.4})]},
  bifold:{name:'Folding door',w:1.2,turn:true,lines:w=>{const p=w/4,q=p*.9;return[[[0,0],[p*.45,-q],[p*.9,0]],[[w,0],[w-p*.45,-q],[w-p*.9,0]]]},parts:(w,t,h)=>{const p=w/4,z=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[-(b[1]-a[1])/l*.03,(b[0]-a[0])/l*.03];return{poly:[a,b,[b[0]+n[0],b[1]+n[1]],[a[0]+n[0],a[1]+n[1]]],z0:.01,z1:h-.05}};return[...frame(w,t,h),z([.05,0],[.05+p*.4,-p*.8]),z([.05+p*.4,-p*.8],[.05+p*.8,0]),z([w-.05-p*.8,0],[w-.05-p*.4,-p*.8]),z([w-.05-p*.4,-p*.8],[w-.05,0])]}},
  foldwall:{name:'Folding glass wall',w:3.6,turn:true,lines:w=>{const n=Math.max(4,2*Math.round(w/1.4)),p=w*.12/2,o=[[0,0]];for(let i=1;i<=n;i++)o.push([i*p,i%2?-w/n:0]);return[o,[[n*p,0],[w,0]]]},parts:(w,t,h)=>{const n=Math.max(4,2*Math.round(w/1.4)),p=w*.12/2,o=[];for(let i=0;i<n;i++){const a=[.05+i*p,i%2?-w/n:0],b=[.05+(i+1)*p,i%2?0:-w/n],l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/l,(b[1]-a[1])/l],m=[-u[1]*.03,u[0]*.03],q=(x,y)=>[[a[0]+u[0]*x,a[1]+u[1]*x],[a[0]+u[0]*y,a[1]+u[1]*y],[a[0]+u[0]*y+m[0],a[1]+u[1]*y+m[1]],[a[0]+u[0]*x+m[0],a[1]+u[1]*x+m[1]]];o.push({poly:q(0,.05),z0:.01,z1:h-.05},{poly:q(l-.05,l),z0:.01,z1:h-.05},{poly:q(.05,l-.05),z0:.01,z1:.1},{poly:q(.05,l-.05),z0:h-.11,z1:h-.05},{poly:q(.05,l-.05),z0:.1,z1:h-.11,glass:true})}return[...frame(w,t,h),...o]}},
  revolving:{name:'Revolving door',w:2,lines:(w,t)=>{const r=w/2,c=[w/2,t/2],p=(a,k=r)=>[c[0]+k*Math.cos(a),c[1]+k*Math.sin(a)],a=(x,y)=>Array.from({length:13},(_,i)=>p(x+(y-x)*i/12));return[a(-.75,.75),a(Math.PI-.75,Math.PI+.75),[p(.6,r*.95),p(.6+Math.PI,r*.95)],[p(.6+Math.PI/2,r*.95),p(.6-Math.PI/2,r*.95)]]},parts:(w,t,h)=>{const r=w/2,c=[w/2,t/2],o=[];for(const[x,y]of[[-.75,.75],[Math.PI-.75,Math.PI+.75]])for(let i=0;i<8;i++){const q=(a,k)=>[c[0]+k*Math.cos(a),c[1]+k*Math.sin(a)],a=x+(y-x)*i/8,b=x+(y-x)*(i+1)/8;o.push({poly:[q(a,r),q(b,r),q(b,r-.03),q(a,r-.03)],z0:0,z1:h,glass:true})}for(let k=0;k<4;k++){const a=.6+k*Math.PI/2,u=[Math.cos(a),Math.sin(a)],m=[-u[1]*.015,u[0]*.015],q=(x,y)=>[[c[0]+u[0]*x+m[0],c[1]+u[1]*x+m[1]],[c[0]+u[0]*y+m[0],c[1]+u[1]*y+m[1]],[c[0]+u[0]*y-m[0],c[1]+u[1]*y-m[1]],[c[0]+u[0]*x-m[0],c[1]+u[1]*x-m[1]]];o.push({poly:q(.03,r*.93),z0:.05,z1:h-.1,glass:true},{poly:q(r*.88,r*.93),z0:.02,z1:h-.05},{poly:q(.03,r*.93),z0:h-.1,z1:h-.04},{poly:q(.03,r*.93),z0:.01,z1:.08})}o.push({poly:Array.from({length:24},(_,i)=>[c[0]+r*Math.cos(i/12*Math.PI),c[1]+r*Math.sin(i/12*Math.PI)]),z0:h-.03,z1:h+.08});return o}},
  shutter:{name:'Rolling shutter',w:2.7,h:2.4,lines:(w,t)=>[[[0,t*.2],[w,t*.2]],[[0,t*.2],[0,-.12],[w,-.12],[w,t*.2]]],parts:(w,t,h)=>{const o=[B(0,0,.08,t,0,h),B(w-.08,0,.08,t,0,h),B(0,-.25,w,.25,h-.05,h+.25)];for(let z=h*.45;z<h-.05;z+=.12)o.push(B(.08,t*.4,w-.16,.03,z,Math.min(h,z+.112)));return o}},
  garage:{name:'Garage door',w:2.7,h:2.2,lines:(w,t)=>[[[0,t/2],[w,t/2]],[[.1,0],[.1,-w*.7],[w-.1,-w*.7],[w-.1,0]]],parts:(w,t,h)=>[...frame(w,t,h),...Array.from({length:4},(_,i)=>B(.05,t*.4,w-.1,.05,.02+i*(h-.08)/4,(i+1)*(h-.08)/4))]},
  gate:{name:'Bars gate',w:1.2,turn:true,lines:w=>[...leafLines(0,1,w)],parts:(w,t,h)=>[B(0,t*.3,.05,t*.4,0,h),B(w-.05,t*.3,.05,t*.4,0,h),B(.05,t*.42,w-.1,.03,.1,.15),B(.05,t*.42,w-.1,.03,h-.1,h-.05),...Array.from({length:Math.max(3,Math.round(w/.13))},(_,i,n=Math.max(3,Math.round(w/.13)))=>B(.05+(w-.12)*(i+.5)/n,t*.42,.02,.02,.1,h-.05))]},
  opening:{name:'Open doorway',w:1,lines:(w,t)=>[[[0,0],[w,0]],[[0,t],[w,t]]],dash:true,parts:()=>[]},
};
const win=(n,o={})=>(w,t,h)=>{
  const f=[...frame(w,t,h,{sill:true})],d=t*.45,p=(w-.1)/n,rows=o.rows||1,H=h-.1;if(!o.flush)f.push(B(-.05,t,w+.1,.06,-.05,0));
  for(let i=0;i<n;i++){if(i)f.push(B(.05+i*p-.02,d-.02,.04,.05,.05,h-.05));for(let r=1;r<rows;r++)f.push(B(.05+i*p,d-.01,p,.03,.05+H*r/rows-.015,.05+H*r/rows+.015));f.push(B(.05+i*p,d,p,.01,.05,h-.05,pane))}return f;
};
const three=(w,t)=>[[[0,0],[w,0]],[[0,t/2],[w,t/2]],[[0,t],[w,t]]];
const WINDOWS={
  single:{name:'Window, one pane',w:.9,h:1.2,sill:.9,lines:three,parts:win(1)},
  casement2:{name:'Window, two panes',w:1.2,h:1.2,sill:.9,lines:(w,t)=>[...three(w,t),[[w/2,0],[w/2,t]]],parts:win(2)},
  casement3:{name:'Window, three panes',w:1.8,h:1.2,sill:.9,lines:(w,t)=>[...three(w,t),[[w/3,0],[w/3,t]],[[w*2/3,0],[w*2/3,t]]],parts:win(3)},
  slidewin:{name:'Sliding window',w:1.5,h:1.2,sill:.9,lines:(w,t)=>[[[0,0],[w,0]],[[0,t],[w,t]],[[0,t*.4],[w*.54,t*.4]],[[w*.46,t*.6],[w,t*.6]]],parts:(w,t,h)=>[...frame(w,t,h,{sill:true}),B(-.05,t,w+.1,.06,-.05,0),...panel(.05,w/2-.02,t*.35,h-.05,true),...panel(w/2-.03,w/2-.02,t*.6,h-.05,true)]},
  grid:{name:'Window with bars',w:1.5,h:1.5,sill:.6,lines:(w,t)=>[...three(w,t),...[1,2,3].map(i=>[[w*i/4,0],[w*i/4,t]])],parts:win(4,{rows:3})},
  full:{name:'Full height glass',w:2.4,h:2.4,sill:0,lines:(w,t)=>[[[0,t*.35],[w,t*.35]],[[0,t*.65],[w,t*.65]],[[w/3,t*.35],[w/3,t*.65]],[[w*2/3,t*.35],[w*2/3,t*.65]]],parts:win(3,{rows:2,flush:true})},
  high:{name:'High window, ventilator',w:.6,h:.45,sill:1.8,lines:three,parts:win(1)},
  louvre:{name:'Louvre window',w:.6,h:.9,sill:1.2,lines:(w,t)=>[...three(w,t),...[1,2,3,4,5].map(i=>[[w*i/6,t*.3],[w*i/6,t*.7]])],parts:(w,t,h)=>[...frame(w,t,h,{sill:true}),...Array.from({length:Math.max(3,Math.round(h/.11))},(_,i,n=Math.max(3,Math.round(h/.11)))=>B(.05,t*.3,w-.1,t*.35,.06+i*(h-.12)/n,.075+i*(h-.12)/n)),B(.05,t*.5,w-.1,.01,.05,h-.05,pane)]},
  bay:{name:'Box bay window',w:1.8,h:1.5,sill:.5,lines:(w,t)=>[[[0,0],[w,0]],[[0,t],[0,t+.45],[w,t+.45],[w,t]],[[.06,t],[.06,t+.39],[w-.06,t+.39],[w-.06,t]]],parts:(w,t,h)=>{const D=.45,o=[B(0,0,w,t+D,-.08,0),B(0,0,w,t+D,h-.05,h+.05)];for(const s of[0,w/3-.02,w*2/3-.02,w-.05])o.push(B(s,t+D-.05,.05,.05,0,h));for(const s of[0,w-.05])o.push(B(s,t*.5,.05,.05,0,h));o.push(B(.05,t+D-.03,w-.1,.01,0,h,pane),B(.02,t,.01,D,0,h,pane),B(w-.03,t,.01,D,0,h,pane));return o}},
  shop:{name:'Shop window',w:3,h:2.2,sill:.3,lines:(w,t)=>[[[0,t*.4],[w,t*.4]],[[0,t*.6],[w,t*.6]],[[w/2,t*.4],[w/2,t*.6]]],parts:win(2,{flush:true})},
};
const kindOf=o=>(o.type==='window'?WINDOWS:DOORS)[o.style]||(o.type==='window'?WINDOWS:DOORS).single;
const local=(o,t)=>([s,d])=>[o.right?o.width-s:s,o.outward?t-d:d];
const openLines=(o,t)=>kindOf(o).lines(o.width,t).map(l=>l.map(local(o,t)));
const openParts=(o,t)=>kindOf(o).parts(o.width,t,o.height).map(p=>({...p,poly:p.poly.map(local(o,t))}));
PM.lib={FOLK,users,heightOf,foot,FLEX,WALL,section,ITEMS,GROUPS,PIECES:Object.fromEntries(L.map(x=>[x[0],[x[3],x[4]]])),solids,symbol,DOORS,WINDOWS,kindOf,openLines,openParts};
})(globalThis.PM=globalThis.PM||{});
