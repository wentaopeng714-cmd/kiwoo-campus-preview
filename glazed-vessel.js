import { clamp, mix } from './scene.js';

const tau=Math.PI*2;
const profile=[
  [-1.79,.48],[-1.75,.59],[-1.64,.62],[-1.58,.58],[-1.42,.76],[-1.17,.99],
  [-.87,1.18],[-.47,1.30],[-.03,1.31],[.38,1.20],[.68,.98],[.95,.72],
  [1.16,.49],[1.33,.36],[1.51,.35],[1.62,.39],[1.66,.47],[1.73,.48],
];

function radius(y){
  let i=1;
  while(i<profile.length-1&&profile[i][0]<y)i++;
  const a=profile[Math.max(0,i-2)], b=profile[i-1], c=profile[i], d=profile[Math.min(profile.length-1,i+1)];
  const dt=c[0]-b[0], t=clamp((y-b[0])/dt);
  const mb=(c[1]-a[1])/(c[0]-a[0]), mc=(d[1]-b[1])/(d[0]-b[0]);
  const eased=(2*t*t*t-3*t*t+1)*b[1]+(t*t*t-2*t*t+t)*dt*mb
    +(-2*t*t*t+3*t*t)*c[1]+(t*t*t-t*t)*dt*mc;
  return eased;
}

function skin(theta,y,size){
  const waist=Math.exp(-((y+.37)**2)*.53);
  const corrugation=(.019*Math.cos(13*theta+y*.83)+.020*Math.sin(5*theta-y*1.9))*waist;
  const asymmetry=.063*Math.sin(1.72*y+.28);
  const r=size*(1+corrugation);
  return [Math.cos(theta)*r+asymmetry,y+.031*Math.sin(2*theta+y)*waist,Math.sin(theta)*r*.86];
}

function sample(theta,y,radiusAt,inner){
  const p=skin(theta,y,radiusAt(y));
  const h=.002, along=skin(theta+h,y,radiusAt(y)), up=skin(theta,y+h,radiusAt(y+h));
  const ax=along[0]-p[0],ay=along[1]-p[1],az=along[2]-p[2];
  const bx=up[0]-p[0],by=up[1]-p[1],bz=up[2]-p[2];
  const nx=by*az-bz*ay,ny=bz*ax-bx*az,nz=bx*ay-by*ax;
  const scale=(inner?-1:1)/Math.max(1e-9,Math.hypot(nx,ny,nz));
  return [...p,nx*scale,ny*scale,nz*scale,theta/tau,(y+1.79)/3.52];
}

export function createGlazedVessel(compact=false){
  const geometry=[], segments=compact?74:108, bands=compact?53:77;
  function section(from,to,rows,radiusAt,kind,inner=false){
    const vertices=Array.from({length:rows+1},(_,j)=>
      Array.from({length:segments+1},(_,i)=>sample(tau*i/segments,mix(from,to,j/rows),radiusAt,inner)));
    for(let j=0;j<rows;j++){
      for(let i=0;i<segments;i++){
        const a=vertices[j][i],b=vertices[j][i+1],c=vertices[j+1][i+1],d=vertices[j+1][i];
        const material=typeof kind==='function'?kind(a):kind;
        for(const vertex of [a,b,c,a,c,d])geometry.push(...vertex,material,0);
      }
    }
  }
  section(-1.79,1.73,bands,radius,p=>p[1]<-1.58?2:p[1]>1.59?1:0);
  section(1.22,1.73,compact?9:13,y=>Math.max(.05,radius(y)-.058),2,true);
  section(1.73,1.745,3,y=>mix(.483,.422,smoothRim((y-1.73)/.015)),1);
  return new Float32Array(geometry);
}

function smoothRim(t){return Math.pow(clamp(t),.76);}
