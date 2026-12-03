// An original handscroll in viewing coordinates. +Z is toward the visitor.
// kind 0 = mountain/shore; 1 = distant wash; 2 = water light; 3 = dry brush.
const PI = Math.PI;
const clamp = (x,a=0,b=1) => Math.max(a,Math.min(b,x));
const mix = (a,b,t) => a+(b-a)*t;
const gauss = x => Math.exp(-x*x);

// Interpolate the artist's individual ledges with a slope-limited cubic.
function curve(keys,x) {
  if(x<=keys[0][0]) return keys[0][1];
  const last=keys.length-1;
  if(x>=keys[last][0]) return keys[last][1];
  let lo=0,hi=last;
  while(hi-lo>1) {
    const m=(lo+hi)>>1;
    if(keys[m][0]>x) hi=m; else lo=m;
  }
  const a=keys[lo],b=keys[hi],previous=keys[Math.max(0,lo-1)],next=keys[Math.min(last,hi+1)];
  const h=b[0]-a[0],t=(x-a[0])/h,t2=t*t,t3=t*t2,delta=(b[1]-a[1])/h;
  function slope(u,v) {
    if(u*v<=0) return 0;
    return 2*u*v/(u+v);
  }
  const s0=lo===0?delta:slope((a[1]-previous[1])/(a[0]-previous[0]),delta);
  const s1=hi===last?delta:slope(delta,(next[1]-b[1])/(next[0]-b[0]));
  return (2*t3-3*t2+1)*a[1]+(t3-2*t2+t)*h*s0+(-2*t3+3*t2)*b[1]+(t3-t2)*h*s1;
}

const ranges=[
  {
    id:0,kind:1,back:-.55,depth:.09,rough:.014,
    top:[[-2.41,.34],[-2.25,.40],[-2.05,.51],[-1.89,.47],[-1.64,.60],[-1.48,.57],
      [-1.28,.72],[-1.16,.70],[-.98,.88],[-.85,.80],[-.77,.83],[-.65,.66],[-.56,.62],
      [-.40,.66],[-.24,.53],[-.14,.56],[.05,.46],[.24,.51],[.48,.42],[.70,.39]],
    foot:[[-2.41,.325],[-2.0,.293],[-1.65,.342],[-1.25,.32],[-.94,.38],[-.67,.325],
      [-.43,.339],[-.19,.286],[.12,.322],[.46,.342],[.70,.355]],crags:[],
  },
  {
    id:1,kind:1,back:-.42,depth:.09,rough:.009,
    top:[[-.65,.31],[-.52,.38],[-.35,.39],[-.24,.48],[-.14,.46],[.02,.59],[.12,.53],
      [.28,.66],[.41,.73],[.53,.66],[.70,.74],[.97,.61],[1.18,.49]],
    foot:[[-.65,.299],[-.38,.275],[-.06,.289],[.20,.298],[.52,.349],[.80,.42],[1.18,.475]],crags:[],
  },
  {
    id:2,kind:0,back:-.21,depth:.25,rough:.025,
    top:[[-2.42,-.01],[-2.29,.19],[-2.14,.24],[-1.98,.44],[-1.90,.42],[-1.79,.65],
      [-1.72,.69],[-1.64,.55],[-1.53,.53],[-1.41,.37],[-1.31,.31],[-1.17,.43],
      [-1.10,.49],[-1.03,.39],[-.90,.37],[-.81,.28],[-.72,.27],[-.64,.33],
      [-.52,.28],[-.39,.21],[-.23,.24],[-.12,.18]],
    foot:[[-2.42,-.027],[-2.23,-.24],[-1.95,-.34],[-1.60,-.27],[-1.36,-.34],[-1.12,-.21],
      [-.89,-.11],[-.72,-.07],[-.58,.041],[-.39,.087],[-.23,.14],[-.12,.159]],
    crags:[[-1.76,-2.02,.22,.10,.032],[-1.62,-1.41,.11,.08,.048],
      [-1.10,-1.28,.15,.073,.035],[-.67,-.91,.10,.09,-.045]],
  },
  {
    id:3,kind:0,back:-.155,depth:.34,rough:.031,
    top:[[-.056,.245],[.083,.33],[.185,.36],[.319,.613],[.385,.623],[.480,.84],
      [.554,.88],[.605,.744],[.687,.713],[.774,.894],[.834,1.046],[.918,1.072],
      [1.001,1.326],[1.066,1.409],[1.122,1.399],[1.177,1.234],[1.226,1.207],
      [1.258,1.072],[1.331,1.017],[1.385,1.044],[1.446,1.205],[1.518,1.242],
      [1.569,1.112],[1.639,1.026],[1.714,.881],[1.789,.903],[1.854,.981],
      [1.916,.953],[1.978,.753],[2.077,.717],[2.145,.597],[2.187,.444],
      [2.252,.459],[2.324,.332],[2.406,.274],[2.462,.104]],
    foot:[[-.056,.229],[.105,.131],[.27,.044],[.43,-.143],[.68,-.266],[.82,-.371],
      [1.05,-.407],[1.27,-.436],[1.55,-.387],[1.72,-.409],[1.94,-.327],
      [2.19,-.304],[2.37,-.132],[2.462,.085]],
    // top abscissa, toe abscissa, forward relief, width, change of direction
    crags:[[.483,.122,.18,.100,.071],[.60,.40,.102,.066,-.05],[1.074,.620,.32,.155,-.125],
      [.956,.79,.103,.072,.025],[1.154,1.264,.18,.084,.085],[1.494,1.172,.241,.129,.102],
      [1.593,1.746,.14,.092,-.055],[1.866,1.713,.19,.115,.055],[2.146,2.005,.118,.088,-.083]],
  },
];

function rangePoint(range,x,v) {
  const top=range.top,span=top[top.length-1][0]-top[0][0],u=clamp((x-top[0][0])/span);
  const end=Math.pow(Math.sin(PI*u),.56),bottom=curve(range.foot,x);
  const broken=(.45*Math.sin(x*48+range.id)+.28*Math.sin(x*79+.9*range.id)
    +.27*Math.sin(x*129+3.3))*range.rough*end;
  const y=mix(bottom,curve(top,x)+broken,v);
  const taper=Math.sin(v*PI*.92+.10);
  let z=range.back+range.depth*(.41+.38*(1-v)+.16*Math.sin(x*3.53+v*2.20+range.id))
    +range.rough*.49*Math.sin(14.6*x-4.1*v)*end;
  for(const [summit,toe,height,width,hook] of range.crags) {
    const spine=mix(toe,summit,v)+hook*Math.sin(PI*v);
    const d=(x-spine)/(width*(.70+.46*(1-v)));
    const profile=gauss(d*(d<0?.66:1.50))-.31*gauss((d-1.38)*1.51);
    z+=height*profile*taper;
  }
  return [x,y,z];
}

// The river widens down-scroll and folds back twice. Its water is open space;
// only the broken edges and four short reflections will receive particles.
const course=[[0,.055],[.105,.194],[.195,.123],[.295,-.226],[.391,-.482],
  [.477,-.408],[.567,.018],[.644,.277],[.718,.219],[.817,-.110],[.915,-.667],[1,-.893]];
const shoreOutside=[
  [[0,-.49],[.16,-1.09],[.32,-1.85],[.45,-2.265],[.57,-2.449],[.69,-2.351],
    [.80,-2.231],[.90,-1.906],[1,-1.649]],
  [[0,.52],[.16,.973],[.32,1.649],[.45,2.176],[.57,2.387],[.69,2.237],
    [.80,1.684],[.90,.626],[1,-.410]],
];

function terrace(side,t) {
  return side<0?.32+.28*t+.14*Math.sin(8.4*t+.45):.51+.17*Math.sin(10.4*t-.85)-.12*t;
}

function bankPoint(side,t,u) {
  const inner=curve(course,t)+side*(.045+.205*t*t+.026*Math.sin(PI*t)**2);
  const outer=curve(shoreOutside[side>0?1:0],t)
    +.022*Math.sin(39*t+side)*Math.sin(t*PI)**2;
  const x=mix(inner,outer,u);
  const baseY=.264-1.621*t;
  const mound=Math.sin(PI*u)*Math.sin(PI*Math.min(1,t*1.32));
  const uneven=(.108+.071*Math.sin(9*t+side)+.045*Math.sin(21*t+2*side))*mound;
  const crease=(u-terrace(side,t))/.110;
  const relief=(gauss(crease)-.28*gauss((crease-1.15)*1.75))
    *gauss((t-(side<0?.57:.72))/.28)*Math.sin(PI*u);
  const y=baseY+uneven+relief*(side<0?.104:.058)-.060*u*u*Math.sin(PI*t*1.7+side*.28)
    +.037*Math.sin(PI*u)*(side<0?-.6:1)*t;
  const shelf=.032*Math.sin(t*20+u*5.1+side)*mound;
  const z=-.033+.440*t+.119*Math.sin(PI*u)*Math.sin(PI*t)
    +.059*u*Math.sin(9*t+side)+shelf+relief*(side<0?.161:.098);
  return [x,y,z];
}

function emit(out,a,b,c,kind,part) {
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2];
  const vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
  let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  const len=Math.hypot(nx,ny,nz);
  if(len<1e-9) return;
  if(nz<0) { [b,c]=[c,b];nx=-nx;ny=-ny;nz=-nz; }
  nx/=len;ny/=len;nz/=len;
  for(const p of [a,b,c]) out.push(...p,nx,ny,nz,(p[0]+2.47)/4.94,(1.45-p[1])/2.9,kind,part);
}

function grid(out,cols,rows,point,kind,part) {
  let lower=Array.from({length:cols+1},(_,i)=>point(i/cols,0));
  for(let j=1;j<=rows;j++) {
    const upper=Array.from({length:cols+1},(_,i)=>point(i/cols,j/rows));
    for(let i=0;i<cols;i++) {
      const a=lower[i],b=lower[i+1],c=upper[i+1],d=upper[i];
      if((i+j)%2) {emit(out,a,b,d,kind,part);emit(out,b,c,d,kind,part);}
      else {emit(out,a,b,c,kind,part);emit(out,a,c,d,kind,part);}
    }
    lower=upper;
  }
}

// Build narrow tapered strokes in viewing space while keeping their authored
// depth. They can catch a different particle pigment from the mountain skins.
function stroke(out,path,steps,halfWidth,kind,part) {
  const samples=Array.from({length:steps+1},(_,i)=>path(i/steps));
  const sides=samples.map((p,i)=>{
    const a=samples[Math.max(0,i-1)],b=samples[Math.min(steps,i+1)];
    const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy)||1;
    const w=halfWidth*(.22+.78*Math.sin(PI*i/steps)**.62);
    return [[p[0]-dy*w/n,p[1]+dx*w/n,p[2]],[p[0]+dy*w/n,p[1]-dx*w/n,p[2]]];
  });
  for(let i=0;i<steps;i++) {
    emit(out,sides[i][0],sides[i][1],sides[i+1][0],kind,part);
    emit(out,sides[i][1],sides[i+1][1],sides[i+1][0],kind,part);
  }
}

function pinetree(out,x,y,z,scale,lean,part) {
  const root=q=>[x+scale*(lean*q+.064*Math.sin(q*5.1)),y+scale*q,z+.012*q];
  stroke(out,root,12,scale*.023,3,part);
  for(const [h,w,offset,slant] of [[.44,.32,-.14,-.06],[.60,.37,.17,.13],[.75,.36,-.16,-.07],[.91,.242,.031,.03]]) {
    const stem=root(h),center=stem[0]+offset*scale;
    stroke(out,t=>[mix(stem[0],center,t),stem[1]+scale*(.06*t-.035*Math.sin(PI*t)),z+.017],5,.012*scale,3,part);
    grid(out,10,2,(u,v)=>{
      const d=u*2-1,tip=Math.max(0,1-d*d);
      const xx=center+scale*(d*w+slant*(v-.5));
      const crown=(.039+.112*v)*tip+.016*Math.sin(14*u+h*11)*Math.sin(PI*u);
      return [xx,stem[1]+scale*(crown+slant*d),z+.023+.028*tip];
    },3,part);
  }
}

export function createInkLandscape(compact=false) {
  const out=[];
  const resolution=compact?[[54,4],[43,4],[62,10],[92,15]]:[[81,6],[57,6],[83,15],[125,22]];
  for(const [i,range] of ranges.entries()) {
    const x0=range.top[0][0],x1=range.top[range.top.length-1][0];
    grid(out,...resolution[i],(u,v)=>rangePoint(range,mix(x0,x1,u),v),range.kind,range.id);
  }
  for(const side of [-1,1]) {
    grid(out,compact?50:69,compact?5:8,(t,u)=>bankPoint(side,t,u),0,side<0?4:5);
    const spans=side<0?[[.025,.254],[.329,.531],[.597,.774],[.85,1]]:[[.115,.318],[.425,.662],[.733,.945]];
    for(const [a,b] of spans) stroke(out,v=>{
      const p=bankPoint(side,mix(a,b,v),.001); p[2]+=.015; return p;
    },compact?18:25,side<0?.014:.010,2,side<0?6:7);
    const ledges=side<0?[[.36,.52],[.58,.73],[.77,.845]]:[[.53,.68],[.735,.881]];
    for(const [a,b] of ledges) stroke(out,v=>{
      const t=mix(a,b,v),p=bankPoint(side,t,terrace(side,t)+.018);
      p[2]+=.009;return p;
    },compact?10:16,.008,3,side<0?12:13);
  }
  for(const [t,len,off] of [[.319,.054,-.007],[.537,.072,.004],[.744,.094,.014],[.933,.118,-.024]]) {
    stroke(out,u=>{
      const a=bankPoint(-1,t,0),b=bankPoint(1,t,0);
      return [mix(a[0],b[0],.54)+(u-.5)*len,.264-1.621*t+off+.002*Math.sin(PI*u),
        mix(a[2],b[2],.5)-.021];
    },6,.004,2,8);
  }
  for(const range of ranges.slice(2)) {
    for(const [i,[summit,toe,,width,hook]] of range.crags.entries()) {
      if(i%3===1) continue;
      const v0=.20+.063*(i%3),v1=.885-.06*(i%2);
      stroke(out,t=>{
        const v=mix(v0,v1,t),x=mix(toe,summit,v)+hook*Math.sin(PI*v)+width*.32;
        const p=rangePoint(range,x,v);p[2]+=.014;return p;
      },compact?16:24,.009,3,range.id===3?10:9);
    }
    const from=range.id===3?.723:-1.993,to=range.id===3?1.638:-1.369;
    stroke(out,t=>{const p=rangePoint(range,mix(from,to,t),1);p[2]+=.008;return p;},
      compact?46:72,.0095,3,range.id===3?10:9);
  }
  pinetree(out,-2.104,-.379,.381,.483,-.21,11);
  pinetree(out,-1.964,-.389,.377,.301,.12,11);
  pinetree(out,-2.253,-.381,.351,.245,-.13,11);
  return new Float32Array(out);
}
