import { clamp, mix, random, smooth } from './scene.js';

export const galleryNames=['', 'wash', 'print', 'echo'];
const tau=Math.PI*2;

function fountain(points, compact){
  const width=compact?.48:1;
  return (x,y,z,color,light,size,seed)=>{
    points.push(x*width,y,z,color[0],color[1],color[2],clamp(light),size,seed);
  };
}

export function wash(points,compact){
  const put=fountain(points,compact), rand=random(62511);
  const banks=[
    {x:-7.2,y:2.16,z:-.30,rx:3.54,ry:1.60,from:.23,to:5.44,tilt:-.23,shade:0},
    {x:6.83,y:1.51,z:-1.1,rx:4.64,ry:1.58,from:-1.81,to:2.35,tilt:.33,shade:.56},
    {x:4.99,y:-2.88,z:.48,rx:5.43,ry:.91,from:2.52,to:5.86,tilt:.18,shade:.94},
  ];
  const shades=[[.19,.62,1],[.28,.89,.89],[.66,.94,1]];
  for(const [j,bank] of banks.entries()){
    const {x,y,z,rx,ry,from,to,tilt,shade}=bank;
    const c=Math.cos(tilt),s=Math.sin(tilt);
    const lines=compact?22:29, length=compact?165:240;
    for(let row=0;row<lines;row++){
      const layer=(row+.32*rand())/(lines-1), seed=rand();
      const edge=row<2||row===7||row===15;
      for(let i=0;i<length;i++){
        const t=(i+rand()*.72)/length, a=mix(from,to,t)+layer*.48;
        const taper=Math.pow(Math.sin(t*Math.PI),.52);
        const fiber=.51+.27*Math.sin(a*2.7+j)+.13*Math.cos(a*6.3+layer*3.5)+.072*Math.sin(a*12.1+j);
        const spread=1-layer*(.32+.32*taper);
        const u=Math.cos(a)*rx*spread, v=Math.sin(a)*ry*spread+fiber*.92+layer*.52;
        const ink=.5+.5*Math.sin(a*5.3-layer*8.6+j*2.7);
        const grain=rand(), drip=bank.shade>.8?.10:.075;
        const at=shade+layer*.49+ink*.26;
        const color=shades[at>.92?2:at>.45?1:0];
        put(x+c*u-s*v+(rand()-.5)*drip,y+s*u+c*v+(rand()-.5)*drip,z+layer*.93+fiber*.54,
          color,taper*(edge?.32+.26*ink:.063+.16*ink)*(grain>.992?1.72:1),
          .69+ink*.37+grain**7*.93, (seed+grain*.20+t*.2)%1);
      }
    }
  }
}

export function print(points,compact){
  const put=fountain(points,compact), rand=random(31519);
  const fragments=[
    {x:-6.4,y:2.72,z:-.72,w:7.12,h:1.85,angle:.27,lean:.65,tone:0},
    {x:compact?8.08:9.16,y:1.97,z:.54,w:6.15,h:2.98,angle:-.41,lean:-1,tone:1},
    {x:compact?-3.65:-5.81,y:-3.27,z:.68,w:6.40,h:1.85,angle:.41,lean:-.65,tone:1},
  ];
  const inks=[[.88,.56,.36],[1,.74,.46],[1,.93,.70]];
  for(const [j,fragment] of fragments.entries()){
    const {x,y,z,w,h,angle,lean,tone}=fragment;
    const c=Math.cos(angle),s=Math.sin(angle);
    const lines=compact?29:40, length=compact?115:178;
    for(let row=0;row<lines;row++){
      const lane=(row+(rand()-.5)*.26)/(lines-1)-.5;
      const phase=rand(), cut=.23+.61*rand(), notch=.040+.17*rand();
      const scored=row%6===0||row%11===0;
      const ridge=(scored?.52:.25)+rand()*.18;
      for(let i=0;i<length;i++){
        const t=(i+rand()*.8)/length, u=t-.5;
        const tooth=Math.abs(t-cut), gate=.19+.23*Math.sin(lane*3.6+j+.9)**2;
        if(tooth<notch && row%6!==0 || Math.abs(u)>.50-gate*Math.abs(lane)*1.38)continue;
        const split=Math.abs(u+.17+lane*.92), cutLine=Math.max(0,.17-split)*2.6;
        const knife=lean*(.39*u+1.20*u*u+cutLine)+.066*Math.sin(t*20+lane*3)+.026*Math.sin(t*48+j);
        const v=(lane+knife)*h, lengthAt=u*w, depth=Math.sqrt(Math.max(0,1-(u*2)**2));
        const edge=smooth(0,.12,tooth-notch)*depth, grain=rand();
        const tint=grain>.974||scored?2:tone;
        put(x+c*lengthAt-s*v,y+s*lengthAt+c*v+(rand()-.5)*.047,z+lane*.84+depth*.42,
          inks[tint],edge*(ridge+grain**6*.19),.70+grain**3*.59+(scored?.44:0),phase);
      }
    }
  }
}

export function echo(points,compact){
  const put=fountain(points,compact), rand=random(21811);
  const traces=[
    {x:-5.8,y:1.70,z:-.43,rx:3.88,ry:1.86,angle:.43,start:.11,end:5.68,phase:1.2},
    {x:6.8,y:1.82,z:-1.20,rx:4.68,ry:1.33,angle:-.43,start:-2.64,end:2.54,phase:2.6},
    {x:5.36,y:-2.91,z:.20,rx:4.18,ry:.96,angle:.15,start:1.23,end:5.98,phase:3.7},
  ];
  const tones=[[.76,.62,1],[.34,.69,1],[.94,.78,1],[.52,1,.93]];
  for(const path of traces){
    const {x,y,z,rx,ry,angle,start,end,phase}=path;
    const lines=compact?25:36, length=compact?135:218;
    const c=Math.cos(angle),s=Math.sin(angle);
    for(let row=0;row<lines;row++){
      const age=(row+rand()*.35)/lines, seed=rand();
      for(let i=0;i<length;i++){
        const t=(i+rand()*.6)/length, a=mix(start,end,t)+age*.53;
        const envelope=Math.pow(Math.sin(t*Math.PI),.58);
        const scission=.51+.33*Math.sin(a*3.1+phase)+.13*Math.sin(a*7.3+age*4.18);
        const lens=1-.48*age*envelope+scission*.23;
        const u=rx*Math.cos(a)*lens+age*.72, v=ry*Math.sin(a)*lens+age*.91+scission*.67;
        const spill=.5+.5*Math.sin(a*6.3+age*8.64+phase);
        if(row%6>2 && spill>.82)continue;
        const shade=row%9<4?0:1;
        const illumination=row%7===0?.42:.13+.15*spill;
        const grain=rand();
        put(x+c*u-s*v,y+s*u+c*v,z+.98*age+scission*.32,tones[grain>.989?3:row%7===0?2:shade],
          envelope*illumination*(1-age*.42),.75+grain**6*.94+(row%7===0?.19:0),(seed+age*.3)%1);
      }
    }
  }
}
