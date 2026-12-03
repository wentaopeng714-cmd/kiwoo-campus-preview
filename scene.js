export const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
export const mix = (a, b, t) => a + (b - a) * t;

export function smooth(lo, hi, value) {
  const t = clamp((value - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
}

export function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export const palette = [
  {base:[.023,.015,.039],light:[.044,.037,.068],reflected:[.036,.028,.051]},
  {base:[.016,.048,.088],light:[.059,.164,.220],reflected:[.022,.141,.195]},
  {base:[.086,.062,.062],light:[.179,.120,.107],reflected:[.172,.100,.075]},
  {base:[.037,.036,.066],light:[.122,.096,.208],reflected:[.131,.082,.196]},
  {base:[.926,.929,.888],light:[.038,.031,.049],reflected:[.049,.048,.032]},
];

const compositions = [
  // [x, y, width] at rest for landscape and portrait, and roll in each orientation.
  {wide:[.684,.433,.455],portrait:[.526,.343,.666],yaw:-.23,pitch:.10,roll:[.145,.33],enter:[.34,.22,1.21],exit:[-.58,-.36,-.94]},
  {wide:[.661,.423,.541],portrait:[.519,.361,.736],yaw:.10,pitch:.10,roll:[-.07,.12],enter:[.47,.26,-1.27],exit:[.51,-.442,.98]},
  {wide:[.421,.396,.519],portrait:[.489,.366,.730],yaw:-.13,pitch:.14,roll:[-.09,-.18],enter:[-.48,.24,1.16],exit:[-.53,-.31,-1.09]},
  {wide:[.666,.417,.532],portrait:[.524,.365,.80],yaw:.11,pitch:.12,roll:[-.06,.07],enter:[.47,.29,-1.37],exit:[.29,-.446,.97]},
];

function colorGrade(position) {
  const index = Math.min(palette.length - 1, Math.floor(position));
  const next = Math.min(palette.length - 1, index + 1);
  const blend = smooth(.30,.91,position-index);
  const {base,light,reflected} = palette[index], target = palette[next];
  const merge = (a,b) => a.map((value,k)=>mix(value,b[k],blend));
  return {
    base:merge(base,target.base), light:merge(light,target.light), reflected:merge(reflected,target.reflected),
    paper: index === palette.length - 1 ? 1 : next === palette.length - 1 ? blend : 0,
  };
}

function fieldAt(index, position, aspect, portrait, pointer, time, reduce) {
  const shot = compositions[index];
  const [cx,cy,span] = portrait ? shot.portrait : shot.wide;
  const d = position - index;
  const entry = reduce ? 0 : 1 - smooth(-1.02,-.065,d);
  const exit = reduce ? 0 : smooth(.065,.91,d);
  const alpha = smooth(-.984,-.71,d) * (1 - smooth(.64,index===3?1.025:.997,d));
  const { enter, exit: leave } = shot;
  const sway = portrait ? .84 : 1;
  const width = Math.min(span,(portrait?.82:1.20)/aspect) * (1-.49*entry+.63*exit);
  return {
    index,alpha,progress:exit-entry,depth:.10+.39*entry-.40*exit,
    eye:7.6+2.4*entry-1.52*exit,
    box:{x:cx+sway*(enter[0]*entry+leave[0]*exit),y:cy+enter[1]*entry+leave[1]*exit,w:width,h:width*aspect},
    pose:{
      yaw:shot.yaw+enter[2]*entry+leave[2]*exit+(pointer.x-.5)*.20+Math.sin(time*.28+index)*.055,
      pitch:shot.pitch+entry*.34-exit*.22+(pointer.y-.5)*.17+Math.sin(time*.37+index*.7)*.027,
      roll:shot.roll[Number(portrait)]+(leave[0]<0?-1:1)*.25*exit+.16*entry+Math.sin(time*.23+index)*.018,
    },
  };
}

export function assemble(width,height,time,position,pointer,reduce=false) {
  const aspect=width/Math.max(1,height), portrait=width<=700||aspect<.90;
  const last=compositions.length, chapter=clamp(position,0,last);
  const active=Math.round(chapter);
  const cameraPosition=reduce?active:chapter;
  const fields=[];
  for(let index=0;index<last;index++){
    if(Math.abs(index-cameraPosition)>1.05)continue;
    const field=fieldAt(index,cameraPosition,aspect,portrait,pointer,time,reduce);
    if(field.alpha>.005)fields.push(field);
  }
  fields.sort((a,b)=>b.depth-a.depth);
  const tone=colorGrade(cameraPosition);
  const foreground=fields.find(f=>f.index===active)??null;
  const fraction=chapter-Math.floor(chapter);
  return {width,height,aspect,portrait,chapter,active,fields,foreground,paper:tone.paper,tone,
    crossing:reduce?0:Math.sin(fraction*Math.PI)**2,fraction, screenOrigin:foreground?.box??{x:.60,y:.38}};
}

export function workProjector(field) {
  const {pose,box,eye}=field;
  const cosX=Math.cos(pose.yaw),sinX=Math.sin(pose.yaw);
  const cosY=Math.cos(pose.pitch),sinY=Math.sin(pose.pitch);
  const cosZ=Math.cos(pose.roll),sinZ=Math.sin(pose.roll);
  return (x,y,z)=>{
    const ax=cosX*x-sinX*z, az=sinX*x+cosX*z;
    const by=cosY*y-sinY*az, depth=sinY*y+cosY*az;
    const rx=cosZ*ax-sinZ*by,ry=sinZ*ax+cosZ*by;
    const scale=.225*eye/Math.max(3.4,eye-depth);
    return {x:box.x+rx*box.w*scale,y:box.y-ry*box.h*scale,z:depth};
  };
}
