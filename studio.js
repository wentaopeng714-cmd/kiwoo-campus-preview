import { clamp } from './scene.js';

// A trace belongs to the work touched, even if the viewer scrolls away and returns.
const durations = [3100, 3000, 4100, 3200];
export function createStudio() {
  function makeState(i) {
    return {i,edits:0,history:[],trail:new Float32Array(32),motion:new Float32Array([.46,-.17,0,0]),last:null,
      phase:0,pull:0,dirX:.46,dirY:-.17,lastSample:-1e6,
      act:new Float32Array([0,1,1,1]), origin:new Float32Array([.5,.5,.5,.5]),
      kinetic:new Float32Array([1,0,0,0]), pressed:false,downAt:0,travel:0,tapAt:-1e6,
      releasedAt:-1e6,reverseAt:-1e6,speed:0,pressure:0,releasePower:0,polarity:1,action:'idle',
      turn:0,turnTarget:0,indent:0};
  }
  const media = durations.map((_,i)=>makeState(i)), shell=makeState(-1);
  const state = i => media[i] ?? shell;
  let drawing = -1, lastPoint = null;
  const clock=()=>performance.now();
  function record(i,p,energy,now,force=false) {
    const m=state(i), last=m.last;
    const dx=last ? p.x-last.x : 0, dy=last ? p.y-last.y : 0;
    const length=Math.hypot(dx,dy), elapsed=now-m.lastSample;
    if(!force && (elapsed<42 || (length<.005 && elapsed<270)))return;
    if(length>.0008 && elapsed<900){
      m.dirX+=(dx/length-m.dirX)*.47;m.dirY+=(dy/length-m.dirY)*.47;
      m.pull=clamp(m.pull+Math.min(.24,length*2.6),0,1.4);
      m.speed=Math.max(m.speed,clamp(length*650/Math.max(18,elapsed)));
    }
    m.phase+=Math.min(.39,.028+energy*.105+length*.86);
    m.history.unshift({x:p.x,y:p.y,now,energy});
    if(m.history.length>8)m.history.pop();
    m.last={x:p.x,y:p.y};m.lastSample=now;
  }
  function signal(i,p,strength=.7,now=clock()){
    record(i,p,strength,now,true);
  }
  return {
    media, shell, state, get drawing(){return drawing;},
    signal,
    hover(i,p,now=clock(),strength=.45){if(drawing<0)record(i,p,strength,now);},
    begin(i,p,_box,now=clock()) {
      drawing=i;lastPoint={...p};
      const m=state(i);
      m.edits++;m.pressed=true;m.downAt=now;m.travel=0;
      m.origin[0]=p.x;m.origin[1]=p.y;
      signal(i,p,1,now);
    },
    drag(p,_box) {
      if(drawing<0||!lastPoint)return;
      const distance=Math.hypot(p.x-lastPoint.x,p.y-lastPoint.y);
      if(distance>.002){
        const m=state(drawing);
        m.travel+=distance;m.edits++;
        if(drawing===3)m.turnTarget+=(p.x-lastPoint.x)*6.4;
        record(drawing,p,.92,clock());lastPoint={...p};
      }
    },
    end(tap) {
      if(drawing>=0 && lastPoint){
        const m=state(drawing),now=clock();
        m.pressed=false;m.releasedAt=now;
        m.releasePower=clamp(.17+m.travel*.93+(now-m.downAt)/1050);
        if(drawing===2)m.indent=Math.max(m.indent,clamp((now-m.downAt)/620)*Math.exp(-m.travel*1.9));
        if(tap && now-m.downAt<380 && m.travel<.032) {
          const nearby=Math.hypot(lastPoint.x-m.origin[2],lastPoint.y-m.origin[3])<.12;
          if(nearby && now-m.tapAt<410){m.polarity*=-1;m.reverseAt=now;}
          if(drawing===3)m.turnTarget+=.44*m.polarity;
          m.tapAt=now;signal(drawing,lastPoint,1,now);
        }
        m.origin[2]=lastPoint.x;m.origin[3]=lastPoint.y;
      }
      drawing=-1;lastPoint=null;
    },
    tick(now,dt) {
      for(const m of [shell,...media]){
        const life=durations[m.i]??2900;
        while(m.history.length && now-m.history[m.history.length-1].now>life)m.history.pop();
        m.trail.fill(0);
        for(let j=0;j<m.history.length;j++){
          const s=m.history[j],k=j*4;
          m.trail[k]=s.x;m.trail[k+1]=s.y;m.trail[k+2]=clamp((now-s.now)/life);m.trail[k+3]=s.energy;
        }
        const held=m.pressed?clamp((now-m.downAt)/710)*Math.exp(-m.travel*1.7):0;
        m.pressure+=(held-m.pressure)*(1-Math.exp(-dt*(m.pressed?9:4)));
        m.act[0]=m.pressure;m.act[1]=clamp((now-m.tapAt)/1450);
        m.act[2]=clamp((now-m.releasedAt)/1650);m.act[3]+=(m.polarity-m.act[3])*(1-Math.exp(-dt*4.8));
        m.speed*=Math.exp(-dt*2.5);
        m.turn+=(m.turnTarget-m.turn)*(1-Math.exp(-dt*8));
        m.indent*=Math.exp(-dt*.72);
        m.kinetic.set([m.dirX,m.dirY,m.speed,m.releasePower]);
        m.action=now-m.reverseAt<850?'reverse':m.pressed?(m.travel>.027?'stroke':held>.34?'hold':'touch')
          :m.act[1]<.48?'tap':m.act[2]<.86&&m.releasePower>.28?'release':m.speed>.09?'sweep':'idle';
        m.pull*=Math.exp(-dt*(m.i===2?.49:.94));
        m.motion[0]+=(m.dirX-m.motion[0])*(1-Math.exp(-dt*6));
        m.motion[1]+=(m.dirY-m.motion[1])*(1-Math.exp(-dt*6));
        m.motion[2]=m.pull;
        m.motion[3]+=(m.phase-m.motion[3])*(1-Math.exp(-dt*4));
      }
    }
  };
}
