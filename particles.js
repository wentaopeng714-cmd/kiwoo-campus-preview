import { clamp, mix, random, smooth, workProjector } from './scene.js';
import { program, sceneLight } from './light.js?v=20261203-stroke';
import { gestureUniforms, impulseGLSL } from './gesture-light.js';
import { pigmentNoiseGLSL } from './pigment-noise.js';
import { canvasConstellation, webglConstellation } from './constellation.js?v=20261203-ink-flow';
import { canvasPointerDust, webglPointerDust } from './pointer-dust.js?v=20261203-sentence';
import { createInkLandscape } from './ink-landscape.js';
import { createWoodcutHand } from './woodcut-hand.js';
import { createGlazedVessel } from './glazed-vessel.js';
import { canvasPaintings, webglPaintings } from './paintings.js?v=20261203-chapters';

const meshes=[null,createInkLandscape,createWoodcutHand,createGlazedVessel];
const desktopCounts=[0,117000,112000,98000];
const compactCounts=[0,58000,54000,49000];
const pigmentWeights=[[],[1,.68,2.7,2.4],[1,1.65,.77,.42],[1,1.75,.78]];

const backdropVert=`attribute vec2 corner;
varying vec2 screen;
void main(){
  screen=corner*vec2(.5,-.5)+.5;
  gl_Position=vec4(corner,.98,1.);
}`;
const backdropFrag=`precision mediump float;
varying vec2 screen;
uniform vec3 base, fill, reflectionColor;
uniform vec2 origin, metric, pointer;
uniform float clock,paper,crossing,direction;
float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){
  vec2 i=floor(p),v=fract(p);v=v*v*(3.-2.*v);
  return mix(mix(hash(i),hash(i+vec2(1,0)),v.x),mix(hash(i+vec2(0,1)),hash(i+1.),v.x),v.y);
}
void main(){
  vec2 at=(screen-origin)*metric;
  float fog=noise(at*3.3+vec2(clock*.015,0.));
  float volume=exp(-dot(at,at)*2.58)*(.57+.43*fog);
  vec2 floorLight=(screen-vec2(.60,.92))*metric;
  float lower=exp(-dot(floorLight,floorLight)*4.6);
  vec2 foot=screen-vec2(.66,.43)-(pointer-.5)*.06;
  float sweep=(foot.x*direction*.51-foot.y)+.037*sin(foot.x*12.3+clock*.38);
  float band=exp(-abs(sweep)*17.)*.18+exp(-abs(sweep+.049)*48.)*.085;
  float upper=exp(-pow((screen.y+.08)*5.3,2.))*(.46+.4*noise(vec2(screen.x*2.7,.3)));
  vec3 color=base+fill*volume*.50+reflectionColor*(lower*.21+upper*.26)+
    mix(reflectionColor,fill,.52)*band*crossing*1.45;
  float textureGrain=(hash(gl_FragCoord.xy)-.5)*mix(.032,.019,paper);
  gl_FragColor=vec4(clamp(color+textureGrain,0.,1.),1.);
}`;

const meshVert=`precision highp float;
attribute vec3 position,normal;
attribute vec2 uv,materialPart;
uniform vec4 cameraBox, lens, pointer;
uniform vec4 motion,trail[8];
uniform vec2 dimensions,axisPosition;
uniform vec3 rotation;
uniform float clock,medium,grains,pixelRatio,indent,glazeTurn;
${gestureUniforms}
${impulseGLSL}
varying mediump vec3 surfacePos,surfaceNormal;
varying mediump vec2 surfaceUV,metadata;
varying mediump vec4 contact;
varying mediump vec2 mote;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 orient(vec3 p){
  p.xz=turn(rotation.x)*p.xz;p.yz=turn(rotation.y)*p.yz;p.xy=turn(rotation.z)*p.xy;return p;
}
vec2 project(vec3 p){
  return cameraBox.xy+p.xy*vec2(1.,-1.)*cameraBox.zw*.225*lens.x/max(3.4,lens.x-p.z);
}
float seed(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
vec4 traces(vec2 screen){
  vec2 metric=vec2(dimensions.x/max(1.,dimensions.y),1.);
  vec2 delta=(screen-pointer.xy)*metric;
  float heat=pointer.z*exp(-dot(delta,delta)*43.),wave=0.;
  vec2 shear=heat*motion.xy;
  for(int i=0;i<8;i++){
    vec4 h=trail[i];
    vec2 at=(screen-h.xy)*metric;
    float dist=length(at),age=1.-h.z,strength=h.w*age*age;
    float nearby=exp(-dist*dist*46.)*strength;
    float front=dist-.014-.46*h.z;
    heat+=nearby*.45;
    shear+=nearby*(motion.xy*.72-at/(.055+dist)*.18);
    wave+=sin(front*62.)*exp(-front*front*101.)*strength*.40;
  }
  vec4 action=materialImpulse(screen,dimensions);
  heat+=action.x*.67+action.y*.51;
  wave+=action.y*.70+action.z*.84;
  return vec4(clamp(heat,0.,1.30),clamp(wave,-1.,1.),clamp(shear/(.33+heat),-1.,1.));
}
void main(){
  vec3 p=position,n=normal;
  float part=materialPart.y;
  vec2 start=project(orient(p));
  vec4 touch=traces(start);
  float heat=touch.x,wave=touch.y,breath=sin(clock*(.64+.09*part)+p.x*.72-p.y*.82+part*4.7);
  float mark=materialPart.x;
  float printMemory=0.;
  if(medium<1.5){
    float water=mark>1.5&&mark<2.5?1.:0.;
    float current=sin(p.x*3.1+p.y*4.6-clock*.82);
    p.x+=water*(.25*wave+.055*heat*touch.z+.05*current);
    p.y+=water*(.050*current+.114*wave);
    p.z+=.027*breath+.10*wave+water*(.09*current+.16*wave+.082*heat);
    n.yz=turn(.07*current+.31*wave+.11*heat)*n.yz;
    n.xz=turn(.10*wave*water)*n.xz;
  }else if(medium<2.5){
    vec2 at=(start-origin.zw)*vec2(dimensions.x/dimensions.y,1.);
    printMemory=indent*exp(-dot(at,at)*105.);
    float pressure=materialImpulse(start,dimensions).x+heat*.32+printMemory*.74;
    p.z-=pressure*(.32+.078*sin(p.x*4.7+part*.8))-.050*wave;
    p.y-=pressure*.069;
    p.x+=touch.z*.070*heat;
    n.yz=turn(.15*pressure+.08*wave)*n.yz;
  }else{
    float flow=sin(18.849*uv.x+3.*uv.y+clock*.56+glazeTurn);
    p+=n*(.009*breath+.023*wave+.020*heat*flow);
    n.xz=turn(.027*breath+.13*heat*flow)*n.xz;
  }
  float grain=0.,arrival=0.;
  if(grains>.5){
    grain=seed(position.xy*29.35+uv*34.2);
    float shiver=sin(clock*(.64+.23*grain)+17.*grain+position.y*3.3);
    p+=n*((.013+.011*grain)*shiver+.031+.071*heat*grain);
    p.xy+=vec2(.035*shiver,.028*shiver)*heat*grain;
    float base=medium<1.5?(mark>1.5?1.19:1.05):(medium<2.5?1.06:1.12);
    float glint=pow(grain,4.)*(1.70+.51*shiver);
    gl_PointSize=clamp(pixelRatio*(base+glint)*(1.+heat*.48),.67,5.7);
  }else gl_PointSize=1.;
  p=orient(p);n=orient(n);
  vec2 screen=project(p);
  if(grains>.5){
    float pull=max(-lens.z,lens.z*.76);
    float fromAxis=smoothstep(.18+grain*.68,.62+grain*.63,pull)*step(grain,.38);
    float threadAngle=position.y*2.4+position.x*.64+clock*.44+grain*25.;
    vec2 root=axisPosition+vec2(sin(threadAngle)*(.023+.021*grain),position.y*.081+(grain-.20)*.17);
    screen=mix(screen,root,fromAxis);
    arrival=fromAxis;
  }
  gl_Position=vec4(screen*vec2(2.,-2.)+vec2(-1.,1.),clamp(lens.y-.108*p.z-grains*.0006,-.94,.94),1.);
  mote=vec2(grain,arrival);
  surfacePos=p;surfaceNormal=n;surfaceUV=uv;metadata=materialPart;contact=vec4(heat,wave,breath,medium>1.5&&medium<2.5?printMemory:touch.z);
}`;

const meshFrag=`precision highp float;
varying mediump vec3 surfacePos,surfaceNormal;
varying mediump vec2 surfaceUV,metadata;
varying mediump vec4 contact;
varying mediump vec2 mote;
uniform vec4 lens;
uniform float clock,medium,grains,opacity,glazeTurn;
${pigmentNoiseGLSL}

vec3 ink(vec3 n,vec2 uv,float kind,float part,vec4 fx){
  float vein=pigmentNoise(uv*vec2(21.,13.)+part*.41);
  float mineral=pigmentNoise(uv*vec2(93.,79.));
  float wash=.42*vein+.33*mineral+.25*(.5+.5*cos(uv.y*31.+uv.x*18.4+vein*5.));
  float shade=.29+.70*max(0.,dot(n,normalize(vec3(-.68,.46,.69))));
  vec3 rock=mix(vec3(.105,.30,.35),vec3(.59,.83,.79),wash)*shade;
  rock+=wash*vec3(.055,.137,.158);
  if(kind>.5&&kind<1.5)return rock*vec3(.73,.87,1.02)*.73+vec3(.022,.058,.078);
  if(kind>1.5&&kind<2.5){
    float washLight=.5+.5*sin(uv.y*22.+clock*1.17+uv.x*6.9+fx.y*2.33);
    return mix(vec3(.25,.75,.87),vec3(.79,1.,.85),.25+.47*washLight+.22*fx.x);
  }
  if(kind>2.5)rock=mix(rock,vec3(.63,.79,.71),.34);
  return rock+vec3(.14,.36,.27)*max(0.,fx.y)*.30;
}

vec3 woodcut(vec3 n,vec2 uv,float kind,float part,vec4 fx){
  float fiber=pigmentNoise(uv*vec2(34.,290.)+part*.12);
  float score=.5+.5*cos(uv.y*170.+uv.x*57.+fiber*3.1);
  float shade=.25+.72*max(0.,dot(n,normalize(vec3(-.56,.63,.70))));
  vec3 grain=mix(vec3(.35,.192,.115),vec3(.94,.725,.46),.26+.49*score)*shade;
  if(kind>.5&&kind<1.5)grain=mix(grain,vec3(1.,.86,.61),.54);
  if(kind>1.5&&kind<2.5)grain*=vec3(.75,.68,.61);
  if(kind>2.5)grain*=.62;
  grain=mix(grain,grain*vec3(.67,.45,.34),fx.w*.70);
  return grain+fx.w*score*vec3(.20,.068,.023)+vec3(.16,.098,.052)*max(0.,fx.y);
}

vec3 glaze(vec3 n,vec3 eye,vec2 uv,float kind,vec4 fx){
  float mineral=pigmentNoise(uv*vec2(39.9,24.3));
  float melt=uv.y*8.1+1.12*sin(uv.x*12.566+uv.y*2.7)+.37*sin(uv.x*25.13-uv.y*5.9)+mineral*.41;
  float band=.5+.5*sin(melt-clock*.27-glazeTurn*.78+fx.y*.68);
  float run=pow(.5+.5*sin(uv.x*37.699+uv.y*14.+glazeTurn*.95-clock*.43+fx.x*.95),5.);
  vec3 jade=mix(vec3(.10,.37,.45),vec3(.35,.93,.80),smoothstep(.10,.93,band));
  vec3 violet=mix(vec3(.31,.215,.46),vec3(.74,.55,.95),smoothstep(.15,.95,band));
  float grade=smoothstep(.12,.95,.5+.5*cos(melt*.72+uv.x*12.566-glazeTurn*.82));
  vec3 body=mix(jade,violet,grade);
  vec3 key=normalize(vec3(-.51,.67,.61)), bounce=normalize(vec3(.76,.28,.51));
  float main=max(0.,dot(n,key)), side=max(0.,dot(n,bounce)), face=max(0.,dot(n,eye));
  float spec=pow(max(0.,dot(n,normalize(key+eye))),23.);
  float rim=pow(1.-face,3.);
  vec3 color=body*(.35+.63*main+.27*side);
  color+=vec3(.67,.94,.99)*(.39*spec+.28*rim)+mix(vec3(.50,.78,.89),vec3(.88,.68,1.),grade)*run*(.12+.22*fx.x);
  if(kind>.5&&kind<1.5)color=mix(color,vec3(.82,.98,.89),.53);
  if(kind>1.5)color*=.62+.26*spec;
  return color;
}

void main(){
  if(grains<.5){gl_FragColor=vec4(0.);return;}
  vec3 n=normalize(surfaceNormal),eye=normalize(vec3(0.,0.,lens.x)-surfacePos);
  if(dot(n,eye)<0.)n=-n;
  vec2 uv=surfaceUV;
  vec3 rgb;
  if(medium<1.5)rgb=ink(n,uv,metadata.x,metadata.y,contact);
  else if(medium<2.5)rgb=woodcut(n,uv,metadata.x,metadata.y,contact);
  else rgb=glaze(n,eye,uv,metadata.x,contact);
  vec2 p=gl_PointCoord-.5;
  float diameter=length(p);
  float twinkle=.79+.21*sin(clock*(1.21+mote.x*.54)+mote.x*55.+surfacePos.y*2.8);
  float flash=smoothstep(.92,1.,mote.x)*(.53+.47*contact.z);
  vec3 lightColor;
  if(medium<1.5){
    lightColor=mix(vec3(.34,.76,.92),vec3(.74,1.,.85),.46+.34*contact.y);
    float isWater=metadata.x>1.5&&metadata.x<2.5?1.:0.;
    rgb=mix(rgb*1.19,lightColor,.12+.17*isWater+.15*max(0.,contact.y)+.12*flash);
  }else if(medium<2.5){
    diameter=length(vec2(p.x*.89,(p.y+p.x*.21)*1.20));
    lightColor=mix(vec3(.96,.62,.42),vec3(1.,.89,.63),.53+.32*contact.z);
    float dust=pigmentNoise(uv*vec2(16.4,12.1)+metadata.y*3.2);
    rgb=mix(rgb*1.12,lightColor,.15+.14*dust+.16*flash);
  }else{
    diameter=abs(p.x)*.63+abs(p.y-p.x*.28)*1.18;
    lightColor=mix(vec3(.55,1.,.91),vec3(.89,.74,1.),.45+.36*contact.z);
    rgb=mix(rgb*1.18,lightColor,.13+.25*flash+.15*contact.x);
  }
  if(diameter>.52)discard;
  float front=smoothstep(-.31,.68,dot(normalize(surfaceNormal),eye));
  float core=1.-smoothstep(.13,.52,diameter);
  float brightness=(.63+.27*front+.25*flash)*twinkle+.33*contact.x;
  vec3 sharedLight=mix(vec3(.49,.57,1.),vec3(.60,1.,.84),mote.x*2.8);
  rgb=mix(rgb+lightColor*.23*flash,sharedLight,mote.y*.73);
  gl_FragColor=vec4(rgb,opacity*core*brightness*mix(1.,.68,mote.y));
}`;

function bindings(gl,on,attributes,uniforms){
  const a=Object.fromEntries(attributes.map(name=>[name,gl.getAttribLocation(on,name)]));
  const u=Object.fromEntries(uniforms.map(name=>[name,gl.getUniformLocation(on,name)]));
  return {a,u};
}
function staticBuffer(gl,data){
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  return buffer;
}
function sampleSurface(mesh,count,index) {
  const rand=random(9901),data=new Float32Array(count*10),weights=[];
  let accumulated=0;
  for(let k=0;k<mesh.length;k+=30){
    const ax=mesh[k+10]-mesh[k],ay=mesh[k+11]-mesh[k+1],az=mesh[k+12]-mesh[k+2];
    const bx=mesh[k+20]-mesh[k],by=mesh[k+21]-mesh[k+1],bz=mesh[k+22]-mesh[k+2];
    const pigment=pigmentWeights[index][Math.round(mesh[k+8])]??1;
    accumulated+=Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)*(.44+.56*Math.abs(mesh[k+5]))*pigment;
    weights.push(accumulated);
  }
  for(let i=0;i<count;i++){
    const distance=rand()*accumulated;
    let lo=0,hi=weights.length-1;
    while(lo<hi){const mid=(lo+hi)>>>1;if(weights[mid]<distance)lo=mid+1;else hi=mid;}
    const k=lo*30,s=Math.sqrt(rand()),a=1-s,b=s*rand(),c=1-a-b;
    for(let j=0;j<8;j++)data[10*i+j]=mesh[k+j]*a+mesh[k+10+j]*b+mesh[k+20+j]*c;
    data[i*10+8]=mesh[k+8];data[i*10+9]=mesh[k+9];
  }
  return data;
}

export function webglStage(gl,studio,compact,geometry,paintings){
  const drawConstellation=webglConstellation(gl,geometry);
  const drawPainting=webglPaintings(gl,paintings,compact);
  const drawDust=webglPointerDust(gl);
  const post=sceneLight(gl),backdrop=program(gl,backdropVert,backdropFrag),surface=program(gl,meshVert,meshFrag);
  const back=bindings(gl,backdrop,['corner'],['base','fill','reflectionColor','origin','metric','pointer','clock','paper','crossing','direction']);
  const work=bindings(gl,surface,['position','normal','uv','materialPart'],
    ['cameraBox','lens','pointer','motion','trail[0]','dimensions','rotation','clock','medium','grains','pixelRatio','axisPosition','act','origin','kinetic','opacity','indent','glazeTurn']);
  const quad=staticBuffer(gl,new Float32Array([-1,-1,1,-1,-1,1,1,1]));
  const cache=new Map();
  const layout=[['position',3,0],['normal',3,12],['uv',2,24],['materialPart',2,32]];
  function mesh(index){
    if(!cache.has(index)){
      const data=meshes[index](compact), count=(compact?compactCounts:desktopCounts)[index];
      cache.set(index,{surface:staticBuffer(gl,data),length:data.length/10,
        grains:staticBuffer(gl,sampleSurface(data,count,index)),count});
    }
    return cache.get(index);
  }
  function drawBackdrop({view,input,time}){
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(false);
    gl.useProgram(backdrop);gl.bindBuffer(gl.ARRAY_BUFFER,quad);
    gl.enableVertexAttribArray(back.a.corner);gl.vertexAttribPointer(back.a.corner,2,gl.FLOAT,false,0,0);
    const u=back.u, tone=view.tone;
    gl.uniform3fv(u.base,tone.base);gl.uniform3fv(u.fill,tone.light);gl.uniform3fv(u.reflectionColor,tone.reflected);
    gl.uniform2f(u.origin,view.screenOrigin.x,view.screenOrigin.y);gl.uniform2f(u.metric,view.aspect,1.);
    gl.uniform2f(u.pointer,input.x,input.y);gl.uniform1f(u.clock,time);gl.uniform1f(u.paper,view.paper);
    gl.uniform1f(u.crossing,view.crossing);gl.uniform1f(u.direction,Math.floor(view.chapter)%2?-1:1);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disableVertexAttribArray(back.a.corner);
  }
  function bindParts(buffer){
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    for(const [name,size,offset] of layout){
      const attr=work.a[name];gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,size,gl.FLOAT,false,40,offset);
    }
  }
  function drawSurface(field,{view,input,time,sky}){
    const m=studio.state(field.index),part=mesh(field.index),u=work.u,{box,pose}=field;
    gl.useProgram(surface);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.uniform4f(u.cameraBox,box.x,box.y,box.w,box.h);gl.uniform4f(u.lens,field.eye,field.depth,field.progress,view.crossing);
    gl.uniform4f(u.pointer,input.x,input.y,input.power,input.grip);gl.uniform4fv(u.motion,m.motion);gl.uniform4fv(u['trail[0]'],m.trail);
    gl.uniform4fv(u.act,m.act);gl.uniform4fv(u.origin,m.origin);gl.uniform4fv(u.kinetic,m.kinetic);
    gl.uniform2f(u.dimensions,view.width,view.height);gl.uniform3f(u.rotation,pose.yaw+m.turn,pose.pitch,pose.roll);
    gl.uniform1f(u.clock,time);gl.uniform1f(u.medium,field.index);gl.uniform1f(u.opacity,field.alpha);
    gl.uniform1f(u.pixelRatio,gl.drawingBufferWidth/view.width);
    gl.uniform2f(u.axisPosition,sky.axisX,sky.axisY);
    gl.uniform1f(u.indent,m.indent);gl.uniform1f(u.glazeTurn,m.turn);
    // Use the skin only for occlusion. The image itself is entirely light points.
    gl.colorMask(false,false,false,false);
    gl.uniform1f(u.grains,0);bindParts(part.surface);gl.drawArrays(gl.TRIANGLES,0,part.length);
    gl.colorMask(true,true,true,true);
    gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
    gl.uniform1f(u.grains,1);bindParts(part.grains);gl.drawArrays(gl.POINTS,0,part.count);
    for(const attr of Object.values(work.a))gl.disableVertexAttribArray(attr);
  }
  return frame=>{
    const {view,time}=frame;
    post.begin();
    gl.depthMask(true);gl.clearColor(.060,.070,.081,1);gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.CULL_FACE);
    drawBackdrop(frame);
    drawConstellation(frame.sky);
    for(const field of view.fields){
      if(field.index>0&&!drawPainting(field,frame,studio.state(field.index)))drawSurface(field,frame);
    }
    if(frame.sentencePoints)drawDust(frame,frame.sentencePoints);
    drawDust(frame);
    post.end(view,time);
  };
}

const css=(rgb)=>'rgb('+rgb.map(channel=>Math.round(clamp(channel)*255)).join(',')+')';
const pointPalette=[
  [],
  ['#3e849d','#75d0d1','#b7ffe8'],
  ['#bc836c','#ecc49d','#ffefbf'],
  ['#348694','#9db4e8','#cbfff0'],
];

export function canvasStage(ctx,studio,geometry,paintings){
  const drawConstellation=canvasConstellation(ctx,geometry);
  const drawPainting=canvasPaintings(ctx,paintings);
  const cache=new Map();
  function make(index){
    if(!cache.has(index))cache.set(index,sampleSurface(meshes[index](true),index===3?12600:15200,index));
    return cache.get(index);
  }
  return frame=>{
    const {view,time,input}=frame;
    const {width:w,height:h,tone,screenOrigin}=view;
    const g=ctx.createRadialGradient(screenOrigin.x*w,screenOrigin.y*h,0,screenOrigin.x*w,screenOrigin.y*h,Math.max(w,h)*.79);
    g.addColorStop(0,css(tone.base.map((x,i)=>x+tone.light[i]*.46)));g.addColorStop(1,css(tone.base));
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    drawConstellation(frame.sky);
    ctx.globalCompositeOperation='lighter';
    for(const field of view.fields){
      if(field.index===0)continue;
      if(drawPainting(field,frame,studio.state(field.index)))continue;
      const data=make(field.index),state=studio.state(field.index),stamp=state.last??{x:.5,y:.5};
      const project=workProjector({...field,pose:{...field.pose,yaw:field.pose.yaw+state.turn}});
      const pull=Math.max(-field.progress,field.progress*.76);
      for(let k=0;k<data.length;k+=10){
        const x=data[k],y=data[k+1],z=data[k+2],grain=(k*.0618034)%1;
        const start=project(x,y,z),d=(start.x-input.x)**2*view.aspect**2+(start.y-input.y)**2;
        const heat=input.power*Math.exp(-d*37.);
        const memory=Math.exp(-21*((start.x-stamp.x)**2+(start.y-stamp.y)**2))*state.motion[2];
        const ripple=Math.sin(8.1*data[k+6]-time*.79+data[k+9]);
        const imageMark=data[k+8];
        const press=Math.exp(-88*((start.x-state.origin[2])**2+(start.y-state.origin[3])**2))*state.indent;
        const raise=field.index===2?-(heat+memory+press)*.20:heat*.18*ripple+.027*Math.sin(time*.73+x*.95+y);
        const at=project(x+heat*state.motion[0]*.065,y,z+raise);
        const gather=grain<.38?smooth(.18+grain*.68,.62+grain*.63,pull):0;
        const accent=field.index===1?(imageMark===2?.29:imageMark===1?-.23:0):imageMark===1?.12:0;
        const light=clamp(.27+.25*data[k+4]+.30*data[k+5]+.26*grain+.23*heat+accent-.38*press);
        const px=mix(at.x,frame.sky.axisX+.026*Math.sin(y*2.4+x*.64+time*.44+grain*25),gather)*w;
        const py=mix(at.y,frame.sky.axisY+y*.081+(grain-.20)*.17,gather)*h;
        const size=.55+grain**5*1.60;
        ctx.globalAlpha=field.alpha*(.16+.46*light)*(.83+.17*Math.sin(time*.89+grain*49+y))*mix(1,.67,gather);
        ctx.fillStyle=pointPalette[field.index][Math.min(2,Math.floor(light*3))];
        ctx.fillRect(px,py,size,field.index===3?size*.66:size);
      }
    }
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
    if(frame.sentencePoints)canvasPointerDust(ctx,frame,frame.sentencePoints);
    canvasPointerDust(ctx,frame);
  };
}
