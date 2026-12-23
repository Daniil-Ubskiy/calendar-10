// Лепестки и трёхмерный цветок из одобренного дизайна.
const $=i=>document.getElementById(i);
export const calm=matchMedia('(prefers-reduced-motion: reduce)');
const pc=$('petals'),px=pc.getContext('2d');let drops=[],raining=false,fade=false;
export const settle=()=>{fade=true};
export function rain(n){if(calm.matches)return;const W=pc.clientWidth;fade=false;
  for(let i=0;i<n;i++)drops.push({x:Math.random()*W*1.1,y:-30-Math.random()*pc.clientHeight*.7,s:9+Math.random()*13,o:1,v:95+Math.random()*70,a:Math.random()*6,w:.6+Math.random()*1.1,f:Math.random()*6,c:['#fbc9c1','#ffd9c4','#f4aeae','#fff1e8'][i%4]});
  if(!raining){raining=true;last=0;requestAnimationFrame(fall)}}
let last=0;
function fall(t){const D=Math.min(devicePixelRatio||1,2),W=pc.clientWidth,H=pc.clientHeight,dt=last?Math.min((t-last)/1000,.05):0;last=t;
  if(pc.width!==Math.round(W*D)||pc.height!==Math.round(H*D)){pc.width=Math.round(W*D);pc.height=Math.round(H*D)}
  px.setTransform(D,0,0,D,0,0);px.clearRect(0,0,W,H);
  if(fade)drops.forEach(p=>p.o-=dt*2.5);drops=drops.filter(p=>p.y<H+40&&p.o>0);
  for(const p of drops){p.y+=p.v*dt;p.a+=p.w*dt;p.f+=1.500*dt;p.x+=Math.sin(p.a*1.300)*26*dt-6*dt;
    px.save();px.translate(p.x,p.y);px.rotate(p.a);px.scale(.3+.7*Math.abs(Math.cos(p.f)),1);px.globalAlpha=p.o;px.fillStyle=p.c;
    px.beginPath();px.moveTo(0,p.s);px.bezierCurveTo(-p.s*1.100,p.s*.2,-p.s*.8,-p.s,-p.s*.1,-p.s*.78);px.bezierCurveTo(p.s*.8,-p.s*1.100,p.s*1.100,p.s*.2,0,p.s);px.fill();px.restore()}
  if(drops.length)requestAnimationFrame(fall);else raining=false}

export const flower={goal:.2,now:0,rate:1.5,sleep:false,spin:0,drag:0};
const VS=`attribute vec2 a;attribute vec4 p;uniform float B,T,S;uniform vec2 R;varying vec3 N,P;varying vec3 q;
const float PI=3.14159265;
vec3 petal(vec2 c){float u=c.x,v=c.y,t=p.y,sd=p.w;
 float o=smoothstep(0.,1.,clamp(B*1.75-(1.-t)*.75,0.,1.));
 float a0=mix(.62+.35*t,mix(.55,1.62,t),o)+sin(sd*9.)*.07;
 float k=mix(-1.25-.35*t,mix(-1.05,-.78,t),o);
 k+=sin(T*.7+sd*6.)*.018;
 float L=p.z*mix(.74,1.,o)*(1.-.07*exp(-u*u*14.)-.05*u*u);
 float r=L*(cos(a0)-cos(a0+k*v))/k,y=L*(sin(a0+k*v)-sin(a0))/k;
 float e=smoothstep(.62,1.,v);
 r+=e*e*.13*o*(.4+t);y-=e*e*.10*o*t;
 float w=p.z*mix(.50,.60,t)*pow(v,.55)*sqrt(max(1.-pow(v,7.)*.86,0.));
 float x=u*w,C=mix(.30+.14*t,.42+.75*t,o);
 float ed=u*u*u*u;
 float ru=(sin(u*6.+sd*20.)*.5+sin(u*11.+sd*31.+v*3.)*.3)*.055*e+ed*v*.05*sin(v*9.+sd*13.);
 float ta=C*sin(x/C),ra=r+.03+.05*t-C*(1.-cos(x/C))+ru*o;
 y+=ru*.7+ed*.04*o;
 float f=p.x;
 return vec3(ra*cos(f)-ta*sin(f),y-.30-.10*t,ra*sin(f)+ta*cos(f));}
void main(){vec3 A=petal(a);float h=.012;
 vec3 du=petal(a+vec2(h,0.))-petal(a-vec2(h,0.)),dv=petal(vec2(a.x,min(a.y+h,1.)))-petal(vec2(a.x,max(a.y-h,.002)));
 vec3 n=normalize(cross(dv,du));
 float cs=cos(S),sn=sin(S);mat3 Y=mat3(cs,0.,-sn,0.,1.,0.,sn,0.,cs);
 float g=R.x,cx=cos(g),sx=sin(g);mat3 X=mat3(1.,0.,0.,0.,cx,sx,0.,-sx,cx);
 mat3 M=X*Y;P=M*A;N=M*n;q=vec3(a,p.y);
 float z=4.6-P.z;gl_Position=vec4(P.x*2.8,(P.y+R.y)*2.8,z*z*.0+(z-3.)/3.*z-0.,z);}`;
const FS=`precision highp float;varying vec3 N,P,q;uniform float B;
void main(){vec3 V=normalize(vec3(0.,0.,4.6)-P),n=normalize(N);if(dot(n,V)<0.)n=-n;
 vec3 L=normalize(vec3(-.45,.85,.55));
 float d=dot(n,L),w=clamp((d+.55)/1.55,0.,1.),v=q.y,t=q.z;
 vec3 deep=mix(vec3(.90,.42,.40),vec3(.96,.58,.50),t),mid=mix(vec3(.985,.69,.65),vec3(1.,.80,.72),t),tip=mix(vec3(1.,.86,.81),vec3(1.,.945,.905),t);
 vec3 c=mix(deep,mid,smoothstep(.05,.55,v));c=mix(c,tip,smoothstep(.45,.98,v));
 float vein=sin(q.x*46.+sin(v*7.)*1.500)*.5+.5;c*=1.-.022*vein*smoothstep(.1,.5,v)*(1.-smoothstep(.8,1.,v));
 float ao=mix(.62,1.,smoothstep(.0,.8,v));
 vec3 sh=vec3(.93,.66,.64),li=vec3(1.04,1.02,1.);
 vec3 o=c*mix(sh,li,w)*mix(vec3(ao,ao*.92,ao*.92),vec3(1.),.35);
 o+=vec3(1.,.55,.42)*pow(clamp(-d,0.,1.),1.500)*.14*v;
 float f=pow(1.-abs(dot(n,V)),3.);o+=vec3(1.,.90,.86)*f*.16*v;
 float s=pow(max(dot(n,normalize(L+V)),0.),22.);o+=vec3(1.,.97,.94)*s*.07;
 gl_FragColor=vec4(min(o,1.),1.);}`;
export const cv=$('flower'),shot=document.createElement('canvas');
const gl=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true});
// Если WebGL нет или айфон его отобрал, вместо живого цветка показываем снимок.
const still=new Image();still.src='flower.webp';
let live=0;
flower.snap=()=>{shot.width=shot.height=620;if(still.naturalWidth)shot.getContext('2d').drawImage(still,0,0,620,620)};
const snapStill=flower.snap;
if(gl){
  setup();
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();live++;cv.classList.add('still');flower.snap=snapStill});
  cv.addEventListener('webglcontextrestored',()=>{cv.classList.remove('still');setup()});
}else cv.classList.add('still');
function setup(){const mine=++live;
  const pr=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(h));gl.attachShader(pr,h)}
  gl.linkProgram(pr);gl.useProgram(pr);
  const NP=44,U=20,V=20,vd=[],id=[];
  for(let i=0;i<NP;i++){const t=Math.pow(i/(NP-1),.85),f=i*2.399963,l=.42+.72*t,sd=(i*.61803)%1,o=vd.length/6;
    for(let y=0;y<=V;y++)for(let x=0;x<=U;x++){vd.push(x/U*2-1,Math.max(.002,y/V),f,t,l,sd);
      if(x<U&&y<V){const k=o+y*(U+1)+x;id.push(k,k+1,k+U+1,k+1,k+U+2,k+U+1)}}}
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vd),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(id),gl.STATIC_DRAW);
  const la=gl.getAttribLocation(pr,'a'),lp=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(la);gl.enableVertexAttribArray(lp);
  gl.vertexAttribPointer(la,2,gl.FLOAT,false,24,0);gl.vertexAttribPointer(lp,4,gl.FLOAT,false,24,8);
  const u={};for(const k of['B','T','S','R'])u[k]=gl.getUniformLocation(pr,k);
  gl.enable(gl.DEPTH_TEST);let pt=0;
  const draw=t=>{if(mine!==live)return;requestAnimationFrame(draw);if(flower.sleep||document.hidden){pt=t;return}
    const dt=Math.min((t-pt)/1000,.05);pt=t;
    flower.now+=(flower.goal-flower.now)*(calm.matches?1:1-Math.exp(-dt*flower.rate));
    flower.spin+=(calm.matches?0:.11*dt)+flower.drag;flower.drag*=.94;
    const s=Math.round(cv.clientWidth*Math.min(devicePixelRatio||1,2));if(cv.width!==s)cv.width=cv.height=s;
    paintGL(t)};
  const paintGL=t=>{const s=cv.width;
    gl.viewport(0,0,s,s);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(u.B,flower.now);gl.uniform1f(u.T,calm.matches?0:t/1000);gl.uniform1f(u.S,flower.spin);gl.uniform2f(u.R,.50+.42*flower.now,-.12+.12*flower.now);
    gl.drawElements(gl.TRIANGLES,id.length,gl.UNSIGNED_SHORT,0)};
  flower.snap=()=>{paintGL(performance.now());shot.width=shot.height=cv.width;shot.getContext('2d').drawImage(cv,0,0)};
  requestAnimationFrame(draw);
}
