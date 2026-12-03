import { assemble, clamp, smooth } from './scene.js';
import { createStudio } from './studio.js?v=20261203-stroke';
import { webglStage, canvasStage } from './particles.js?v=20261203-chapters';
import { CAMPUSES, constellationFrame, createConstellation } from './constellation.js?v=20261203-ink-flow';
import { createPointerDust } from './pointer-dust.js?v=20261203-sentence';
import { createHeroSentence } from './hero-sentence.js?v=20261203-ink-flow';
import { loadPaintings } from './paintings.js?v=20261203-chapters';

const byId=id=>document.getElementById(id);
const world=byId('world'), status=byId('crest-status');
const sections=[...document.querySelectorAll('main > section')], last=sections.length-1;
const designBlend=new Float32Array(sections.length);
const artworkGroups=[...document.querySelectorAll('.artwork-options')].map(group=>{
  const index=sections.indexOf(group.closest('.chapter'));
  const buttons=[...group.querySelectorAll('button[data-design]')];
  const choice={index,target:0,group};
  for(const button of buttons)button.addEventListener('click',()=>{
    choice.target=Number(button.dataset.design==='true');
    for(const option of buttons)option.setAttribute('aria-pressed',String(option===button));
  });
  return choice;
});
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const compact=innerWidth<720;
const studio=createStudio();
const pointerDust=createPointerDust(compact);
const sentence=createHeroSentence(byId('hero-sentence'));
const input={x:.55,y:.40,power:0,grip:0}, target={...input};
let current=null, scrollPosition=0, position=0, offsets=[];
let down=null, awakeUntil=0, lastFrame=0;
let sky=null, masks=null, hoverCrest=null, selectedCrest=null, selectedUntil=0;

function measure(){
  offsets=sections.map(section=>section.offsetTop);
  readScroll();
}
function readScroll(){
  if(!offsets.length)return;
  const y=Math.max(0,scrollY);
  let i=last;
  while(i>0&&y<offsets[i])i--;
  const a=offsets[i], b=offsets[i+1]??a+innerHeight;
  const next=clamp(i+(y-a)/Math.max(1,b-a),0,last);
  if(Math.abs(next-scrollPosition)>.15)end();
  if(Math.abs(next-scrollPosition)>1.6)position=next;
  scrollPosition=next;
}
addEventListener('resize',measure);
addEventListener('scroll',readScroll,{passive:true});
measure();position=scrollPosition;

function linkToStudio(){
  const source=new URLSearchParams(location.search).get('campus');
  const tracked=new Set(CAMPUSES.map(campus=>campus.id));
  for(const link of document.querySelectorAll('[data-kiwoo]')){
    const url=new URL(link.href);
    url.searchParams.set('utm_source',tracked.has(source)?source:'kiwoo_campus');
    url.searchParams.set('utm_medium','event');
    url.searchParams.set('utm_campaign','open_variables');
    url.searchParams.set('utm_content',link.dataset.kiwoo);
    link.href=url.href;
  }
}

function prepareTitles(){
  for(const element of document.querySelectorAll('.reveal-title')){
    const label=element.textContent;
    const mask=document.createElement('span');
    mask.className='title-mask';mask.setAttribute('aria-hidden','true');
    for(const [i,char] of Array.from(label).entries()){
      const glyph=document.createElement('span');
      glyph.textContent=char;glyph.style.setProperty('--letter',i);mask.append(glyph);
    }
    element.setAttribute('aria-label',label);element.replaceChildren(mask);
  }
}
function setData(el,name,value){
  const next=String(value);if(el.dataset[name]!==next)el.dataset[name]=next;
}
function point(event){
  return {x:clamp(event.clientX/world.clientWidth),y:clamp(event.clientY/world.clientHeight)};
}
function crestAt(p){
  if(!sky || !masks || position>.60)return null;
  let closest=null, distance=1;
  for(const crest of sky.emblems){
    const shape=masks.get(crest.id);
    if(!shape)continue;
    const dx=(crest.x-p.x)*world.clientWidth/Math.max(17,crest.size*shape.x*.57);
    const dy=(crest.y-p.y)*world.clientHeight/Math.max(17,crest.size*shape.y*.57);
    const separation=dx*dx+dy*dy;
    if(separation>=distance)continue;
    closest=crest;distance=separation;
  }
  return closest;
}
function focusCrest(crest,trigger=true){
  selectedCrest=crest.id;
  selectedUntil=performance.now()+1700;
  const campus=CAMPUSES.find(campus=>campus.id===crest.id);
  status.textContent=campus.label??campus.name;
  if(trigger){
    follow(crest,1);
    studio.begin(0,crest);
    studio.end(true);
  }
}
function isControl(event){return Boolean(event.target.closest?.('a, button, summary, details'));}
function follow(p,power){
  const now=performance.now();
  target.x=p.x;target.y=p.y;target.power=power;awakeUntil=now+430;
  const work=current?.foreground;
  if(work){
    if(studio.drawing===work.index)studio.drag(p,work.box);
    else studio.hover(work.index,p,now,power*.86);
  }
}
function begin(p){
  const work=current?.foreground;
  if(work)studio.begin(work.index,p,work.box);
  target.grip=1;
}
function end(tap=false){
  studio.end(tap);target.grip=0;down=null;
}
addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||!current?.foreground)return;
  const p=point(e), now=performance.now(), crest=crestAt(p);
  if(!crest&&sentence.press(p,e.pointerId,now))return;
  if(isControl(e))return;
  if(e.pointerType==='touch')pointerDust.move(p,world.clientWidth,world.clientHeight,now,true);
  down={id:e.pointerId,p,crest};follow(p,1);begin(p);
},{passive:true});
addEventListener('pointermove',e=>{
  if(!e.isPrimary)return;
  if(e.pointerType==='touch'&&down?.id!==e.pointerId&&!sentence.activePointer(e.pointerId))return;
  const p=point(e), control=!down&&isControl(e), now=performance.now();
  sentence.move(p,now);
  if(!reduced.matches)pointerDust.move(p,world.clientWidth,world.clientHeight,now,Boolean(down));
  hoverCrest=!control&&e.pointerType!=='touch'?crestAt(p)?.id??null:null;
  const followingInk=sentence.hovering()||sentence.activePointer(e.pointerId);
  if(!control&&(!followingInk||hoverCrest))follow(p,down?.id===e.pointerId ? .98 : .68);
},{passive:true});
addEventListener('pointerup',e=>{
  sentence.release(e.pointerId);
  if(down?.id!==e.pointerId)return;
  const p=point(e), travel=Math.hypot((p.x-down.p.x)*innerWidth,(p.y-down.p.y)*innerHeight);
  const crest=travel<14&&position<.60?down.crest:null;
  end(travel<14);
  if(crest)focusCrest(crest,false);
},{passive:true});
addEventListener('pointercancel',e=>{sentence.release(e.pointerId);if(down?.id===e.pointerId){pointerDust.resetOrigin();end();}},{passive:true});
addEventListener('pointerout',e=>{if(!e.relatedTarget){hoverCrest=null;sentence.leave();pointerDust.resetOrigin();}},{passive:true});
world.addEventListener('keydown',e=>{
  const work=current?.foreground;
  if(work?.index===0&&sky?.emblems.length&&['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)){
    const index=sky.emblems.findIndex(crest=>crest.id===selectedCrest);
    const step=e.key==='ArrowRight'||e.key==='ArrowDown'?1:-1;
    const next=index<0?(step===1?0:sky.emblems.length-1):(index+step+sky.emblems.length)%sky.emblems.length;
    e.preventDefault();focusCrest(sky.emblems[next]);return;
  }
  if(!work||![' ','Enter'].includes(e.key))return;
  e.preventDefault();
  const selected=work.index===0?sky?.emblems.find(crest=>crest.id===selectedCrest):null;
  if(selected){focusCrest(selected);return;}
  const p={x:work.box.x,y:work.box.y};
  follow(p,1);begin(p);end(true);
});

document.addEventListener('visibilitychange',()=>{
  if(document.hidden){hoverCrest=null;sentence.reset();pointerDust.clear();end();}
});
reduced.addEventListener('change',()=>{pointerDust.clear();sentence.reset();});

function captions(view){
  for(let i=0;i<last;i++){
    const section=sections[i],distance=Math.abs(position-i);
    const opacity=1-smooth(.18,.59,distance);
    setData(section,'visible',opacity>.002);
    setData(section,'primary',view.active===i&&opacity>.22);
    const alpha=opacity.toFixed(3);
    if(section.style.getPropertyValue('--copy')!==alpha)section.style.setProperty('--copy',alpha);
  }
  setData(document.body,'paper',view.paper>.49);
  const callOpacity=smooth(.54,.98,view.paper).toFixed(3);
  const call=sections[last];
  if(call.style.getPropertyValue('--call-opacity')!==callOpacity)call.style.setProperty('--call-opacity',callOpacity);
  setData(call,'primary',view.paper>.64);
  setData(world,'chapter',sections[view.active].id);
  setData(world,'layers',view.fields.length);
  setData(world,'acting',studio.drawing>=0);
  const material=studio.state(view.foreground?.index??-1);
  setData(world,'action',material.action);
  setData(world,'edits',material.edits);
  byId('progress-fill').style.transform='scaleX('+(position/last).toFixed(3)+')';
}

function advance(width,height,elapsed){
  const now=performance.now(),dt=clamp((now-(lastFrame||now-17))/1000,.002,.075);
  lastFrame=now;
  const reduce=reduced.matches;
  const ease=reduce?1:1-Math.exp(-dt*10.5);
  const away=now>awakeUntil&&!down;
  const power=away?0:target.power;
  input.x+=(target.x-input.x)*ease;input.y+=(target.y-input.y)*ease;
  input.power+=(power-input.power)*ease;input.grip+=(target.grip-input.grip)*ease;
  position+=(scrollPosition-position)*(reduce?1:1-Math.exp(-dt*12.2));
  if(Math.abs(position-scrollPosition)<.0007)position=scrollPosition;
  const time=reduce?0:elapsed%4096;
  current=assemble(width,height,time,position,input,reduce);
  for(const {index,target:design} of artworkGroups)designBlend[index]+=(design-designBlend[index])*ease;
  studio.tick(now,dt);
  captions(current);
  if(position>.60)hoverCrest=null;
  const highlight=position<.60&&now<selectedUntil?selectedCrest:null;
  const crest=highlight?{id:highlight,strength:smooth(0,620,selectedUntil-now)}
    :{id:hoverCrest,strength:.43*input.power};
  const frame={view:current,input,time,now,reduce,crest,designBlend};
  sky=constellationFrame(frame,studio);
  const dust=pointerDust.frame(dt,current,sky.axisX,reduce);
  const sentenceFrame=sentence.frame(current,sky,now,dt,reduce);
  sky.ink=sentenceFrame?.ink;
  setData(world,'activeCrest',crest.id??'');
  setData(world,'axis',sky.view.shapes.axis.alpha>.25);
  setData(world,'pointerDust',dust.count>0);
  setData(document.body,'crestHover',Boolean(hoverCrest));
  setData(document.body,'sentenceHover',sentence.hovering());
  return {...frame,sky,dust,sentencePoints:sentenceFrame?.points};
}

function supportsWebGL(){
  try{return Boolean(document.createElement('canvas').getContext('webgl',{failIfMajorPerformanceCaveat:false}));}
  catch{return false;}
}
async function boot(){
  linkToStudio();prepareTitles();measure();position=scrollPosition;
  const gl=supportsWebGL();
  const detail=gl?(compact?.58:.94):(compact?.30:.46);
  const coverage=Math.sqrt(clamp(world.clientWidth*world.clientHeight/900000,.31,1.49));
  const [geometry,paintings]=await Promise.all([createConstellation(detail,coverage,compact),loadPaintings()]);
  sentence.setBrush(geometry.brush);
  masks=geometry.crests;
  setData(world,'emblems',masks.size);
  setData(world,'particles',geometry.data.length/9);
  function mount(useGL){
    let render;
    new window.p5(p=>{
      p.setup=()=>{
        try{
          p.pixelDensity(Math.min(devicePixelRatio||1,compact?1.25:1.48));
          const canvas=p.createCanvas(world.clientWidth,world.clientHeight,useGL?p.WEBGL:p.P2D);
          canvas.elt.setAttribute('aria-hidden','true');
          render=useGL?webglStage(p.drawingContext,studio,compact,geometry,paintings):canvasStage(p.drawingContext,studio,geometry,paintings);
          if(useGL){
            canvas.elt.addEventListener('webglcontextlost',e=>{e.preventDefault();p.noLoop();});
            canvas.elt.addEventListener('webglcontextrestored',()=>{render=webglStage(p.drawingContext,studio,compact,geometry,paintings);p.loop();});
          }
          p.frameRate(useGL?(compact?48:55):28);
          for(const {group} of artworkGroups)group.hidden=false;
          setData(world,'renderer',useGL?'webgl':'canvas');setData(document.body,'ready',true);
        }catch(error){
          console.error('Kiwoo artwork renderer:',error);
          if(useGL)queueMicrotask(()=>{p.remove();mount(false);});
        }
      };
      p.windowResized=()=>p.resizeCanvas(world.clientWidth,world.clientHeight);
      p.draw=()=>{if(render)render(advance(p.width,p.height,p.millis()/1000));};
    },world);
  }
  mount(gl);
}
const start=()=>boot().catch(error=>console.error('Kiwoo page:',error));
if(window.p5)start();else addEventListener('load',()=>{if(window.p5)start();},{once:true});
