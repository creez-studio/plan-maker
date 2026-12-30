// Site calculations. Each takes lengths in metres and angles in degrees.
// run(v) returns results, or a string that says what is wrong with the measurements.
(function(PM){
'use strict';
const D=180/Math.PI,sq=x=>x*x,len=(name,v,main)=>({name,v,type:'len',main}),deg=(name,v,main)=>({name,v,type:'deg',main}),txt=(name,v)=>({name,v,type:'text'});
const L=(id,label)=>({id,label,type:'len'}),A=(id,label)=>({id,label,type:'deg'});
const T='M20 90H140V20Z';                              // right triangle, right angle at the bottom right
const CALCS=[
  {id:'corner',group:'Corners and inclined walls',name:'Corner angle',about:'Is a corner square? Mark a point on each wall, then measure between the marks.',
    fields:[L('a','A: along the first wall'),L('b','B: along the second wall'),L('c','C: between the two marks')],
    pic:{path:'M30 95L135 95M30 95L55 15',dash:'M110 95L48 38',at:[['A',72,109],['B',28,58],['C',88,60]]},
    run:({a,b,c})=>{
      if(c>=a+b||c<=Math.abs(a-b))return'These three lengths cannot make a corner. Measure C again.';
      const g=Math.acos((a*a+b*b-c*c)/(2*a*b))*D,off=Math.tan((g-90)/D)*1000,s=Math.hypot(a,b);
      return[deg('Corner angle',g,true),txt('Square?',Math.abs(g-90)<.3?'Yes':`No, ${Math.abs(Math.round(off))} mm out for every metre, ${g>90?'opening out':'closing in'}`),len('C would be this if square',s)];
    },apply:'corner',result:r=>r[0].v},
  {id:'incline',group:'Corners and inclined walls',name:'Inclined wall',about:'Measure from a straight line, such as the opposite wall, to the inclined wall in two places.',
    fields:[L('a','A: first distance'),L('b','B: second distance'),L('d','D: between the two places')],
    pic:{path:'M20 95H140M20 55L140 20',dash:'M35 95V51M120 95V26',at:[['A',26,75],['B',130,65],['D',78,109]]},
    run:({a,b,d})=>{const x=Math.abs(b-a);return[deg('Wall leans by',Math.atan2(x,d)*D,true),len('True length between the two places',Math.hypot(x,d)),len('Difference over that distance',x),deg('Corner with a square side wall',90-Math.atan2(b-a,d)*D)]}},
  {id:'long',group:'Pythagoras',name:'Long side of a triangle',about:'Two sides that meet at a square corner give the side across.',
    fields:[L('a','A: base'),L('b','B: height')],pic:{path:T,dash:'',at:[['A',80,104],['B',150,58],['?',70,48]]},
    run:({a,b})=>[len('Side across',Math.hypot(a,b),true),deg('Slope from the base',Math.atan2(b,a)*D),txt('To set out a square corner','Mark 3 m and 4 m along the walls. The marks must be 5 m apart.')]},
  {id:'short',group:'Pythagoras',name:'Side you cannot reach',about:'Measure the sloping side and one other side. The corner must be square.',
    fields:[L('c','C: sloping side'),L('a','A: side you can reach')],pic:{path:T,dash:'',at:[['A',80,104],['?',150,58],['C',70,48]]},
    run:({a,c})=>c<=a?'The sloping side must be the longest. Measure it again.':[len('Missing side',Math.sqrt(sq(c)-sq(a)),true),deg('Slope from side A',Math.acos(a/c)*D)]},
  {id:'height',group:'Pythagoras',name:'Height with something in the way',about:'Stand back and shoot the top, level to the wall, then the bottom, all from the same spot.',
    fields:[L('t','T: to the top'),L('m','M: level to the wall'),L('b','B: to the bottom')],pic:{path:'M135 10V100M25 65L135 10M25 65L135 100',dash:'M25 65H135',at:[['T',72,30],['M',98,60],['B',72,95]]},
    run:({t,m,b})=>t<=m||b<m?'T and B must be longer than M. Hold the laser at one spot and measure again.':[len('Full height',Math.sqrt(sq(t)-sq(m))+Math.sqrt(sq(b)-sq(m)),true),len('Above the laser',Math.sqrt(sq(t)-sq(m))),len('Below the laser',Math.sqrt(sq(b)-sq(m)))]},
  {id:'part',group:'Pythagoras',name:'Height between two high points',about:'For a window or beam above you: shoot its top, its bottom, then level to the wall.',
    fields:[L('t','T: to the higher point'),L('b','B: to the lower point'),L('m','M: level to the wall')],pic:{path:'M135 10V55M25 100L135 10M25 100L135 55',dash:'M25 100H135V55',at:[['T',65,50],['B',92,86],['M',80,113]]},
    run:({t,b,m})=>!(t>b&&b>=m)?'T must be longer than B, and B longer than M. Measure again.':[len('Between the points',Math.sqrt(sq(t)-sq(m))-Math.sqrt(sq(b)-sq(m)),true),len('Higher point above the laser',Math.sqrt(sq(t)-sq(m))),len('Lower point above the laser',Math.sqrt(sq(b)-sq(m)))]},
  {id:'angle',group:'Angles and slopes',name:'Height from an angle',about:'Shoot the top once in distance mode and once in angle mode, from the same spot.',
    fields:[L('c','C: distance to the top'),A('g','G: angle up from level')],pic:{path:T,dash:'',at:[['G',48,86],['?',150,58],['C',70,48]]},
    run:({c,g})=>g<=0||g>=90?'The angle must be between 0° and 90°.':[len('Height above the laser',c*Math.sin(g/D),true),len('Level distance to the wall',c*Math.cos(g/D))]},
  {id:'slope',group:'Angles and slopes',name:'Ramp, stair or roof slope',about:'Rise is the height gained. Run is the level length.',
    fields:[L('r','R: rise'),L('n','N: run')],pic:{path:T,dash:'',at:[['N',80,104],['R',150,58]]},
    run:({r,n})=>[deg('Slope',Math.atan2(r,n)*D,true),txt('As a ratio','1 in '+(n/r).toFixed(1)),txt('As a percentage',(r/n*100).toFixed(1)+' %'),len('Length along the slope',Math.hypot(r,n))]},
  {id:'thick',group:'Walls and shapes',name:'Hidden wall thickness',about:'Measure the outside once and the two rooms inside. What is left is wall.',
    fields:[L('o','O: outside, end to end'),L('a','A: first room inside'),L('b','B: second room inside'),L('e','E: both end walls together')],pic:{path:'M15 25H145V85H15ZM22 32H72V78H22ZM82 32H138V78H82Z',dash:'M15 100H145',at:[['A',47,58],['B',110,58],['O',80,113],['?',77,20]]},
    run:({o,a,b,e})=>o<=a+b+e?'The rooms and end walls are already longer than the outside. Measure again.':[len('Wall between the rooms',o-a-b-e,true)]},
  {id:'curve',group:'Walls and shapes',name:'Curved wall or arch',about:'Measure straight across the curve, then from the middle of that line to the curve.',
    fields:[L('c','C: straight across'),L('h','H: middle to the curve')],pic:{path:'M20 85Q80 -15 140 85',dash:'M20 85H140M80 85V35',at:[['C',50,99],['H',90,65]]},
    run:({c,h})=>{const r=c*c/(8*h)+h/2,a=2*Math.atan2(c/2,r-h);return[len('Radius',r,true),len('Length along the curve',r*(a<0?a+2*Math.PI:a)),deg('Angle of the curve',(a<0?a+2*Math.PI:a)*D)]}},
  {id:'tri',group:'Walls and shapes',name:'Odd corner or plot',about:'Split any odd shape into triangles. Three sides give the area and every angle.',
    fields:[L('a','A: first side'),L('b','B: second side'),L('c','C: third side')],pic:{path:'M20 95H140L60 20Z',dash:'',at:[['A',80,109],['B',112,52],['C',28,55]]},
    run:({a,b,c})=>{const s=(a+b+c)/2,k=s*(s-a)*(s-b)*(s-c);if(k<=0)return'These three lengths do not close into a triangle. Measure again.';const an=(x,y,z)=>Math.acos((y*y+z*z-x*x)/(2*y*z))*D;return[{name:'Area',v:Math.sqrt(k),type:'area',main:true},deg('Angle facing A',an(a,b,c)),deg('Angle facing B',an(b,a,c)),deg('Angle facing C',an(c,a,b))]}},
];
PM.calc={CALCS,find:id=>CALCS.find(c=>c.id===id)};
})(globalThis.PM=globalThis.PM||{});
