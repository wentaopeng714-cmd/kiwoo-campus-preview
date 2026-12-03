import { clamp, mix, smooth, random } from './scene.js';
import { program } from './light.js?v=20261203-stroke';
import { brushCenter, brushResolution, createBrushStroke, flowResponse } from './brush-stroke.js?v=20261203-ink-flow';
import { echo, galleryNames, print, wash } from './gallery.js';

export const CAMPUSES = [
  {id:'caa',name:'中国美术学院',light:[1,.77,.67]},
  {id:'cafa',name:'中央美术学院',label:'中央美术学院，1950 年历史院徽',light:[.97,.82,.68],sourcePigment:true},
  {id:'hifa',name:'湖北美术学院',light:[.73,.88,1]},
  {id:'lumei',name:'鲁迅美术学院',light:[1,.68,.66]},
  {id:'scfai',name:'四川美术学院',light:[1,.72,.60]},
  {id:'xafa',name:'西安美术学院',light:[1,.66,.48]},
  {id:'tifa',name:'天津美术学院',light:[.65,.85,1]},
  {id:'gafa',name:'广州美术学院',light:[.87,.78,1]},
  {id:'adthu',name:'清华大学美术学院',light:[.65,1,.82]},
];

const TAU=Math.PI*2;

function tone(first, second, factor) {
  return first.map((value, i) => mix(value, second[i], factor));
}

function point(points, xyz, rgb, alpha, size, roll) {
  points.push(xyz[0], xyz[1], xyz[2], rgb[0], rgb[1], rgb[2], alpha, size, roll);
}

function silk(points, detail) {
  const r = random(719);
  const violet = [.44, .22, 1];
  const lilac = [.68, .47, 1];
  const blush = [1, .37, .67];
  const jade = [.66, 1, .58];
  const blue = [.37, .61, .98];
  const coolGlint = [.70, .79, 1];
  const warmGlint = [.97, .87, .70];
  const strands = 35;
  for (let fiber = 0; fiber < strands; fiber++) {
    const family = Math.floor(fiber / 7);
    const fiberOffset = (fiber % 7 - 3) * .035;
    const count = Math.round((family < 2 ? 840 : 600) * detail);
    for (let i = 0; i < count; i++) {
      const a = (i + r() * .8) / count * TAU;
      const breath = Math.sin(a * 2.0 + family * .65) * .2 + Math.cos(a * 3.0 - family * .3) * .09;
      const rad = 2.70 + family * .34 + breath + fiberOffset;
      const x = (Math.cos(a) * rad + Math.sin(a * 2.0) * .19) * 1.25;
      const height = Math.sin(a * (family % 2 ? 1 : 2) + family * .5) * (.49 + family * .13);
      const y = x * (.28 - family * .045) + height + fiberOffset - Math.cos(a + family) * .32;
      const z = Math.sin(a) * (rad * .56) + Math.sin(a * 2.0 + family) * .56;
      const t = .5 + Math.sin(a + family * .9) * .5;
      const rgb = family === 4 ? tone(lilac, jade, t * t * .83) : tone(tone(violet, lilac, t), blush, r() * t * .62);
      const size = .40 + r() ** 4 * 1.48;
      point(points, [x, y, z], rgb, .25 + r() * .62, size, r());
    }
  }
  const dust = Math.round(38600 * detail);
  for (let j = 0; j < dust; j++) {
    const a = r() * TAU;
    const radial = 2.08 + r() ** 1.14 * 4.1;
    const arc = .55 + .45 * Math.sin(a * 2 - .4);
    // Vary both the cross-section and depth of the dust between the original strands.
    const turbulence = (r() + r() + r() - 1.5) * (1.28 + radial * .24);
    const x = Math.cos(a) * radial * (1.05 + arc * .11) + (r() - .5) * .47;
    const y = Math.sin(a) * radial * (.27 + arc * .12) + turbulence + x * .235;
    const z = Math.sin(a) * radial * .58 + turbulence * .36 + (r() - r()) * 2.35;
    const hue = r();
    const shade = tone(violet, hue > .94 ? jade : hue < .51 ? blue : blush, .22 + r() * .58);
    const glint = smooth(-.7, 2.6, z) * r() ** 6;
    const rgb = tone(shade, hue < .80 ? coolGlint : warmGlint, glint * .73);
    point(points, [x, y, z], rgb, .15 + r() ** 1.18 * .55 + glint * .15, .44 + r() ** 3.4 * 1.89 + glint * .66, r());
  }
}

function brightThreads(points, detail) {
  const make = random(8734);
  const violet = [.43,.32,1];
  const pearl = [.79,.73,1];
  const mint = [.64,1,.70];
  for (let i = 0; i < 15; i++) {
    const ribbon = Math.floor(i / 5);
    const offset = (i % 5 - 2) * .046;
    const count = Math.round(410 * detail);
    for (let j = 0; j < count; j++) {
      const angle = (j + make() * .9) / count * TAU;
      const sweep = Math.sin(angle * 2.0 + .92 * ribbon);
      const radius = 3.22 + .59 * ribbon + .38 * sweep + offset;
      const x = Math.cos(angle) * radius * (1.24 + ribbon * .08);
      const y = Math.sin(angle) * (1.36 + ribbon * .24) + x * (.31 - ribbon * .14) + Math.cos(angle * 2 + ribbon) * .34 + offset;
      const z = Math.sin(angle + ribbon * .35) * radius * (.66 + ribbon * .045) - .15;
      const flare = Math.pow(.5 + Math.sin(angle + ribbon * .87) * .5, 4);
      const hue = tone(violet, ribbon === 2 ? mint : pearl, flare * .82);
      const size = .57 + flare * .83 + make() ** 3 * .77;
      point(points, [x,y,z], hue, .21 + flare * .62, size, make());
    }
  }
}

function deepSpace(points, detail) {
  const r = random(3349);
  const purple = [.53, .27, .94];
  const fuchsia = [.94, .39, .71];
  const blue = [.32, .66, .95];
  const base = Math.round(11800 * detail);
  for (let i = 0; i < base; i++) {
    const depth = r();
    const x = (r() - .5) * (12 + depth * 36);
    const y = 4 - r() * 25;
    const z = 5.7 - depth * 37;
    const rgb = tone(tone(purple, blue, r()), fuchsia, r() ** 2 * .7);
    point(points, [x, y, z], rgb, .14 + r() ** 2 * .74, .73 + r() ** 3 * 2.11, r());
  }
}

function roomDust(points, detail, coverage) {
  const rand = random(2729);
  const indigo = [.34, .39, .78];
  const lavender = [.58, .38, .88];
  const ice = [.69, .81, 1];
  const amber = [.96, .73, .56];
  const count = Math.round(44500 * detail * coverage);
  for (let i = 0; i < count; i++) {
    // A low-discrepancy sequence keeps the gaps between the original orbits populated.
    const x = 2.08 * ((.5 + (i + 1) * .7548776662 + rand() * .013) % 1 - .5);
    const y = 2.08 * ((.5 + (i + 1) * .5698402910 + rand() * .016) % 1 - .5);
    const depth = rand();
    const z = mix(-12.6, 4.2, depth);
    const eddy = .5 + .5 * Math.sin(4.8 * x - 5.3 * y + .76 * Math.sin(5.5 * x + 4 * y));
    const grain = rand();
    const fleck = grain ** 4.1;
    const hue = .5 + .5 * Math.cos(x * 4.72 + y * 3.55 + depth * 2.4);
    const color = tone(tone(indigo, lavender, hue), depth > .91 ? amber : ice, .17 + .60 * fleck);
    const light = (.23 + rand() ** 1.23 * .44) * (.69 + eddy * .31) + .13 * fleck * depth;
    const size = .63 + rand() ** 2.8 * 1.22 + .56 * fleck;
    point(points, [x, y, z], color, light, size, grain);
  }
}

function fallingThreads(points, detail) {
  const r = random(23);
  const threads = 17;
  const count = Math.round(615 * detail);
  for (let j = 0; j < threads; j++) {
    const phase = j * .38;
    for (let i = 0; i < count; i++) {
      const t = (i + r()) / count;
      const a = t * TAU * 1.86 + phase;
      const radius = 4.65 + t * 2.25 + Math.sin(t * 17 + phase) * .42 + j * .073;
      const x = Math.cos(a) * radius + Math.sin(t * TAU) * .5;
      const y = 3.2 - t * 20.9 + (r() - .5) * .16 + Math.cos(a + 1.2) * .61;
      const z = Math.sin(a) * radius * .53 - 4.5;
      const rgb = tone([.29, .24, .93], [.81, .33, .97], .5 + .5 * Math.sin(a + .6));
      point(points, [x, y, z], rgb, .068 + r() ** .8 * .47, .45 + r() ** 3 * 1.13, r());
    }
  }
}

function haze(points) {
  const r = random(278);
  const vapor = [
    [[4.6, .8, -4.8], [ .38, .17, .92], 285, .125],
    [[-4.7, -2.45, -8.6], [.72, .22, .65], 340, .098],
    [[1.9, -2.32, -12], [.25, .25, .86], 380, .112],
    [[-3.1, -6.9, -8.9], [.35, .20, .92], 370, .132],
    [[4.4, -10.0, -13.0], [.68, .27, .78], 290, .100],
  ];
  for (const [center, rgb, size, alpha] of vapor) {
    point(points, center, rgb, alpha, size, r());
    for (let i = 0; i < 18; i++) {
      const x = center[0] + (r() - .5) * 7.8;
      const y = center[1] + (r() - .5) * 4.3;
      const z = center[2] + (r() - .5) * 5.1;
      point(points, [x, y, z], rgb, alpha * (.27 + r() * .48), size * (.27 + r() * .58), r());
    }
  }
}

function loadImage(url) {
  const picture = new Image();
  picture.decoding = 'async';
  picture.src = url;
  return picture.decode().then(() => picture);
}

function markMask(image, detail) {
  const scale = Math.round(211 * Math.sqrt(detail));
  const factor = scale / Math.max(image.naturalWidth, image.naturalHeight);
  const w = Math.max(1, Math.round(image.naturalWidth * factor));
  const h = Math.max(1, Math.round(image.naturalHeight * factor));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const valid = a => a > 54;
  let left = w, top = h, right = 0, bottom = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (!valid(data[i + 3])) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  const spanW = right - left + 1;
  const spanH = bottom - top + 1;
  const span = Math.max(spanW, spanH, 1);
  return { data, w, valid, left, top, right, bottom, spanW, spanH, span };
}

function mark(points, image, detail, campusLight = null, sourcePigment = false) {
  const mask = markMask(image, detail);
  const rand = random(536);
  const { span, w, left, right, top, bottom, data, valid } = mask;
  const centerX = (left + right + 1) / 2;
  const centerY = (top + bottom + 1) / 2;
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const i = (y * w + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
      if (!valid(a) || rand() < (campusLight ? .15 : .21)) continue;
      const px = (x + rand() * .89 - centerX) / span;
      const py = (centerY - (y + rand() * .89)) / span;
      const radius = Math.hypot(px, py);
      const puff = Math.max(0, 1 - radius * 2.0);
      const toneShift = .70 + rand() * .34;
      const color = sourcePigment
        ? [r,g,b].map((value,k)=>mix(Math.pow(clamp(value/255*1.16),.69),campusLight[k],.17)*toneShift)
        : campusLight
        ? campusLight.map(value => value * toneShift * (.83 + .17 * Math.max(r,g,b)/255))
        : [r / 255 * 1.13, g / 255 * 1.17, b / 255 * 1.08].map(value => Math.pow(clamp(value), .67) * toneShift);
      const depth = puff * .092 + (rand() - .55) * .072;
      const size = campusLight ? .39 + rand() ** 2.65 * .88 : .70 + rand() ** 2.65 * 1.29;
      const alpha = a / 255 * (.73 + rand() * .27) * (campusLight ? .90 : 1);
      point(points, [px, py, depth], color, alpha, size, rand());
      if (rand() > .87) {
        const reflection = campusLight ? [.78,.88,1] : [.52,.82,.27];
        point(points, [px * 1.012, py * 1.012, depth - .10 - rand() * .06], tone(color, reflection, .35), alpha * .27, size * .85, rand());
      }
    }
  }
  return { x:mask.spanW / span, y:mask.spanH / span };
}

function vectorStar(points, detail) {
  const rand = random(194);
  const vertices = Array.from({ length: 10 }, (_, i) => {
    const a = i * Math.PI / 5 + Math.PI / 2;
    const r = i % 2 === 0 ? .51 : .25;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const n = Math.round(14200 * detail);
  for (let i = 0; i < n; i++) {
    const x = rand() - .5, y = rand() - .5;
    let inside = false;
    for (let j = 0, k = 9; j < 10; k = j++) {
      const [xj, yj] = vertices[j], [xk, yk] = vertices[k];
      if ((yj > y) !== (yk > y) && x < xj + (y - yj) * (xk - xj) / (yk - yj)) inside = !inside;
    }
    if (!inside || ((x + .13) ** 2 * 1.3 + (y - .04) ** 2 < .008) || ((x - .10) ** 2 * 1.3 + (y - .10) ** 2 < .008)) continue;
    point(points, [x, y, rand() * .14 - .06], tone([.68,.97,.20],[.98,1,.63],rand()), .86, .98 + rand() * .72, rand());
  }
}


export async function createConstellation(detail,coverage=1,compact=false) {
  const points=[], groups=[], crests=new Map();
  function add(id,motion,generate){
    const start=points.length/9;
    generate(points);
    groups.push({id,motion,start,count:points.length/9-start});
  }
  add('haze',3,haze);
  add('space',2,data=>deepSpace(data,detail));
  add('room',5,data=>roomDust(data,detail,coverage));
  add('threads',2,data=>fallingThreads(data,detail));
  add('silk',1,data=>silk(data,detail));
  add('filaments',1,data=>brightThreads(data,detail));
  add('wash',7,data=>wash(data,compact));
  add('print',8,data=>print(data,compact));
  add('echo',9,data=>echo(data,compact));
  const [star,...images]=await Promise.all([
    loadImage('./assets/kiwoo-star.png').catch(()=>null),
    ...CAMPUSES.map(campus=>loadImage('./assets/schools/'+campus.id+'.png?v=20261203-stroke')),
  ]);
  add('kiwoo',0,data=>star?mark(data,star,detail*1.11):vectorStar(data,detail*1.23));
  for(const [i,campus] of CAMPUSES.entries()){
    add(campus.id,4,data=>crests.set(campus.id,mark(data,images[i],detail*.49,campus.light,campus.sourcePigment)));
  }
  const axis=createBrushStroke(compact);
  for(let i=0;i<axis.length;i+=9){
    axis[i+6]=Math.min(.96,axis[i+6]*1.30);
    axis[i+7]*=1.15;
  }
  const data=new Float32Array(points.length+axis.length);
  data.set(points);
  data.set(axis,points.length);
  groups.push({id:'axis',motion:6,start:points.length/9,count:axis.length/9});
  const brush={data:data.subarray(points.length),compact,...brushResolution(compact)};
  return {data,groups,crests,brush};
}

const lightTrail=new Float32Array(24);

export function constellationFrame(frame,studio){
  const {view,input,time,now}=frame;
  const alpha=view.fields.find(field=>field.index===0)?.alpha??0;
  const lift=frame.reduce?0:smooth(.07,.96,view.chapter);
  const portrait=view.portrait;
  const travel=-view.chapter*5.2;
  const camera=[(input.x-.5)*.26,travel+(.5-input.y)*.15,11.35+.95*lift];
  const focal=portrait?1.63:1.95;
  const lens=[focal/view.aspect,focal];
  const x=(portrait?.02:1.22)-lift*(portrait?1.15:3.4);
  const y=travel+(portrait?1.99:.78)+lift*2.77;
  const rise=Math.sin(time*.51)*.105;
  const size=(portrait?3.13:5.46)*(1-.41*lift);
  const pose=(px,py,z,scale,yaw,pitch,roll,opacity,force=0)=>({x:px,y:py,z,scale,yaw,pitch,roll,alpha:opacity*alpha,force});
  const shapes={
    haze:pose(0,travel*.65,0,1,0,0,0,1),
    space:pose(0,travel*.42,0,1,0,0,0,.96),
    room:pose(0,0,0,1,0,0,0,.85),
    threads:pose(0,travel*.51,0,1,time*.024,0,0,1),
    silk:pose(x,y-.12,-.33-lift,portrait?.74:1.07,Math.sin(time*.19+lift)*.38,-.34+lift*.24,.13-lift*.3,.84,input.power*.2),
    filaments:pose(x,y-.12,-.33-lift,portrait?.73:1.09,Math.sin(time*.21+lift)*.36,-.34+lift*.26,.13-lift*.3,.84,input.power*.2),
    kiwoo:pose(x,y+rise,.23-1.15*lift,size,Math.sin(time*.42)*.24+lift*.54,Math.sin(time*.47)*.13,
      Math.sin(time*.38)*.052-lift*.12,portrait?.90:.99,input.grip*.56),
  };
  const axisCenter=portrait?.49-.159*smooth(2.2,2.92,view.chapter):.55;
  const axisDepth=-1.6;
  const stage=view.chapter;
  const trace=[
    smooth(.15,.80,stage)*(1-smooth(1.15,1.89,stage)),
    smooth(1.15,1.89,stage)*(1-smooth(2.15,2.89,stage)),
    smooth(2.15,2.89,stage),
  ];
  const axisAlpha=mix(.34,.91,smooth(.12,.92,view.chapter))*(1-smooth(3.42,3.91,view.chapter));
  const originX=camera[0]+(axisCenter*2-1)*(camera[2]-axisDepth)/lens[0];
  shapes.axis={
    x:originX,y:0,z:axisDepth,scale:1,
    yaw:Math.sin(time*.27)*.045,pitch:0,roll:0,alpha:axisAlpha,force:0,
  };
  const followY=travel-.65;
  const [strokeX,strokeZ]=brushCenter(followY,portrait);
  const strokeDepth=camera[2]-axisDepth-strokeZ;
  const axisX=.5+(originX+strokeX-camera[0])*lens[0]/(2*strokeDepth);
  const axisY=.5-(followY-camera[1])*lens[1]/(2*strokeDepth);
  for(const field of view.fields){
    if(!field.index)continue;
    const p=field.progress;
    shapes[galleryNames[field.index]]={
      x:(portrait?.02:.25)+(input.x-.5)*.24,
      y:travel+(portrait?.99:.69)+p*1.58,z:-4.65-Math.abs(p)*1.4,
      scale:1-.15*Math.abs(p),yaw:p*.17+Math.sin(time*.18+field.index)*.062,
      pitch:-p*.13,roll:-p*.12,alpha:field.alpha*.84,force:0,
    };
  }
  const emblems=[];
  if(alpha>.012){
    for(const [i,campus] of CAMPUSES.entries()){
      const phase=i*2*Math.PI/CAMPUSES.length+.34+Math.sin(time*.155)*.12+lift*.43;
      const front=.5+.5*Math.sin(phase+.65);
      const orbit=1+.065*Math.cos(i*2.81);
      const emphasis=frame.crest?.id===campus.id?frame.crest.strength:0;
      const rx=(portrait?Math.min(2.64,5.12*view.aspect):5.47)*orbit*(1-.23*lift);
      const ry=(portrait?2.79:3.83)*orbit*(1-.27*lift);
      const crestX=x+Math.cos(phase)*rx;
      const crestY=y+Math.sin(phase)*ry-(portrait?0:.16);
      const clearCopy=portrait?0:(1-smooth(-1.68,-.31,crestX))*smooth(1.13,2.2,travel-crestY);
      const crest=pose(crestX+clearCopy*2.18,crestY-clearCopy*.34,
        mix(-2.18,-.43,front)+emphasis*.71,(portrait?.79:1.23)*(.90+front*.21+emphasis*.22),
        Math.cos(phase)*.18*(1-emphasis),Math.sin(phase)*.10,.11*Math.cos(phase+.6),
        mix(.74,.94,front)+.24*emphasis,emphasis*.29);
      shapes[campus.id]=crest;
      const depth=camera[2]-crest.z;
      emblems.push({id:campus.id,x:.5+(crest.x-camera[0])*lens[0]/(2*depth),
        y:.5-(crest.y-camera[1])*lens[1]/(2*depth),size:view.height*lens[1]*crest.scale/(2*depth)});
    }
  }
  const m=studio.state(view.foreground?.index??0);
  const pulse={x:m.origin[m.pressed?0:2],y:m.origin[m.pressed?1:3],
    age:clamp((now-(m.pressed?m.downAt:m.tapAt))/1400)};
  for(let i=0;i<lightTrail.length;i+=4){
    lightTrail[i]=m.trail[i];lightTrail[i+1]=m.trail[i+1];
    lightTrail[i+2]=m.trail[i+3];lightTrail[i+3]=clamp(m.trail[i+2]*2.45);
  }
  const response=[m.act[0],m.act[1],m.act[3]];
  return {view:{camera,lens,width:view.width,height:view.height,shapes},
    time,progress:lift,input,pulse,lightTrail,emblems,axisX,axisY,trace,response};
}
const lightSamples = 6;

const VERTEX = [
  'precision highp float;',
  'attribute vec3 aPoint;',
  'attribute vec4 aColor;',
  'attribute vec2 aNoise;',
  'uniform vec3 uCamera;',
  'uniform vec2 uLens;',
  'uniform vec2 uSize;',
  'uniform float uDensity;',
  'uniform float uTime;',
  'uniform float uFlow;',
  'uniform float uKind;',
  'uniform vec3 uOrigin;',
  'uniform vec3 uRotation;',
  'uniform vec3 uTransform;',
  'uniform vec4 uInput;',
  'uniform vec3 uPulse;',
  'uniform vec3 uTrace;',
  'uniform vec3 uResponse;',
  'uniform vec4 uInkFlow;',
  'uniform vec4 uInkContact;',
  'uniform vec2 uInkBend;',
  'uniform vec4 uLightTrail[' + lightSamples + '];',
  'varying vec4 vColor;',
  'varying float vKind;',
  'varying float vLight;',
  'varying vec3 vOptics;',
  'mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}',
  'void main(){',
  '  float seed=aNoise.y;',
  '  float kind=uKind;',
  '  float isLogo=(kind<.5 || (kind>3.5 && kind<4.5))?1.0:0.0;',
  '  bool roomDust=kind>4.5 && kind<5.5;',
  '  bool axis=kind>5.5 && kind<6.5;',
  '  bool wash=kind>6.5 && kind<7.5;',
  '  bool printInk=kind>7.5 && kind<8.5;',
  '  bool echo=kind>8.5;',
  '  float age=uTime*(0.64+seed*0.40);',
  '  vec3 local=aPoint;',
  '  if(kind>0.5 && kind<2.5){',
  '    local.xy+=vec2(sin(age+seed*16.0),cos(age*0.78+seed*12.0))*0.032;',
  '    local.z+=sin(age*0.62+seed*14.0)*0.10;',
  '  }',
  '  if(isLogo>0.5){',
  '    float fracture=uTransform.z*0.065;',
  '    local.xy+=vec2(sin(seed*85.0+age),cos(seed*92.0-age))*fracture*(0.32+seed*0.74);',
  '    local.z+=(seed-0.5)*fracture*1.71+sin(age*0.71+seed*39.0)*0.010;',
  '  }',
  '  if(axis){',
  '    float breath=sin(uTime*.62+local.y*1.18+seed*6.28);',
  '    local.xz=spin(.025*breath)*local.xz*(1.0+.029*breath);',
  '    local.y+=.028*sin(uTime*.56+local.y+seed*11.3);',
  '    float wet=sin(local.y*.96+uTime*.51)*(.066+.095*cos(local.y*.43+seed));',
  '    float dry=(seed-.5)*.078;',
  '    float glaze=sin(local.y*.87+seed*7.0)*.16*seed;',
  '    local.x+=dot(uTrace,vec3(wet,dry,glaze));',
  '  }',
  '  if(wash)local.y+=.13*sin(local.x*.84+uTime*.44+seed*6.0)*cos(uTime*.31+local.z);',
  '  if(printInk)local.z+=.07*cos(local.x*.92+local.y*.27+seed*4.0+uTime*.30);',
  '  if(echo)local.xy+=vec2(.68,.36)*sin(uTime*.51+seed*6.28+local.y*.36)*(.08+.26*seed);',
  '  local*=uTransform.x;',
  '  local.xz=spin(uRotation.x)*local.xz;',
  '  local.yz=spin(uRotation.y)*local.yz;',
  '  local.xy=spin(uRotation.z)*local.xy;',
  '  vec3 v=uOrigin+local-uCamera;',
  '  if(roomDust){',
  '    float roomDepth=11.35-aPoint.z-uFlow*1.3;',
  '    float front=clamp((aPoint.z+12.6)/16.8,0.0,1.0);',
  '    vec2 sway=vec2(sin(age*.31+seed*53.0+local.y*2.0),cos(age*.27+seed*48.0-local.x*1.9));',
  '    vec2 field=aPoint.xy*(1.0+.085*uFlow)+sway*(.009+.010*front)-uInput.xy*(.006+.017*front);',
  '    v=vec3(field*roomDepth/uLens,-roomDepth);',
  '  }',
  '  float d=max(0.16,-v.z);',
  '  vec2 ndc=v.xy*uLens/d;',
  '  vec2 aspect=vec2(uSize.x/uSize.y,1.0);',
  '  vec2 delta=(ndc-uInput.xy)*aspect;',
  '  float near=length(delta);',
  '  vec2 away=delta/max(near,0.018);',
  '  vec2 curl=vec2(-away.y,away.x);',
  '  float vicinity=exp(-near*near*10.8);',
  '  vec2 shockDelta=(ndc-uPulse.xy)*aspect;',
  '  float shockDistance=length(shockDelta);',
  '  float crest=exp(-pow((shockDistance-uPulse.z*0.77)*6.7,2.0))*(1.0-uPulse.z);',
  '  float drag=uInput.z*vicinity;',
  '  if(kind<2.5 || kind>3.5){',
  '    vec2 displacement=(away*(0.15+seed*0.22)+curl*0.078)*drag;',
  '    displacement-=delta*uInput.w*vicinity*0.62;',
  '    displacement+=shockDelta/max(shockDistance,0.018)*crest*(0.095+seed*0.11);',
  '    if(isLogo>0.5) displacement+=curl*drag*uTransform.z*(0.11+seed*0.07);',
  '    float markMotion=mix(.38*smoothstep(.01,.21,near),.85,uInput.w);',
  '    if(roomDust)displacement=curl*drag*(.014+.040*seed)-delta*uInput.w*vicinity*.13;',
  '    if(axis) displacement=(curl*.051+away*.034)*drag+shockDelta*crest*.08;',
  '    if(wash){',
  '      float ring=sin(shockDistance*39.0-uPulse.z*27.0)*crest;',
  '      displacement=(away*.030+curl*.082)*drag+away*ring*.035;',
  '    }',
  '    if(printInk){',
  '      float pressure=max(uResponse.x,1.0-uResponse.y);',
  '      displacement=vec2(.88,-.39)*(.077*vicinity*pressure*(seed-.27))-.026*delta*drag;',
  '    }',
  '    if(echo){',
  '      float jump=(1.0-uResponse.y)*uResponse.z;',
  '      displacement=(curl*drag*.082+vec2(.91,.38)*jump*crest*.14)*(.42+seed);',
  '    }',
  '    ndc+=displacement/aspect*mix(1.0,markMotion,isLogo);',
  '  }',
  '  float inkGlow=0.0,inkContact=0.0;',
  '  if(axis && uInkFlow.x>.001){',
  '    vec2 localInk=(ndc*vec2(.5,-.5)+.5-uInkContact.xy)*aspect;',
  '    float distInk=length(localInk);',
  '    inkContact=(1.0-smoothstep(.014,.194,distInk))*uInkContact.z*uInkFlow.x;',
  '    float band=(aPoint.y-uInkFlow.y)/2.35;',
  '    inkGlow=uInkFlow.x*(.095+.905*exp(-band*band));',
  '    float wave=sin(49.0*localInk.y-uTime*5.7+seed*.68)*inkContact;',
  '    float fringe=sin(seed*51.0+uTime*1.9)*inkContact;',
  '    vec2 bend=vec2(inkContact*(.086*uInkBend.x+.25*localInk.x-.67*localInk.y)+wave*.025+fringe*.013,',
  '                   inkContact*(.048*uInkBend.y+.20*localInk.y+.46*localInk.x)+wave*.008);',
  '    ndc+=bend/aspect*vec2(2.0,-2.0)*uInkFlow.w;',
  '  }',
  '  float afterlight=0.0;',
  '  if(kind<2.5 || kind>3.5){',
  '    for(int i=0;i<' + lightSamples + ';i++){',
  '      vec4 stamp=uLightTrail[i];',
  '      if(stamp.z<=0.0) continue;',
  '      vec2 spot=stamp.xy*vec2(2.0,-2.0)+vec2(-1.0,1.0);',
  '      vec2 offset=(ndc-spot)*aspect;',
  '      float radius=0.085+0.062*stamp.w;',
  '      float fade=1.0-stamp.w;',
  '      afterlight=max(afterlight,stamp.z*fade*fade*exp(-dot(offset,offset)/(radius*radius)));',
  '    }',
  '  }',
  '  vec2 spot=(ndc-uInput.xy)*aspect;',
  '  float contact=uInput.z*exp(-dot(spot,spot)*37.0);',
  '  float sweep=clamp(max(afterlight,contact*.74),0.0,1.0);',
  '  float spark=smoothstep(.78,.995,seed)*(.61+.39*cos(age*.93+local.y*4.2+seed*22.0));',
  '  float twinkle=0.83+0.17*cos(age*2.16+seed*52.0+local.x*1.6+uFlow*3.5);',
  '  float farSide=mix(0.64,1.0,1.0-smoothstep(8.0,37.0,d));',
  '  float viewFade=smoothstep(0.23,2.0,-v.z);',
  '  float rawSize=aNoise.x*(10.2/d)*uDensity*(0.92+0.20*twinkle)*(isLogo>0.5?2.48:1.66);',
  '  if(kind>2.5 && kind<3.5) rawSize=aNoise.x*(12.0/d)*uDensity;',
  '  if(roomDust)rawSize=max(.88*uDensity,rawSize*1.16);',
  '  if(axis)rawSize=max(.96*uDensity,rawSize*1.18)*(1.0+.36*inkGlow)*(1.0-.17*inkContact);',
  '  if(kind>6.5)rawSize=max(1.22*uDensity,rawSize*1.69);',
  '  bool fog=kind>2.5 && kind<3.5;',
  '  float brilliance=fog?0.0:clamp(.60*spark+.93*sweep+.25*inkGlow+.54*inkContact,0.0,1.0);',
  '  float radiusGain=fog?1.0:1.045+.16*isLogo+.43*brilliance;',
  '  float beat=fract(seed*1379.3);',
  '  float breathingFlare=pow(.5+.5*sin(age*(.57+beat*.48)+beat*57.0),5.0);',
  '  float flash=fog?0.0:step(.9979,seed)*clamp(.73*breathingFlare+.73*sweep,0.0,1.0);',
  '  float blur=kind>1.5 && kind<2.5?step(.9875,seed)*(1.0-smoothstep(11.0,25.0,d))*(.66+.34*breathingFlare):0.0;',
  '  float slip=((kind>.5 && kind<2.5) || roomDust)?step(.97,seed)*sweep*sweep:0.0;',
  '  float ornament=max(flash,max(blur*.78,slip));',
  '  float sprite=rawSize*radiusGain*(1.0+0.42*drag+0.23*crest);',
  '  gl_PointSize=clamp(sprite+uDensity*4.6*ornament,0.65,256.0*uDensity);',
  '  vec3 shaded=aColor.rgb;',
  '  float gleam=clamp(drag*.53+crest*.50+uTransform.z*isLogo*.22,0.0,.76);',
  '  if(!fog){',
  '    vec3 reflection=kind<.5?vec3(.95,1.0,.63):mix(vec3(.62,.85,1.0),vec3(1.0,.92,.78),seed);',
  '    float lift=(.12+.24*isLogo)*spark+sweep*(.36+.15*isLogo);',
  '    shaded=mix(shaded*(1.035+.17*isLogo),reflection,clamp(gleam+lift,0.0,.90));',
  '  }',
  '  if(axis){',
  '    vec3 washTint=vec3(.30,.90,.95), inkTint=vec3(1.0,.66,.44), echoTint=vec3(.77,.63,1.0);',
  '    shaded=mix(shaded,washTint,uTrace.x*.42);',
  '    shaded=mix(shaded,inkTint,uTrace.y*.54);',
  '    shaded=mix(shaded,echoTint,uTrace.z*.46);',
  '    vec3 joined=mix(vec3(.79,1.0,.34),vec3(.28,.88,1.0),uInkFlow.z);',
  '    vec3 responseTint=mix(vec3(1.0,.43,.10),vec3(.40,.34,1.0),uInkContact.w);',
  '    shaded=mix(shaded,joined,clamp(.80*inkGlow,0.0,1.0));',
  '    shaded=mix(shaded,responseTint,clamp(inkContact*.94,0.0,1.0));',
  '  }',
  '  if(wash)shaded=mix(shaded,vec3(.61,1.,.88),clamp(.43*sweep+.31*crest,0.,.65));',
  '  if(printInk)shaded=mix(shaded,vec3(1.,.91,.64),clamp(.48*sweep+vicinity*uResponse.x*.42,0.,.72));',
  '  if(echo)shaded=mix(shaded,mix(vec3(1.,.63,.91),vec3(.47,1.,.96),.5+.5*uResponse.z),clamp(.47*sweep+.30*crest,0.,.70));',
  '  float light=aColor.a*uTransform.y*twinkle*viewFade*farSide*(1.0+.13*isLogo+.18*brilliance+.49*sweep);',
  '  light+=isLogo*gleam*0.14*viewFade;',
  '  if(axis)light*=(1.0+1.65*inkGlow)*(1.0-.49*inkContact)+.12*inkContact;',
  '  if(axis)light*=1.-uTrace.z*smoothstep(.16,.45,-ndc.y)*(1.-smoothstep(-.02,.41,ndc.x))*.42;',
  '  if(kind>6.5){',
  '    float underCopy=smoothstep(.19,.63,-ndc.y);',
  '    float copySide=printInk?smoothstep(.00,.47,ndc.x):1.-smoothstep(-.50,-.02,ndc.x);',
  '    light*=mix(2.03,.92,underCopy*copySide)*(1.0+.58*sweep+.31*crest);',
  '  }',
  '  if(roomDust){',
  '    float underTitle=smoothstep(.24,.84,-ndc.y)*(1.0-smoothstep(-.56,.35,ndc.x));',
  '    light*=mix(1.16,.49,underTitle);',
  '  }',
  '  vColor=vec4(shaded,clamp(light,0.0,1.0));',
  '  vLight=brilliance;',
  '  vOptics=vec3(flash,blur,slip);',
  '  vKind=kind;',
  '  gl_Position=vec4(ndc,mix(0.0,2.0,1.0-step(.22,-v.z)),1.0);',
  '}',
].join('\n');

const FRAGMENT = [
  'precision mediump float;',
  'varying vec4 vColor;',
  'varying float vKind;',
  'varying float vLight;',
  'varying vec3 vOptics;',
  'void main(){',
  '  vec2 pointAt=(gl_PointCoord-.5)*2.0;',
  '  float r=length(pointAt);',
  '  if(vKind>6.5 && vKind<7.5){',
  '    r=length(vec2(pointAt.x*.85,pointAt.y*1.08));',
  '  }',
  '  if(vKind>7.5 && vKind<8.5){',
  '    r=abs(pointAt.x)*.61+abs(pointAt.y-pointAt.x*.32)*1.36;',
  '  }',
  '  if(vKind>8.5){',
  '    r=length(vec2(pointAt.x*.74,(pointAt.y+pointAt.x*.35)*1.13));',
  '  }',
  '  if(r>1.0) discard;',
  '  bool fog=vKind>2.5 && vKind<3.5;',
  '  float falloff=exp(-r*r*(fog?3.4:1.8));',
  '  float border=1.0-smoothstep(fog?.71:.48,1.0,r);',
  '  float core=1.0-smoothstep(.0,.44,r);',
  '  float a=vColor.a*border*(fog?falloff:(0.65*falloff+0.35*core));',
  '  float halo=border*pow(1.0-r,1.78)*vLight*.27;',
  '  vec3 color=vColor.rgb*(1.0+core*(fog?0.0:.23+.43*vLight));',
  '  a=clamp(a+halo*vColor.a,0.0,1.0);',
  '  float ornament=max(vOptics.x,max(.78*vOptics.y,vOptics.z));',
  '  if(ornament>.001){',
  '    vec2 diagonal=vec2(.92*pointAt.x+.39*pointAt.y,.92*pointAt.y-.39*pointAt.x);',
  '    float rays=exp(-abs(diagonal.y)*23.0-abs(diagonal.x)*4.0)+.64*exp(-abs(diagonal.x)*23.0-abs(diagonal.y)*5.5);',
  '    float mist=exp(-r*r*4.4)*.22;',
  '    float stencil=exp(-abs(diagonal.y)*15.0-abs(diagonal.x)*3.3);',
  '    float gleaming=(vOptics.x*rays*.85+vOptics.y*mist+vOptics.z*stencil*.72)*vColor.a*border;',
  '    vec3 lightColor=mix(vec3(.52,.78,1.0),vec3(1.0,.97,.76),clamp(vOptics.x+.26,0.0,1.0));',
  '    float body=a*(1.0-.68*ornament);',
  '    gl_FragColor=vec4(color*body+lightColor*gleaming,clamp(body+gleaming,0.0,1.0));',
  '  }else gl_FragColor=vec4(color*a,a);',
  '}',
].join('\n');

export function webglConstellation(gl, geometry) {
  const pipeline = program(gl, VERTEX, FRAGMENT);
  const lookup = name => gl.getUniformLocation(pipeline, 'u' + name);
  const uniforms = Object.fromEntries([
    'Camera', 'Lens', 'Size', 'Density', 'Time', 'Flow', 'Kind', 'Origin', 'Rotation', 'Transform',
    'Input', 'Pulse', 'Trace', 'Response', 'InkFlow', 'InkContact', 'InkBend', 'LightTrail[0]',
  ].map(name => [name, lookup(name)]));
  const fields = [
    { name: 'aPoint', size: 3, position: 0 },
    { name: 'aColor', size: 4, position: 3 },
    { name: 'aNoise', size: 2, position: 7 },
  ].map(field => ({ ...field, location: gl.getAttribLocation(pipeline, field.name) }));
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, geometry.data, gl.STATIC_DRAW);

  return ({ view, time, progress, input, pulse, lightTrail, trace, response, ink }) => {
    gl.depthMask(false);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.useProgram(pipeline);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const { location, size, position } of fields) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 36, position * 4);
    }
    gl.uniform3fv(uniforms.Camera, view.camera);
    gl.uniform2fv(uniforms.Lens, view.lens);
    gl.uniform2f(uniforms.Size, view.width, view.height);
    gl.uniform1f(uniforms.Density, gl.drawingBufferWidth / view.width);
    gl.uniform1f(uniforms.Time, time);
    gl.uniform1f(uniforms.Flow, progress);
    gl.uniform4f(uniforms.Input, input.x * 2 - 1, 1 - input.y * 2, input.power, input.grip);
    gl.uniform3f(uniforms.Pulse, pulse.x * 2 - 1, 1 - pulse.y * 2, pulse.age);
    gl.uniform3fv(uniforms.Trace,trace);
    gl.uniform3fv(uniforms.Response,response);
    gl.uniform4f(uniforms.InkFlow,ink?.level??0,ink?.center??0,ink?.transfer??0,ink?.move??0);
    gl.uniform4f(uniforms.InkContact,ink?.x??0,ink?.y??0,ink?.heat??0,ink?.hue??0);
    gl.uniform2f(uniforms.InkBend,ink?.bendX??0,ink?.bendY??0);
    gl.uniform4fv(uniforms['LightTrail[0]'], lightTrail);
    for (const item of geometry.groups) {
      const pose = view.shapes[item.id];
      if (!pose || pose.alpha < .018 || item.count === 0) continue;
      gl.blendFunc(gl.ONE, item.motion === 0 || item.motion === 4 ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
      gl.uniform1f(uniforms.Kind, item.motion);
      gl.uniform3f(uniforms.Origin, pose.x, pose.y, pose.z);
      gl.uniform3f(uniforms.Rotation, pose.yaw, pose.pitch, pose.roll);
      gl.uniform3f(uniforms.Transform, pose.scale, pose.alpha, pose.force);
      gl.drawArrays(gl.POINTS, item.start, item.count);
    }
    for (const field of fields) gl.disableVertexAttribArray(field.location);
  };
}

function wakeAt(x, y, aspect, trace) {
  let wake = 0;
  for (let i = 0; i < trace.length && trace[i + 2] > 0; i += 4) {
    const age = trace[i + 3];
    const radius = .0425 + .031 * age;
    const dx = (x - trace[i]) * aspect, dy = y - trace[i + 1];
    const separation = (dx * dx + dy * dy) / (radius * radius);
    if (separation > 6) continue;
    wake = Math.max(wake, trace[i + 2] * (1 - age) ** 2 * Math.exp(-separation));
  }
  return wake;
}

export function canvasConstellation(ctx, geometry) {
  const { data, groups } = geometry;
  const stroke = {};
  return ({ view, time, input, pulse, lightTrail, trace, response, ink }) => {
    const w = view.width, h = view.height;
    const tint=ink?[mix(.79,.28,ink.transfer),mix(1,.88,ink.transfer),mix(.34,1,ink.transfer)]:null;
    const contactTint=ink?[mix(1,.40,ink.hue),mix(.43,.34,ink.hue),mix(.10,1,ink.hue)]:null;
    ctx.globalCompositeOperation = 'source-over';
    ctx.save();
    for (const item of groups) {
      const pose = view.shapes[item.id];
      if (!pose || pose.alpha < .018) continue;
      const cos = Math.cos(pose.yaw), sin = Math.sin(pose.yaw);
      const roomDust = item.motion === 5;
      const axis = item.motion === 6, surround = item.motion >= 7;
      const animatedInk = axis && ink?.level > .001;
      const stride = item.motion === 3 ? 2 : item.motion === 4 ? 1 : roomDust ? 2 : 3;
      for (let index = item.start; index < item.start + item.count; index += stride) {
        const i = index * 9;
        const seed = data[i + 8];
        const jitter = pose.force * Math.sin(time + seed * 61) * .075;
        const seam=axis?trace[0]*Math.sin(data[i+1]*.96+time*.51)*.14
          +trace[1]*(seed-.5)*.078+trace[2]*Math.sin(data[i+1]*.87+seed*7)*.16*seed:0;
        const sourceX = (data[i] + jitter + seam) * pose.scale;
        const sourceZ = data[i + 2] * pose.scale;
        const x = sourceX * cos - sourceZ * sin + pose.x - view.camera[0];
        const wave=item.motion===7?.12*Math.sin(data[i]*.84+time*.44+seed*6):0;
        const y = (data[i + 1] + jitter + wave) * pose.scale + pose.y - view.camera[1];
        const z = roomDust ? sourceZ - 11.35 : sourceX * sin + sourceZ * cos + pose.z - view.camera[2];
        if (z > -.35) continue;
        const screenX = roomDust
          ? data[i] + .016 * Math.sin(time * .22 + seed * 53) - (input.x - .5) * .026
          : x * view.lens[0] / -z;
        const screenY = roomDust
          ? data[i + 1] + .016 * Math.cos(time * .21 + seed * 48) + (input.y - .5) * .026
          : y * view.lens[1] / -z;
        let px = (.5 + screenX / 2) * w;
        let py = (.5 - screenY / 2) * h;
        let inkGlow=0, inkContact=0;
        if(animatedInk){
          flowResponse(px/w,py/h,data[i+1],seed,w/h,time,ink,stroke);
          px=stroke.x*w;py=stroke.y*h;
          inkGlow=stroke.glow;inkContact=stroke.contact;
        }
        if (px < -18 || px > w + 18 || py < -18 || py > h + 18) continue;
        const dx = px - input.x * w, dy = py - input.y * h;
        const reach = Math.exp(-(dx * dx + dy * dy) / (h * h * .034));
        const ripple = Math.max(0, 1 - Math.abs(Math.hypot(px - pulse.x * w, py - pulse.y * h) / h * 2 - pulse.age) * 5) * (1 - pulse.age);
        const mark = item.motion === 0 || item.motion === 4;
        const pull = surround ? reach*(input.power*.075+(1-response[1])*response[2]*.036)+ripple*.063
          : roomDust ? -reach * (.025 * input.power + .08 * input.grip)
          : (reach * (input.power * .40 - input.grip * .52) + ripple * .2) * (mark ? mix(.32, .85, input.grip) : 1);
        const fogParticle = item.motion === 3;
        const light = fogParticle ? 0 : wakeAt((px + dx * pull) / w, (py + dy * pull) / h, w / h, lightTrail);
        const glint = Math.max(0, (seed - .76) / .24) * (.64 + .36 * Math.cos(time * .8 + seed * 53));
        const boost = fogParticle ? 1 : 1 + (mark ? .18 : surround ? .38 : .03) + .37 * glint + .66 * light;
        const underTitle = roomDust ? clamp((py / h - .62) / .30) * (1 - clamp((px / w - .22) / .46)) : 0;
        const alpha = clamp(data[i + 6] * pose.alpha * mix(.75, 1, reach) * boost * (roomDust ? mix(.96, .45, underTitle) : 1)
          * ((1+1.65*inkGlow)*(1-.49*inkContact)+.12*inkContact));
        let size = Math.max(.55, data[i + 7] * 11 / -z)*(1+.36*inkGlow)*(1-.17*inkContact);
        const reflection = item.motion === 0 ? [245, 255, 158] : [187, 220, 255];
        const color = [data[i + 3], data[i + 4], data[i + 5]].map((channel, k) => {
          if(axis){
            channel=mix(channel,[.30,.90,.95][k],trace[0]*.42);
            channel=mix(channel,[1,.66,.44][k],trace[1]*.54);
            channel=mix(channel,[.77,.63,1][k],trace[2]*.46);
          }
          if(animatedInk){
            channel=mix(channel,tint[k],clamp(inkGlow*.80));
            channel=mix(channel,contactTint[k],clamp(inkContact*.94));
          }
          const highlight = fogParticle ? 0 : glint * .23 + light * .36;
          return Math.min(255, Math.round(mix(channel * 255, reflection[k], highlight)));
        });
        if (fogParticle) {
          size = Math.min(150, size);
          const fog = ctx.createRadialGradient(px, py, 0, px, py, size);
          fog.addColorStop(0, 'rgba(' + color.join(',') + ',' + alpha + ')');
          fog.addColorStop(1, 'transparent');
          ctx.fillStyle = fog;
          ctx.fillRect(px - size, py - size, size * 2, size * 2);
        } else {
          const glow = glint * .65 + light;
          if (glow > .27) {
            const halo = size * (.25 + glow * .33);
            ctx.fillStyle = 'rgba(' + reflection.join(',') + ',' + (alpha * glow * .28) + ')';
            ctx.fillRect(px + dx * pull - halo, py + dy * pull - halo, size + halo * 2, size + halo * 2);
          }
          size *= mark ? 1.16 : 1;
          ctx.fillStyle = 'rgba(' + color.join(',') + ',' + alpha + ')';
          const x = px + dx * pull, y = py + dy * pull;
          ctx.fillRect(x, y, size, size);
          if (seed > .996 && glow > .38) {
            const span = size * (.48 + glow);
            ctx.fillStyle = 'rgba(' + reflection.join(',') + ',' + (alpha * glow * .54) + ')';
            ctx.fillRect(x - span, y + size * .31, size + span * 2, Math.max(.46, size * .25));
            ctx.fillRect(x + size * .33, y - span * .65, Math.max(.46, size * .25), size + span * 1.3);
          }
        }
      }
    }
    ctx.restore();
  };
}
