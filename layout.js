// Ready room layouts. Furniture keeps its real size: the plan of the room decides how much fits,
// doors stay clear, tall pieces stay off windows. x runs left to right, y runs top to bottom.
(function(PM){
'use strict';
const ROT={n:0,e:90,s:180,w:270},OPP={n:'s',s:'n',e:'w',w:'e'},TALL=/^(Wardrobe|TallUnit|Fridge|Bookshelf|Library|Bunk|Filing|Rack|Shower|Booth|Fitting|Fireplace)$/;
const TYPES={
  bedroom:['Bedroom','Home',3.6,3.6],kids:['Children\u2019s bedroom','Home',3.2,3.6],living:['Living room','Home',4.6,4.2],dining:['Dining room','Home',3.8,3.4],livingdining:['Living and dining','Home',6.4,4.4],kitchen:['Kitchen','Home',3.4,3],bathroom:['Bathroom','Home',2.2,2.4],toilet:['Toilet','Home',1.2,1.8],study:['Study','Home',3,2.8],utility:['Utility and laundry','Home',2.2,2],
  office:['Open office','Work',8,6],manager:['Private office','Work',3.8,3.6],meeting:['Meeting room','Work',5,3.8],reception:['Reception','Work',5,4.4],
  cafe:['Cafe','Public',7.5,6],restaurant:['Restaurant','Public',8,6.5],shop:['Shop','Public',7,6],classroom:['Classroom','Public',7.5,6.5],lab:['Laboratory','Public',7.5,6],clinic:['Doctor\u2019s room','Public',3.8,3.6],ward:['Hospital ward','Public',7,6],gym:['Gym','Public',7,5.5],
};
const hit=(a,b,g=0)=>a[0]<b[2]+g-1e-6&&a[2]>b[0]-g+1e-6&&a[1]<b[3]+g-1e-6&&a[3]>b[1]-g+1e-6;

function furnish(type,v,W,D,holes=[]){
  const out=[],used=[],keep=[],flip=v%2===1,lenOf=s=>s==='n'||s==='s'?W:D;
  for(const h of holes)if(h.door){const d=Math.min(1,h.b-h.a),a=h.a-.05,b=h.b+.05;keep.push({n:[a,0,b,d],s:[a,D-d,b,D],w:[0,a,d,b],e:[W-d,a,W,b]}[h.side])}
  const size=(p,w,l)=>{const d=PM.lib.ITEMS.get(p);return[w||d.w,l||d.l]};
  const rect=(p,x,y,w,l,rot)=>{const f=PM.lib.foot(p,w,l),c=Math.round(Math.cos(rot*Math.PI/180)),s=Math.round(Math.sin(rot*Math.PI/180)),q=[[f[0],f[1]],[f[2],f[3]]].map(([a,b])=>[x+a*c-b*s,y+a*s+b*c]);return[Math.min(q[0][0],q[1][0]),Math.min(q[0][1],q[1][1]),Math.max(q[0][0],q[1][0]),Math.max(q[0][1],q[1][1])]};
  const free=(p,x,y,rot=0,o={})=>{
    const[w,l]=size(p,o.w,o.l),r=rect(p,x,y,w,l,rot);
    if(r[0]<-.004||r[1]<-.004||r[2]>W+.004||r[3]>D+.004||used.some(u=>hit(r,u,o.gap??.02))||keep.some(u=>hit(r,u)))return null;
    const i={piece:p,x,y,w,l,rot,r};out.push(i);used.push(r);return i;
  };
  // Back against a wall. s is the middle of the piece along that wall.
  const wall=(p,side,s,o={})=>{
    const[w,l]=size(p,o.w,o.l),L=lenOf(side);if(w>L+.004)return null;s=Math.max(w/2,Math.min(L-w/2,s));
    if(TALL.test(p)&&holes.some(h=>h.side===side&&!h.door&&s-w/2<h.b-.05&&s+w/2>h.a+.05))return null;
    if(holes.some(h=>h.side===side&&h.door&&s-w/2<h.b+.03&&s+w/2>h.a-.03))return null;
    const k=l/2+(o.off??.01),[x,y]={n:[s,k],s:[s,D-k],w:[k,s],e:[W-k,s]}[side];
    if(o.front){const f=o.front,r={n:[s-w/2,l,s+w/2,l+f],s:[s-w/2,D-l-f,s+w/2,D-l],w:[l,s-w/2,l+f,s+w/2],e:[W-l-f,s-w/2,W-l,s+w/2]}[side];if(r[0]<-.01||r[1]<-.01||r[2]>W+.01||r[3]>D+.01||used.some(u=>hit(r,u,-.03)))return null}
    const i=free(p,x,y,ROT[side],o);if(i){i.side=side;i.s=s}return i;
  };
  // First place that works: the walls in order, then along each wall.
  const seek=(p,sides,at='mid',o={})=>{
    for(const w of o.widths||[o.w])for(const side of[].concat(sides)){
      const L=lenOf(side),z=size(p,w)[0],a=z/2,b=L-z/2;if(z>L)continue;const from=at==='mid'?L/2:(at==='end')!==flip?b:a,steps=[...Array(Math.max(1,Math.ceil((b-a)/.1)+1)).keys()].map(i=>a+i*Math.max(.001,(b-a))/Math.max(1,Math.ceil((b-a)/.1))).sort((m,n)=>Math.abs(m-from)-Math.abs(n-from));
      for(const s of steps){const i=wall(p,side,s,{...o,w});if(i)return i}
    }
    return null;
  };
  const doors=s=>holes.filter(h=>h.door&&h.side===s).length,ranked=['n','w','e','s'].sort((a,b)=>doors(a)-doors(b)||lenOf(b)-lenOf(a)),turn=Math.floor(v/2)%3,walls=[...ranked.slice(turn),...ranked.slice(0,turn)];
  const but=(...x)=>walls.filter(s=>!x.includes(s)),ahead=(i,d)=>({n:[i.s,d],s:[i.s,D-d],w:[d,i.s],e:[W-d,i.s]})[i.side],A=W*D,least=Math.min(W,D);
  // Rows of the same piece with walkways between them.
  const rows=(p,rot,o={})=>{
    const[w,l]=size(p,o.w,o.l),f=rect(p,0,0,w,l,rot),cw=f[2]-f[0],cd=f[3]-f[1],[gx,gy]=o.gaps||[.9,.9],x0=o.x0??.5,y0=o.y0??.5,x1=W-(o.x1??.5),y1=D-(o.y1??.5),nx=Math.min(o.nx||99,Math.floor((x1-x0+gx)/(cw+gx))),ny=Math.min(o.ny||99,Math.floor((y1-y0+gy)/(cd+gy)));let n=0;
    if(nx<1||ny<1)return 0;const ax=nx>1?(x1-x0-nx*cw)/(nx-1):0,ay=ny>1?(y1-y0-ny*cd)/(ny-1):0,hx=Math.min(ax,gx*1.5),hy=Math.min(ay,gy*1.5),sx=x0+(x1-x0-nx*cw-(nx-1)*hx)/2,sy=y0+(y1-y0-ny*cd-(ny-1)*hy)/2;
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)if(free(p,sx+i*(cw+hx)-f[0],sy+j*(cd+hy)-f[1],rot,{...o,gap:.1}))n++;return n;
  };
  const beds=big=>{
    const kinds=big?(A>15&&least>3.3?['BedKing','Bed','BedSingle']:A>8.5&&least>2.6?['Bed','BedSingle']:['BedSingle']):['BedSingle'];
    for(const k of kinds){const b=seek(k,walls,k==='BedSingle'?'start':'mid',{front:.5});if(b){for(const d of[-1,1])wall('Bedside',b.side,b.s+d*(b.w/2+.28),{off:.01});return b}}return null;
  };
  const sit=(max=9)=>{
    const k=A>19&&least>3.8?['SofaL','Sofa3','Sofa']:least>2.9?['Sofa3','Sofa']:['Sofa','Armchair'];let s=null;for(const p of k)if((s=seek(p,walls,'mid',{front:1.2})))break;if(!s)return null;
    const depth=s.side==='n'||s.side==='s'?D:W;if(depth-s.l>1.7){const c=ahead(s,s.l+.42+.3);free(k[0]==='SofaL'&&s.piece==='SofaL'?'CoffeeR':'Coffee',c[0],c[1],ROT[s.side],{gap:.2})}
    const o=OPP[s.side];wall('TV',o,s.s,{w:Math.min(2,Math.max(1.2,lenOf(o)*.4))})||seek('TV',o,'mid',{widths:[1.6,1.2]});
    if(max>1&&depth>3.4){const m=s.l+.75;for(const d of[1,-1]){const e=s.s+d*(s.w/2+.75),q=s.side==='n'?[e,m]:s.side==='s'?[e,D-m]:s.side==='w'?[m,e]:[W-m,e],r=(ROT[s.side]+(s.side==='n'||s.side==='s'?(s.side==='n'?1:-1):(s.side==='e'?1:-1))*d*90+360)%360;if(free('Armchair',q[0],q[1],r,{gap:.15}))break}}
    return s;
  };
  const table=(cx=W/2,cy=D/2,w=W,d=D)=>{const long=w>=d,a=Math.max(w,d),b=Math.min(w,d);for(const[p,x,y]of[['Table8',3.4,2.3],['Table',2.7,2.2],['Table4',1.6,2.1],['TableR',2,2],['Cafe2',1.7,.8]])if(a>=x+.3&&b>=y&&free(p,cx,cy,long?0:90,{gap:.25}))return true;return false};
  const kitchen=()=>{
    const m=walls[0],L=lenOf(m),fr=wall('Fridge',m,flip?L-.36:.36),run=L-(fr?.75:0),w=Math.min(4.2,Math.floor(run*20)/20);
    const main=w>=1.2?wall('Counter',m,flip?w/2:L-w/2,{w})||seek('Counter',m,'mid',{widths:[2.4,1.8,1.4]}):seek('Sink',walls,'mid',{widths:[1.2,.9]});
    if(main&&A>7){const near=flip?(m==='n'||m==='s'?'w':'n'):(m==='n'||m==='s'?'e':'s'),K=lenOf(near)-.62,at=m==='n'||m==='w'?.62:0;for(const q of[K-.1,2.4,1.8,1.2,.6])if(q<=K&&q>=.6&&wall('CounterPlain',near,at?.62+q/2:lenOf(near)-.62-q/2,{w:Math.floor(q*20)/20}))break}
    if(least>3.4&&A>13)free('Island',W/2,D/2,m==='n'||m==='s'?0:90,{w:Math.min(2.2,L-2),gap:.85});else seek('TallUnit',but(m),'end');
  };
  const doorSide=holes.find(h=>h.door)?.side||'s',far=OPP[doorSide],sides=doorSide==='n'||doorSide==='s'?['w','e']:['n','s'],S2=flip?[...sides].reverse():sides;
  const R={
    bedroom:()=>{const b=beds(true),s=b?.side;seek('Wardrobe',but(s).concat(s||[]),'end',{widths:[2.4,2,1.6,1.2,.9],front:.55});if(A>10)seek(v%3===1?'Desk':'Dresser',but(s),'start',{widths:[1.2,1]});if(A>17)seek('Armchair',but(s),'start',{front:.4});if(A>13)seek('Drawers',but(s),'mid',{front:.6})},
    kids:()=>{if(v%3===1||least<2.4)seek('Bunk',walls,'start',{front:.6});else{const b=beds(false);if(b&&A>9)seek('BedSingle',[OPP[b.side],...but(b.side)],'start',{front:.5})}seek('Desk',walls,'mid',{widths:[1.2,1]});seek('Wardrobe',walls,'end',{widths:[1.8,1.2,.9],front:.5});seek('Bookshelf',walls,'end',{widths:[1,.8]})},
    living:()=>{const s=sit();seek('Bookshelf',but(s?.side),'end',{widths:[1.2,.8]});seek('Lamp',walls,'end',{off:.08});if(A>20)seek('Sideboard',walls,'mid',{front:.6})},
    dining:()=>{table();seek('Sideboard',walls,'mid',{widths:[1.6,1.2],front:.45})},
    livingdining:()=>{const wide=W>=D,cut=(wide?W:D)*.42,k=flip?1:0;const cx=wide?(k?W-cut/2:cut/2):W/2,cy=wide?D/2:(k?D-cut/2:cut/2);table(cx,cy,wide?cut:W,wide?D:cut);const c=wide?(k?[W-cut,0,W,D]:[0,0,cut,D]):(k?[0,D-cut,W,D]:[0,0,W,cut]);used.push(c);sit();used.splice(used.indexOf(c),1);seek('Sideboard',walls,'mid',{widths:[1.6,1.2],front:.4})},
    kitchen,
    bathroom:()=>{const b=A>4.4&&lenOf(far)>=1.62&&!flip?wall('Bath',far,lenOf(far)/2,{w:Math.min(1.8,lenOf(far)-.02)}):null;if(!b)seek('Shower',[far,...S2],'end',{widths:[1,.9,.8]});seek('WC',[...S2,far],'mid',{front:.45})||seek('WC',walls,'mid');seek(A>6?'Vanity':'Basin',[S2[1],S2[0],far],'mid',{widths:A>6?[1.4,1.1]:[.6,.5],front:.4})||seek('Basin',walls,'start')},
    toilet:()=>{seek('WC',[far,...S2],'mid',{front:.4})||seek('WC',walls,'mid');seek('Basin',[...S2,far],'end',{w:.45,l:.36})},
    study:()=>{const d=seek(least>2.8?'DeskL':'Desk',walls,flip?'end':'start',{front:.6})||seek('Desk',walls,'mid');seek('Bookshelf',but(d?.side),'mid',{widths:[1.6,1.2,.8]});seek('Bookshelf',walls,'end',{widths:[1.2,.8]});if(A>8.5)seek('Armchair',walls,'end',{front:.4});seek('Filing',walls,'end')},
    utility:()=>{const m=walls[0];seek('Washer',m,'start');seek('Washer',m,'start');seek('Sink',walls,'mid',{widths:[1.2,.9,.6]});seek('TallUnit',walls,'end')},
    office:()=>{const n=rows('Work4',W>=D?0:90,{gaps:[1,1.1],x0:.7,x1:.7,y0:.7,y1:1})||rows('Desk',0,{gaps:[.7,.5],x0:.4,x1:.4,y0:.4,y1:.6});seek('Filing',walls,'end');seek('Filing',walls,'end');seek('Printer',walls,'end');seek('Bookshelf',walls,'start',{widths:[1.2,.8]});return n},
    manager:()=>{const s=walls[0],p=ahead({side:s,s:lenOf(s)/2},1.55);const t=free('Desk',p[0],p[1],(ROT[s]+180)%360,{w:1.8});if(t)for(const d of[-.4,.4]){const q=ahead({side:s,s:lenOf(s)/2+d},2.45);free('Chair',q[0],q[1],(ROT[s]+180)%360)}else seek('Desk',walls,'mid');seek('Bookshelf',but(s),'mid',{widths:[1.8,1.2,.8]});seek('Sofa',but(s),'mid',{widths:[1.8,1.5],front:.4});seek('Filing',walls,'end')},
    meeting:()=>{const lw=Math.max(W,D),sh=least,w=Math.min(6,lw-2.4);(w>=1.8&&sh>=2.9&&free('Meeting8',W/2,D/2,W>=D?0:90,{w,l:Math.min(1.4,Math.max(1,sh-2.4))}))||free('MeetingR',W/2,D/2)||table();seek('Board',W>=D?['w','e','n']:['n','s','w'],'mid',{widths:[2.4,1.8,1.2],off:.03});seek('Sideboard',walls,'mid',{front:.3})},
    reception:()=>{const s=far,p=ahead({side:s,s:lenOf(s)/2},1.75);free('Reception',p[0],p[1],ROT[s],{w:Math.min(3,lenOf(s)-1.6)});for(const q of S2)seek('Waiting',q,'end',{widths:[2.2,1.65,1.1],front:.4});seek('Planter',walls,'end');seek('Filing',s,'start');if(A>24)seek('Sofa3',S2,'mid',{front:.5})},
    cafe:()=>{const s=far,L=lenOf(s),b=ahead({side:s,s:L/2},1.35);free('Bar',b[0],b[1],ROT[s],{w:Math.min(4.5,L-1.4)});wall('CounterPlain',s,L/2,{w:Math.min(3.6,Math.floor((L-1.6)*20)/20)});wall('Display',s,L-.8);for(let i=0;i<4;i++)if(!seek('BoothSeat',S2[0],'mid',{}))break;const e={n:'y0',s:'y1',w:'x0',e:'x1'}[s],t={n:'y0',s:'y1',w:'x0',e:'x1'}[S2[0]],o={gaps:[.65,.65],x0:.35,x1:.35,y0:.35,y1:.6};o[e]=2.7;o[t]=Math.max(o[t],1.7);rows(v%3===2?'Cafe2':'Cafe4',0,o)||rows('Cafe2',0,o)},
    restaurant:()=>{const o={gaps:[.75,.75],x0:.45,x1:.45,y0:.45,y1:.9};if(v%3===1)rows('Banquet',0,{...o,gaps:[.9,.9]});else rows(v%3===2?'Table4':'Table',W>=D?0:90,o);seek('Sideboard',walls,'end');for(let i=0;i<3;i++)seek('Cafe2',S2,'mid',{off:.03})},
    shop:()=>{seek('Checkout',[doorSide,...S2],'end',{off:.9})||seek('Checkout',S2,'end',{off:.8});for(let i=0;i<3;i++)for(const q of[far,...S2])seek('Rail',q,i%2?'end':'start',{off:.05,front:.5});rows(v%3===1?'ShowTable':'Gondola',W>=D?90:0,{gaps:[1.1,1.1],x0:1.4,x1:1.4,y0:1.5,y1:1.6,w:Math.max(1.2,Math.min(2.4,least*.3))});seek('Fitting',[far],'end');seek('Fitting',[far],'end')},
    classroom:()=>{const s=far,L=lenOf(s);wall('Board',s,L/2,{w:Math.min(3.6,L*.5),off:.03});const p=ahead({side:s,s:L*(flip?.2:.8)},1.35);free('Teacher',p[0],p[1],ROT[s]);const r=(ROT[s]+180)%360,e={n:'y0',s:'y1',w:'x0',e:'x1'}[s],o={gaps:s==='n'||s==='s'?[.6,.35]:[.35,.6],x0:.4,x1:.4,y0:.4,y1:.4};o[e]=2.3;rows('SchoolDesk',r,o);seek('Bookshelf',[OPP[s],...S2],'end')},
    lab:()=>{rows('Lab',W>=D?90:0,{gaps:[1,1],x0:.8,x1:.8,y0:.9,y1:1.1});for(const q of[far,...S2])seek('CounterPlain',q,'mid',{widths:[3,2.4,1.8]});seek('Sink',walls,'end');seek('Board',far,'mid',{off:.03})},
    clinic:()=>{const b=seek('Couch',walls,flip?'end':'start',{front:.5}),d=seek('Desk',but(b?.side),'mid',{widths:[1.4,1.2]});if(d)for(const k of[-.95,.95])wall('Chair',d.side,d.s+k*1.05,{off:.06});seek('Basin',walls,'end',{w:.5});seek('Filing',walls,'end');seek('Wheelchair',walls,'end',{off:.05})},
    ward:()=>{const a=W>=D?['n','s']:['w','e'];for(const q of a){const L=lenOf(q),n=Math.floor((L-.2)/1.9);for(let i=0;i<n;i++){const s=L*(i+.5)/n;const b=wall('Hospital',q,s,{front:.5});if(b)wall('Bedside',q,s+.82)}}seek('Basin',walls,'end');seek('Desk',walls,'end',{widths:[1.2]})},
    gym:()=>{const s=far,L=lenOf(s),n=Math.floor((L-.3)/1.15);for(let i=0;i<n;i++)wall('Treadmill',s,L*(i+.5)/n,{off:.25});rows('Weights',0,{gaps:[.8,.8],x0:.5,x1:.5,y0:s==='n'?2.7:.5,y1:s==='s'?2.7:.8,ny:2});seek('Pew',walls,'mid',{widths:[1.8,1.2]})},
  };
  (R[type]||R.bedroom)();return out;
}
const HOLES={bathroom:'high',toilet:'high',utility:'high',office:'full',cafe:'shop',restaurant:'full',shop:'shop',reception:'full',livingdining:'full'};
// A new rectangular room gets a door on the lower wall and a window opposite.
function openings(type,W){
  const G=PM.geo,big=/^(office|cafe|restaurant|shop|classroom|lab|ward|gym|reception)$/.test(type),st=big?(/cafe|shop|reception/.test(type)?'french':'double'):'single',d=PM.lib.DOORS[st],w=Math.min(d.w,W*.8),k=HOLES[type]||'casement2',n=PM.lib.WINDOWS[k],ww=Math.min(k==='high'?n.w:Math.max(n.w,Math.min(3,W*.4)),W*.8);
  const edge=big?(W-w)/2:Math.min(.15,W-w);return[{id:G.uid(),type:'door',style:st,wall:2,pos:edge,width:w,height:2.1,sill:0,right:!big,outward:false},{id:G.uid(),type:'window',style:k,wall:0,pos:(W-ww)/2,width:ww,height:n.h,sill:n.sill,right:false,outward:false}];
}
// Fills a four-cornered room. Pieces are marked so the layout can be redone when the room is measured.
function apply(plan,room){
  const G=PM.geo,t=room.layout;plan.items=plan.items.filter(i=>i.lay!==room.id);if(!t||room.pts.length!==4)return;
  const s=(k,f)=>[...room.pts.map(p=>p[k])].sort((a,b)=>a-b)[f],x0=s(0,1),x1=s(0,2),y0=s(1,1),y1=s(1,2),W=x1-x0,D=y1-y0,holes=[];
  room.pts.forEach((_,i)=>{const e=G.edge(room,i),side=Math.abs(e.out[1])>Math.abs(e.out[0])?(e.out[1]<0?'n':'s'):e.out[0]<0?'w':'e',k=side==='n'||side==='s'?0:1;for(const x of G.along(plan,room,i)){const q=[x.pos,x.pos+x.o.width].map(v=>e.a[k]+e.u[k]*v-(k?y0:x0)).sort((a,b)=>a-b);holes.push({side,a:q[0],b:q[1],door:x.o.type==='door'})}});
  let n=0,k=plan.rooms.indexOf(room)+t.v;const quiet=/^(bathroom|toilet)$/.test(t.type),most=W*D>30?3:W*D>16?2:1;
  for(const f of furnish(t.type,t.v,W,D,holes)){                // a person or two, using the furniture
    const i={id:G.uid(),type:'furniture',piece:f.piece,p:[x0+f.x,y0+f.y],w:f.w,l:f.l,rot:f.rot,lay:room.id},u=PM.lib.users(i);
    if(!quiet&&n<most&&u.length&&!/^(Wardrobe|Drawers|Bookshelf|Fridge|Washer|Filing|Printer|Rail|Gondola|Treadmill)$/.test(f.piece)){i.who=u[k++%u.length];n++}
    plan.items.push(i);
  }
}
function sample(type,W,D,v=0){
  const G=PM.geo,T=TYPES[type];W=W||T[2];D=D||T[3];const p=G.newPlan(T[0]),r=G.makeRoom([[0,0],[W,0],[W,D],[0,D]],T[0]);r.openings=openings(type,W);r.layout={type,v};p.rooms=[r];p.view3={roof:'open',cut:true,trees:false,people:false};apply(p,r);return p;
}
PM.layout={TYPES,GROUPS:[...new Set(Object.values(TYPES).map(t=>t[1]))],furnish,openings,apply,sample};
})(globalThis.PM=globalThis.PM||{});
