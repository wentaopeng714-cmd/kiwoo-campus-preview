import { clamp, mix, random, smooth } from './scene.js';
import { program } from './light.js?v=20261203-stroke';

const accents=[
  [.83,.92,.49],[.43,.83,1],[1,.74,.47],[.77,.72,1],[.32,.38,.20],
];

export function createPointerDust(compact=false){
  const limit=compact?420:880, stride=8;
  const grains=new Float32Array(limit*stride), data=new Float32Array(limit*5);
  const state={data,count:0,color:accents[0],paper:0};
  const rand=random(80741);
  let next=0,last=null;

  function move(p,width,height,now,pressure){
    const previous=last;
    last={x:p.x,y:p.y,now};
    if(!previous||now-previous.now>210)return;
    const aspect=width/height;
    const dx=(p.x-previous.x)*aspect,dy=p.y-previous.y;
    const length=Math.hypot(dx,dy);
    if(length<.0013||length>.24)return;
    const nx=dx/length,ny=dy/length;
    const steps=Math.round(clamp(length*height*.99,2,compact?17:30)*(pressure?.92:1));
    for(let j=0;j<steps;j++){
      const i=next*stride;
      const progress=(j+rand()*.8)/steps;
      const scatter=(rand()-rand())*(.008+length*.45)*(.33+rand()*.67);
      const kick=.009+rand()*.032+length*.14;
      const streak=rand();
      const lifetime=.51+rand()*.91+streak**3*.38;
      grains[i]=mix(previous.x,p.x,progress)+ny*scatter/aspect;
      grains[i+1]=mix(previous.y,p.y,progress)-nx*scatter;
      grains[i+2]=(-nx*kick+ny*scatter*1.9)/aspect;
      grains[i+3]=-ny*kick-nx*scatter*1.9-.011;
      grains[i+4]=lifetime;
      grains[i+5]=lifetime;
      grains[i+6]=.82+streak**5*2.41;
      grains[i+7]=rand();
      next=(next+1)%limit;
    }
  }

  function frame(dt,view,brushX,disable){
    let count=0;
    if(!disable){
      const index=Math.min(accents.length-1,Math.floor(view.chapter));
      const nextAccent=accents[Math.min(accents.length-1,index+1)];
      const colorMix=smooth(.28,.88,view.chapter-index);
      state.color=accents[index].map((channel,j)=>mix(channel,nextAccent[j],colorMix));
      for(let i=0;i<grains.length;i+=stride){
        const life=grains[i+4]-dt;
        if(life<=0){grains[i+4]=0;continue;}
        grains[i+4]=life;
        const attraction=brushX-grains[i];
        const near=1-smooth(.015,.16,Math.abs(attraction));
        const age=1-life/grains[i+5];
        const flutter=Math.sin(age*5.8+grains[i+7]*11.1)*.009*age;
        grains[i]+=dt*(grains[i+2]+attraction*near*.21+flutter);
        grains[i+1]+=dt*(grains[i+3]+flutter*.38);
        const j=count*5;
        data[j]=grains[i];data[j+1]=grains[i+1];
        data[j+2]=(1-smooth(.04,1,age))*(.5+.48*grains[i+7]);
        data[j+3]=grains[i+6]*(1-.34*age);
        data[j+4]=grains[i+7];
        count++;
      }
    }
    state.count=count;
    state.paper=view.paper;
    return state;
  }

  function clear(){last=null;grains.fill(0);}
  return {move,frame,resetOrigin:()=>{last=null;},clear};
}

const vertex=`precision highp float;
attribute vec2 position;
attribute vec3 grain;
uniform float density;
varying mediump vec2 mote;
void main(){
  gl_Position=vec4(position*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  gl_PointSize=grain.y*density*(1.26+.56*grain.z);
  mote=grain.xz;
}`;

const fragment=`precision mediump float;
uniform vec3 tint;
uniform vec3 accent;
uniform float paper;
varying mediump vec2 mote;
void main(){
  float r=length((gl_PointCoord-.5)*2.);
  if(r>1.)discard;
  float edge=1.-smoothstep(.18,1.,r);
  float core=exp(-r*r*4.8);
  vec3 color=mix(mix(tint,accent,mote.y*mote.y),vec3(.98,1.,.89),core*(.26+.21*mote.y)*(1.-paper));
  gl_FragColor=vec4(color,mote.x*(.44+.46*core)*edge*mix(1.,.54,paper));
}`;

export function webglPointerDust(gl){
  const shader=program(gl,vertex,fragment), buffer=gl.createBuffer();
  const position=gl.getAttribLocation(shader,'position'), grain=gl.getAttribLocation(shader,'grain');
  const density=gl.getUniformLocation(shader,'density'), tint=gl.getUniformLocation(shader,'tint');
  const accent=gl.getUniformLocation(shader,'accent');
  const paper=gl.getUniformLocation(shader,'paper');
  return ({view,dust},batch=dust)=>{
    if(!batch?.count)return;
    gl.useProgram(shader);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,batch.paper>.56?gl.ONE_MINUS_SRC_ALPHA:gl.ONE);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,batch.data.subarray(0,batch.count*5),gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,20,0);
    gl.enableVertexAttribArray(grain);gl.vertexAttribPointer(grain,3,gl.FLOAT,false,20,8);
    gl.uniform1f(density,gl.drawingBufferWidth/view.width);
    gl.uniform3fv(tint,batch.color);gl.uniform3fv(accent,batch.accent??batch.color);gl.uniform1f(paper,batch.paper);
    gl.drawArrays(gl.POINTS,0,batch.count);
    gl.disableVertexAttribArray(position);gl.disableVertexAttribArray(grain);
  };
}

export function canvasPointerDust(ctx,{dust,view},batch=dust){
  if(!batch?.count)return;
  const rgb=batch.color.map(x=>Math.round(clamp(x)*255));
  ctx.save();
  ctx.globalCompositeOperation=batch.paper>.56?'source-over':'lighter';
  ctx.fillStyle='rgb('+rgb.join(',')+')';
  for(let i=0;i<batch.count*5;i+=5){
    const size=batch.data[i+3], x=batch.data[i]*view.width, y=batch.data[i+1]*view.height;
    ctx.globalAlpha=batch.data[i+2]*(batch.paper>.56?.36:.78);
    if(size<1.17){ctx.fillRect(x-size*.5,y-size*.5,size,size);continue;}
    ctx.beginPath();
    ctx.arc(x,y,size*.52,0,Math.PI*2);
    ctx.fill();
  }
  ctx.restore();
}
