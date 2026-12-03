import { clamp, mix, random, smooth } from './scene.js';

export const BRUSH_TOP=-1.56;
const knots=[
  [0,.73,.02], [1.7,.66,.11], [3.6,-.48,.24], [5.7,-.92,.35],
  [7.8,-.16,.08], [9.2,.83,-.33], [10.8,.53,-.51], [12.9,-.74,-.14],
  [15.4,.03,.15], [17.3,1.12,.31], [19.1,.81,.06], [21.5,-.53,-.26],
  [23.1,-.17,-.44],
];
export const BRUSH_LENGTH=knots.at(-1)[0];

function cubic(a,b,c,d,t){
  return b+.5*t*((c-a)+t*(2*a-5*b+4*c-d+t*(3*b-3*c+d-a)));
}

function center(distance){
  const s=clamp(distance,0,BRUSH_LENGTH);
  let i=1;
  while(i<knots.length-1&&knots[i][0]<s)i++;
  const a=knots[Math.max(0,i-2)], b=knots[i-1], c=knots[i], d=knots[Math.min(knots.length-1,i+1)];
  const t=(s-b[0])/(c[0]-b[0]);
  return [cubic(a[1],b[1],c[1],d[1],t),cubic(a[2],b[2],c[2],d[2],t)];
}

export function brushCenter(y,compact=false){
  const [x,z]=center(BRUSH_TOP-y);
  return [x*(compact?.74:1),z];
}

export function brushResolution(compact=false){
  return compact?{rows:52,columns:350}:{rows:78,columns:520};
}

export function brushProjection(view){
  const {camera,lens,shapes}=view;
  const pose=shapes.axis;
  const cos=Math.cos(pose.yaw), sin=Math.sin(pose.yaw);
  return (x,y,z,out={})=>{
    const depth=camera[2]-pose.z-(x*sin+z*cos)*pose.scale;
    out.x=.5+(pose.x-camera[0]+(x*cos-z*sin)*pose.scale)*lens[0]/(2*depth);
    out.y=.5-(pose.y-camera[1]+y*pose.scale)*lens[1]/(2*depth);
    return out;
  };
}

// Shared by the Canvas renderer and the text particles as they reach the brush.
export function flowResponse(x,y,worldY,seed,aspect,time,ink,out){
  const dx=(x-ink.x)*aspect, dy=y-ink.y;
  const distance=Math.hypot(dx,dy);
  const contact=(1-smooth(.014,.194,distance))*ink.heat*ink.level;
  const band=(worldY-ink.center)/2.35;
  const glow=ink.level*(.095+.905*Math.exp(-band*band));
  const wave=Math.sin(49*dy-time*5.7+seed*.68)*contact;
  const fringe=Math.sin(seed*51+time*1.9)*contact;
  const move=ink.move;
  out.x=x+(contact*(.086*ink.bendX+.25*dx-.67*dy)+wave*.025+fringe*.013)*move/aspect;
  out.y=y+(contact*(.048*ink.bendY+.20*dy+.46*dx)+wave*.008)*move;
  out.contact=contact;
  out.glow=glow;
  return out;
}

export function createBrushStroke(compact=false){
  const {rows,columns}=brushResolution(compact);
  const points=new Float32Array(rows*columns*9), rand=random(109013);
  const tint=[[.82,.94,.71],[.34,.76,.89],[1,.69,.48],[.67,.64,1]];
  const spread=compact?.74:1;
  const bristles=Array.from({length:rows},(_,i)=>({
    offset:(i+.20+rand()*.60)/rows*2-1, n:rand(), foot:rand(), opacity:rand(),
  }));
  let write=0;
  for(let j=0;j<columns;j++){
    const s=BRUSH_LENGTH*(j+.45)/columns, y=BRUSH_TOP-s;
    const [cx,cz]=center(s);
    const turn=Math.sin(s*.91)+.48*Math.cos(s*1.87)+.10*Math.sin(s*7.3);
    const pigmentPosition=clamp((s+.35)/6.22,0,3);
    const section=Math.min(2,Math.floor(pigmentPosition));
    const blend=smooth(.48,.94,pigmentPosition-section);
    const width=(.35+.16*Math.cos(s*.62+1.6)+.23*Math.sin(s*.74+1.13)**2+.15*Math.sin(s*1.24)**4)
      *smooth(0,.61,s)*(1-smooth(19.6,23.15,s));
    for(const bristle of bristles){
      const {offset,n,foot,opacity}=bristle;
      const fleck=rand(), edge=Math.abs(offset);
      const dry=smooth(.53,.90,edge)*smooth(.24,.82,.5+.5*Math.sin(s*.77+n*8));
      const feather=(.018+.14*edge**4)*(rand()-rand());
      const fibers=.48+.52*Math.sin(s*(.91+n*.18)+n*15.3+turn*.3)**2;
      const split=.054*Math.sin(s*2.48+n*9.1);
      const x=cx+(offset+split)*width+feather;
      const z=cz+offset*.085+Math.sin(s*1.15+n*13.22)*.051+(fleck-.5)*.15;
      const pigment=.70+.30*opacity + .08*Math.sin(foot*7+s*1.6);
      const pin=fleck**9;
      const lip=smooth(.58,.97,edge)*(1-dry*.62);
      const tail=smooth(0,.21,s)*(1-smooth(20.9,23.1,s));
      const a=tail*((.051+.29*fibers+.17*lip)*(1-dry*.59)+.21*pin);
      points[write++]=x*spread;
      points[write++]=y+(rand()-.5)*.056+offset*width*turn*.19;
      points[write++]=z;
      for(let k=0;k<3;k++)points[write++]=mix(tint[section][k],tint[section+1][k],blend)*pigment;
      points[write++]=a;
      points[write++]=.82+.54*fibers+.88*pin;
      points[write++]=(n+.12*fleck+.004*j)%1;
    }
  }
  return points;
}
