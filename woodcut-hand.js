// An original open-palm impression. Coordinates are laid out along the wrist and digits
// before the finished block is turned on the page. Positive Z is the printing face.
const PI=Math.PI, clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
const bell=x=>Math.exp(-x*x);
const mix=(a,b,t)=>a+(b-a)*t;
function cubic(a,b,c,d,t){const q=1-t;return q*q*q*a+3*q*q*t*b+3*q*t*t*c+t*t*t*d;}

// Follow the silhouette from the soft ulnar edge, around each fingertip and web,
// then over the thumb pad and the broken edge of the printed wrist.
const outlineStart=[-.52,-1.87];
const contour=[
 [-.49,-1.59,-.455,-1.31,-.48,-1.09],[-.52,-.90,-.69,-.77,-.755,-.52],
 [-.811,-.32,-.828,-.12,-.851,.067],[-.873,.23,-.864,.35,-.924,.489],
 [-1.017,.673,-1.121,.826,-1.224,.995],[-1.272,1.089,-1.322,1.173,-1.331,1.241],
 [-1.338,1.306,-1.294,1.354,-1.236,1.366],[-1.169,1.382,-1.109,1.332,-1.064,1.271],
 [-.996,1.185,-.973,1.096,-.914,1.027],[-.837,.949,-.820,.852,-.751,.781],
 [-.67,.685,-.619,.572,-.565,.563],[-.496,.563,-.459,.632,-.462,.699],
 [-.475,.838,-.54,1.047,-.581,1.228],[-.609,1.345,-.648,1.469,-.670,1.594],
 [-.695,1.696,-.733,1.794,-.745,1.865],[-.759,1.944,-.727,1.996,-.656,2.010],
 [-.582,2.027,-.507,1.986,-.491,1.901],[-.47,1.808,-.461,1.718,-.431,1.621],
 [-.388,1.530,-.381,1.416,-.345,1.321],[-.294,1.184,-.272,1.072,-.224,.931],
 [-.193,.828,-.167,.707,-.111,.682],[-.051,.662,-.027,.741,-.027,.826],
 [-.039,1.002,-.060,1.217,-.068,1.394],[-.079,1.526,-.114,1.659,-.113,1.791],
 [-.116,1.925,-.133,2.063,-.134,2.165],[-.138,2.248,-.094,2.301,-.020,2.313],
 [.063,2.326,.126,2.270,.134,2.181],[.148,2.055,.136,1.95,.154,1.813],
 [.182,1.686,.169,1.559,.180,1.437],[.202,1.248,.193,1.101,.218,.962],
 [.234,.847,.248,.728,.302,.708],[.366,.68,.408,.755,.444,.841],
 [.506,.997,.553,1.198,.628,1.363],[.680,1.476,.709,1.568,.751,1.692],
 [.777,1.766,.81,1.877,.857,1.94],[.904,2.009,.975,2.026,1.035,1.996],
 [1.103,1.962,1.115,1.892,1.089,1.813],[1.060,1.720,1.018,1.625,.998,1.534],
 [.975,1.423,.932,1.307,.905,1.197],[.861,1.022,.813,.876,.782,.716],
 [.753,.563,.705,.421,.736,.329],[.767,.239,.881,.234,.970,.285],
 [1.097,.359,1.184,.47,1.301,.568],[1.407,.662,1.538,.721,1.647,.815],
 [1.719,.875,1.797,.862,1.838,.816],[1.886,.766,1.866,.69,1.804,.62],
 [1.728,.53,1.627,.478,1.543,.389],[1.464,.31,1.412,.224,1.331,.129],
 [1.226,.003,1.145,-.125,1.053,-.236],[.949,-.373,.834,-.514,.741,-.638],
 [.611,-.805,.493,-.898,.423,-1.021],[.353,-1.166,.335,-1.31,.334,-1.45],
 [.328,-1.575,.345,-1.70,.341,-1.79],[.295,-1.768,.290,-1.701,.251,-1.715],
 [.190,-1.793,.171,-1.859,.128,-1.912],[.116,-1.916,.088,-1.896,.068,-1.863],
 [.020,-1.796,.018,-1.775,-.011,-1.811],[-.088,-1.932,-.117,-2.023,-.164,-2.071],
 [-.189,-2.058,-.197,-1.982,-.226,-1.957],[-.263,-1.972,-.292,-2.031,-.325,-2.035],
 [-.347,-2.017,-.342,-1.899,-.378,-1.907],[-.411,-1.944,-.451,-2.003,-.478,-2.008],
 [-.493,-1.982,-.496,-1.923,-.52,-1.87]
];

const fingers=[
 {axis:[[-.70,.26],[-.79,.63],[-.95,.91],[-1.09,1.14],[-1.245,1.31]],w:[.177,.152,.131,.122,.084],folds:[.39,.70]},
 {axis:[[-.36,.40],[-.40,.84],[-.48,1.25],[-.575,1.63],[-.642,1.96]],w:[.198,.157,.143,.124,.080],folds:[.45,.73]},
 {axis:[[.067,.46],[.082,.93],[.061,1.40],[.021,1.82],[-.002,2.24]],w:[.198,.164,.142,.131,.087],folds:[.47,.74]},
 {axis:[[.458,.403],[.592,.838],[.735,1.26],[.901,1.64],[.989,1.945]],w:[.199,.168,.144,.125,.084],folds:[.45,.73]},
 {axis:[[.465,-.38],[.785,-.048],[1.071,.254],[1.421,.495],[1.779,.76]],w:[.292,.246,.19,.153,.098],folds:[.43,.71]}
];

function makeOutline(){let x=outlineStart[0],y=outlineStart[1];const poly=[[x,y]];
  for(const [a,b,c,d,e,f] of contour){const n=Math.max(3,Math.ceil((Math.hypot(x-a,y-b)+Math.hypot(a-c,b-d)+Math.hypot(c-e,d-f))/.055));
    for(let i=1;i<=n;i++)poly.push([cubic(x,a,c,e,i/n),cubic(y,b,d,f,i/n)]);x=e;y=f;}
  return poly;
}
function curve(knots,t) {
  const f=clamp(t)*(knots.length-1),i=Math.min(knots.length-2,Math.floor(f)),u=f-i;
  const a=knots[Math.max(0,i-1)],b=knots[i],c=knots[i+1],d=knots[Math.min(knots.length-1,i+2)];
  return b.map((v,j)=>v+.5*u*((c[j]-a[j])+u*((2*a[j]-5*v+4*c[j]-d[j])+u*((-a[j]+3*v-3*c[j]+d[j])))));
}
function fingerPoint(f,t,across=0){const p=curve(f.axis,t),a=curve(f.axis,t-.002),b=curve(f.axis,t+.002);
  const dx=b[0]-a[0],dy=b[1]-a[1],h=Math.hypot(dx,dy)||1,d=t*4,i=Math.min(3,Math.floor(d));
  const w=mix(f.w[i],f.w[i+1],d-i)*across;return [p[0]+dy/h*w,p[1]-dx/h*w];}
const segmentData=fingers.map(f=>f.axis.slice(0,-1).map((p,i)=>{const dx=f.axis[i+1][0]-p[0],dy=f.axis[i+1][1]-p[1];return [p[0],p[1],dx,dy,1/(dx*dx+dy*dy),f.w[i],f.w[i+1]];}));
function frontZ(x,y){
  const thumbB=(x-.34-.20*(y+.3))/.36, thumbY=(y+.35)/.80;
  const heel=(x+.46+.17*y)/.32,heelY=(y+.30)/.68;
  let z=-.085+.041*x+.052*Math.cos((x+.06)*2.65)+.24*Math.exp(-thumbB*thumbB-thumbY*thumbY)
    +.163*Math.exp(-heel*heel-heelY*heelY)+.079*bell((y-.37)/.24)*(.74+.26*Math.cos((x+.53)*12));
  z+=.050*bell((y+.91)/.33)*(.43+.57*Math.cos((x+.14)*6))-.053*(bell((x+.01)/.32)*bell((y+.03)/.35));
  if(y<-.52)return z;
  let closest=1e6,first=0,s=0,r=0;
  for(let k=0;k<segmentData.length;k++){if((k===4&&x<.25)||(k!==4&&y<.21))continue;
    const seg=segmentData[k]; for(let j=0;j<4;j++){
      const a=seg[j],px=x-a[0],py=y-a[1],t=clamp((px*a[2]+py*a[3])*a[4]);
      const across=Math.hypot(px-a[2]*t,py-a[3]*t)/mix(a[5],a[6],t);
      if(across<closest){closest=across;r=across;s=(j+t)/4;first=k;}
    }}
  if(r>1.5||closest>3)return z;
  const f=fingers[first],blend=clamp(s/.17)*clamp((1.48-r)/.4),round=Math.sqrt(Math.max(0,1-Math.min(1,r*r)));
  const joint=.052*bell((s-f.folds[0])/.044)+.037*bell((s-f.folds[1])/.040);
  const pad=.050*bell((s-.27)/.16)+.064*bell((s-.89)/.14);
  const fingerZ=.008+.194*round+pad-joint+(first===4?.098*bell((s-.50)/.39)+.062*bell((s-.88)/.17):0)+.039*Math.sin(s*4.8+first*.92);
  return mix(z,fingerZ,blend);
}

function makeMarks(){const cuts=[],ridges=[],residue=[];
  const add=(list,pts,w,part,accent=0)=>list.push({pts,w,part,accent});
  const line=(list,knots,w,p,n=18)=>add(list,Array.from({length:n+1},(_,i)=>curve(knots,i/n)),w,p);
  const fingerLine=(list,f,s0,s1,from,to,arch,w,part)=>{
    const pts=Array.from({length:17},(_,i)=>{const t=i/16;return fingerPoint(f,mix(s0,s1,t),mix(from,to,t)+arch*Math.sin(t*PI));});add(list,pts,w,part);};
  const joint=(list,f,s,l0,l1,bend,w,part)=>{const pts=Array.from({length:13},(_,i)=>{const t=i/12;return fingerPoint(f,s+bend*Math.sin(t*PI)+.018*(t-.5),mix(l0,l1,t));});add(list,pts,w,part);};
  for(const [j,f] of fingers.entries()){
    const variant=.031*Math.sin(j*2),part=.10+.14*j;
    fingerLine(cuts,f,.12+variant,.38,-.60,-.50,.14,.021,part);
    fingerLine(cuts,f,.46,.68+variant,.58,.48,-.14,.017,part);
    fingerLine(cuts,f,.77,.94,-.51,-.26,.12,.016,part);
    fingerLine(ridges,f,.08,.39,-.34,-.25,.15,.021,part);
    fingerLine(ridges,f,.19,.44,.26,.40,-.08,.012,part+.041);
    fingerLine(ridges,f,.47,.69,-.32,-.23,.16,.016,part);
    fingerLine(ridges,f,.72,.915,.24,.32,-.08,.012,part+.03);
    for(const [h,s] of f.folds.entries()){
      joint(cuts,f,s,-.82,.69,h===0?-.051:-.025,h===0?.024:.019,part);
      joint(ridges,f,s-.042,-.73,.48,-.030,.013,part+.05);
      joint(cuts,f,s+.038,-.52,.12,-.015,.011,part);
    }
    for(let h=0;h<3;h++)joint(ridges,f,.872+h*.035,-.66+h*.10,.57-h*.11,.019+h*.002,.009,part+.05);
  }
  // Main palmar flexion creases remain open in the impression. Their fine, raised banks
  // change sides at bends instead of mechanically tracing the entire silhouette.
  const creases=[
    {p:[[-.77,.202],[-.56,.19],[-.29,.226],[-.09,.290],[.125,.345],[.281,.39]],w:.034},
    {p:[[-.676,-.175],[-.46,-.179],[-.196,-.115],[.073,-.014],[.356,.09],[.50,.151]],w:.028},
    {p:[[.626,.236],[.472,.196],[.312,.101],[.174,-.044],[.104,-.238],[.116,-.441],[.173,-.616],[.167,-.811],[.114,-.926]],w:.033},
    {p:[[-.483,-.765],[-.32,-.765],[-.153,-.823],[-.025,-.885]],w:.023},
    {p:[[-.497,-1.06],[-.293,-1.125],[-.052,-1.12],[.152,-1.060],[.319,-1.031]],w:.025},
    {p:[[-.405,-1.25],[-.26,-1.274],[-.056,-1.29],[.164,-1.24]],w:.019},
    {p:[[-.32,.24],[-.30,.304],[-.270,.362]],w:.016},
    {p:[[.12,-.354],[.009,-.401],[-.063,-.474]],w:.014}
  ];
  for(const [j,c] of creases.entries()){
    line(cuts,c.p,c.w,.16+.073*j,25);
    const end=Math.max(2,Math.floor(c.p.length*.79));line(ridges,c.p.slice(0,end).map(([x,y])=>[x-.006,y-.040]),c.w*.41,.21+.073*j,16);
  }
  // Thumb mound arcs, ulnar wood fibres, and the shallow transverse knuckle shelf.
  for(let i=0;i<7;i++){
    const t=i/6,phase=.017*Math.sin(i*1.7);
    const route=[[.193+.036*i,-.84+.044*i],[.225+.044*i,-.60+.042*i],[.235+.052*i,-.374+.047*i],
      [.297+.056*i,-.173+.058*i],[.386+.051*i,.005+.059*i]];
    const trimmed=route.slice(i===6?1:0,i===0?4:5);
    line(i%3===1?cuts:ridges,trimmed.map(([x,y])=>[x+phase,y]),i%3===1?.026:.013+.002*(i%2),.54+.035*i,18);
    if(t>.60)line(ridges,[[.44+.075*(i-4),-.58],[.51+.07*(i-4),-.49],[.55+.06*(i-4),-.39]],.011,.65,9);
  }
  for(let i=0;i<8;i++){
    const from=-.638+.077*i, h=.025*Math.sin(i*1.74);
    const knots=[[from-.059,-.78+h],[from-.072,-.653+h],[from-.073,-.489+h],[from-.036,-.357+h],[from+.015,-.273+h]];
    line(i%3===0?cuts:ridges,knots.slice(i===6?1:0,i%3===1?4:5),i%3===0?.025:.013,.20+i*.044,14);
  }
  for(let i=0;i<9;i++){
    const x=-.747+i*.139, drift=Math.sin(i*7.4)*.026,y=.315+.093*(1-Math.abs(i-4)/4);
    line(i===2||i===6?cuts:ridges,[[x,y],[x+.015+drift,y+.061],[x+.044+drift,y+.141]],i===2||i===6?.023:.013,.30+i*.031,8);
  }
  for(let i=0;i<8;i++){
    const x=-.421+i*.095,w=.013+(i%3)*.0035;
    line(i%3===1?ridges:cuts,[[x-.039,-1.94+.078*(i%3)],[x-.041,-1.72],[x-.024,-1.50],[x+.010,-1.34]],w,.26+i*.040,14);
  }
  const scars=[
    [[-.72,-.079],[-.63,-.085],[-.52,-.090]], [[-.52,.05],[-.41,.072],[-.335,.109]],
    [[-.20,-.35],[-.09,-.31],[-.011,-.26]], [[-.20,-.412],[-.08,-.36],[.004,-.31]],
    [[-.05,.459],[.028,.481],[.09,.475]], [[.67,.19],[.741,.147],[.804,.127]]
  ];
  scars.forEach((p,i)=>line(i%2?cuts:ridges,p,i%2?.014:.011,.29+i*.091,9));
  // Dry grains carry out from the wrist. A few marks at the resting thumb heel locate the
  // plane of the print; they never connect into a slab behind the open fingers.
  [
    [[-.64,-.90],[-.657,-1.17],[-.626,-1.45]], [[-.684,-1.19],[-.715,-1.42],[-.687,-1.75]],
    [[-.543,-1.62],[-.577,-1.84],[-.597,-2.065]], [[-.442,-2.014],[-.46,-2.16],[-.49,-2.24]],
    [[-.295,-2.08],[-.31,-2.16],[-.339,-2.30]], [[-.069,-2.00],[-.084,-2.11],[-.12,-2.17]],
    [[.432,-1.40],[.452,-1.59],[.422,-1.78]], [[.872,-.593],[1.02,-.445],[1.113,-.30]],
    [[.989,-.571],[1.07,-.47],[1.19,-.37]], [[-.928,-.27],[-.961,-.15],[-.979,-.031]]
  ].forEach((p,i)=>line(residue,p,.010+(i%3)*.004,.10+i*.068,14));
  return {cuts,ridges,residue};
}

// The inked field is explicitly cut through along the major furrows. Grid interpolation keeps
// the outline watertight on each raised island, even where two changing-width incisions meet.
function spatial(strokes){
  const cells=new Map(),unit=.16;
  function key(i,j){return (i+64)*256+j+64;}
  for(const path of strokes){const n=path.pts.length-1;
    for(let j=0;j<n;j++){
      const a=path.pts[j],b=path.pts[j+1],dx=b[0]-a[0],dy=b[1]-a[1],h=dx*dx+dy*dy;if(h<1e-12)continue;
      const width=t=>path.w*(path.constant?1:.12+.88*Math.pow(Math.max(0,Math.sin(t*PI)),.52));
      const wa=width(j/n),wb=width((j+1)/n),reach=Math.max(wa,wb)+.085;
      const seg=[a[0],a[1],dx,dy,1/h,wa,wb];
      for(let ix=Math.floor((Math.min(a[0],b[0])-reach)/unit);ix<=Math.floor((Math.max(a[0],b[0])+reach)/unit);ix++){
        for(let iy=Math.floor((Math.min(a[1],b[1])-reach)/unit);iy<=Math.floor((Math.max(a[1],b[1])+reach)/unit);iy++){
          const k=key(ix,iy);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(seg);
        }
      }
    }
  }
  return (x,y)=>{let margin=.071;
    for(const s of cells.get(key(Math.floor(x/unit),Math.floor(y/unit)))||[]){
      const dx=x-s[0],dy=y-s[1],t=clamp((dx*s[2]+dy*s[3])*s[4]);
      margin=Math.min(margin,Math.hypot(dx-s[2]*t,dy-s[3]*t)-mix(s[5],s[6],t));
    }return margin;
  };
}
function surfacePoint(x,y,rise=0,nudgeX=0,nudgeY=0){
  const h=.008,z=frontZ(x,y),nx=-(frontZ(x+h,y)-frontZ(x-h,y))/(2*h)+nudgeX,ny=-(frontZ(x,y+h)-frontZ(x,y-h))/(2*h)+nudgeY;
  const len=Math.hypot(nx,ny,1);return [x,y,z+rise,nx/len,ny/len,1/len];
}
function region(x,y){return clamp(.39+.083*x+.074*y+.047*Math.sin(x*4.42+y*.65),.1,.81);}
function tri(out,a,b,c,kind,part){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],ex=c[0]-a[0],ey=c[1]-a[1],ez=c[2]-a[2];
  let nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex;
  const len=Math.hypot(nx,ny,nz);if(len<4e-9)return;
  nx/=len;ny/=len;nz/=len;
  // The bevel turns over at the edge. Keep both sides and their smooth normals in the
  // same hemisphere, including the tiny triangles left at a tapered woodcut intersection.
  if(kind!==0 && nx*(a[3]+b[3]+c[3])+ny*(a[4]+b[4]+c[4])+nz*(a[5]+b[5]+c[5])<0){
    [b,c]=[c,b];nx=-nx;ny=-ny;nz=-nz;
  }
  for(const p of [a,b,c]){
    const div=p[3]*nx+p[4]*ny+p[5]*nz;
    out.push(p[0],p[1],p[2],div>.035?p[3]:nx,div>.035?p[4]:ny,div>.035?p[5]:nz,
      (p[0]+1.45)/3.43,(p[1]+2.32)/4.71,kind,part);
  }
}
function inkFace(out,poly,cut,compact){
  const dist=spatial([{pts:poly,w:0,constant:true}]),step=compact?.054:.041;
  const nx=Math.ceil(3.44/step)+1,ny=Math.ceil(4.54/step)+1,rows=[];
  for(let j=0;j<ny;j++){
    const y=-2.12+j*step,crosses=[];
    for(let k=1;k<poly.length;k++){
      const a=poly[k-1],b=poly[k];if((a[1]>y)!==(b[1]>y))crosses.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]));
    }
    crosses.sort((a,b)=>a-b);const row=[];let at=0;
    for(let i=0;i<nx;i++){
      const x=-1.44+i*step;while(at<crosses.length&&x>crosses[at])at++;
      const boundary=dist(x,y)*(at%2?1:-1);row.push({x,y,d:boundary>-.07?Math.min(boundary,cut(x,y)):boundary});
    }
    rows.push(row);
  }
  function emit(a,b,c){
    if(a.d<=0&&b.d<=0&&c.d<=0)return;
    const src=[a,b,c],p=[];
    for(let i=0;i<3;i++){
      const t=src[i],n=src[(i+1)%3];
      if(t.d>0){if(!t.v)t.v=surfacePoint(t.x,t.y);p.push(t.v);}
      if((t.d>0)!==(n.d>0)){
        const w=t.d/(t.d-n.d);p.push(surfacePoint(mix(t.x,n.x,w),mix(t.y,n.y,w)));
      }
    }
    for(let j=1;j+1<p.length;j++)tri(out,p[0],p[j],p[j+1],0,region(a.x,a.y));
  }
  for(let j=1;j<ny;j++)for(let i=1;i<nx;i++){
    const a=rows[j-1][i-1],b=rows[j-1][i],c=rows[j][i],d=rows[j][i-1];
    if((i+j)%2){emit(a,b,c);emit(a,c,d);}else{emit(a,b,d);emit(b,c,d);}
  }
}
function shoulders(out,poly,cut,compact){
  const n=poly.length-1,step=compact?2:1;
  for(let j=0;j<n;j+=step){const i=Math.min(n,j+step),a=poly[j],b=poly[i];
    const dx=b[0]-a[0],dy=b[1]-a[1],h=Math.hypot(dx,dy);if(h<.00001)continue;
    if((a[1]+b[1])*.5 < -1.755 || cut((a[0]+b[0])*.5,(a[1]+b[1])*.5)<-.012)continue;
    const nx=-dy/h,ny=dx/h,part=region(a[0],a[1]),tint=.10+.027*Math.sin(a[1]*3.52+a[0]);
    const row=(p)=>{const zz=frontZ(p[0],p[1]);return [
      [p[0],p[1],zz-.001,nx*.54,ny*.54,.842],
      [p[0]+.012*nx,p[1]+.012*ny,zz-.048,nx*.946,ny*.946,.324],
      [p[0]-nx*.026,p[1]-ny*.026,zz-tint-.052,nx*.99,ny*.99,-.14]];};
    const q=row(a),r=row(b);
    for(let k=0;k<2;k++) {tri(out,q[k],q[k+1],r[k+1],2,part);tri(out,q[k],r[k+1],r[k],2,part);}
  }
}
function ridge(out,mark,kind,compact){
  const src=mark.pts,n=src.length-1,step=compact?3:2,rows=[];
  for(let j=0;;j=Math.min(n,j+step)){
    const p=src[j],a=src[Math.max(0,j-1)],b=src[Math.min(n,j+1)],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
    const t=j/n,taper=.08+.92*Math.pow(Math.sin(t*PI),.63),w=mark.w*taper*(.89+.11*Math.sin(t*10+mark.part*21));
    const side=[-dy/len,dx/len];
    const row=[-1,0,1].map(dir=>{
      const xx=p[0]+dir*w*side[0],yy=p[1]+dir*w*side[1];
      if(kind===3){const z=-.181+.014*Math.sin(xx*1.83+yy*.72)+taper*(dir===0?.027:0);return [xx,yy,z,dir*side[0]*.39,dir*side[1]*.39,dir===0?1:.921];}
      const height=dir===0?.013+.022*taper:.004;
      return surfacePoint(xx,yy,height,dir*side[0]*.80,dir*side[1]*.80);
    });
    rows.push(row);if(j===n)break;
  }
  for(let i=1;i<rows.length;i++)for(let c=0;c<2;c++){
    const a=rows[i-1][c],b=rows[i][c],d=rows[i-1][c+1],e=rows[i][c+1];
    tri(out,a,b,e,kind,mark.part);tri(out,a,e,d,kind,mark.part);
  }
}

export function createWoodcutHand(compact=false){
  const poly=makeOutline(),drawing=makeMarks(),out=[];
  const cut=spatial(drawing.cuts);
  inkFace(out,poly,cut,compact);shoulders(out,poly,cut,compact);
  for(const stroke of drawing.ridges)ridge(out,stroke,1,compact);
  for(const print of drawing.residue)ridge(out,print,3,compact);
  const angle=-.78,c=Math.cos(angle),s=Math.sin(angle),lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
  for(let k=0;k<out.length;k+=10){
    const x=(c*out[k]-s*out[k+1])*1.055,y=s*out[k]+c*out[k+1];out[k]=x;out[k+1]=y;
    lo[0]=Math.min(lo[0],x);lo[1]=Math.min(lo[1],y);hi[0]=Math.max(hi[0],x);hi[1]=Math.max(hi[1],y);
    const nx=(c*out[k+3]-s*out[k+4])/1.055,ny=s*out[k+3]+c*out[k+4],sz=out[k+5],ln=Math.hypot(nx,ny,sz);
    out[k+3]=nx/ln;out[k+4]=ny/ln;out[k+5]=sz/ln;
  }
  const scale=Math.min(4.78/(hi[0]-lo[0]),3.54/(hi[1]-lo[1])),cx=(hi[0]+lo[0])*.5,cy=(hi[1]+lo[1])*.5;
  for(let k=0;k<out.length;k+=10){out[k]=(out[k]-cx)*scale;out[k+1]=(out[k+1]-cy)*scale;out[k+2]*=scale;}
  return new Float32Array(out);
}
