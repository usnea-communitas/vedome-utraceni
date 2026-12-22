// fa-3d.jsx — the app's two real 3D objects, drawn with plain WebGL 2 (no library):
// · the month in glass: one vessel per part of the plan. The inside of each vessel is as
//   wide as its share of the income and the liquid stands as high as what is left of it
//   (for "Future me": what was put aside), so equal areas are equal money. Depth goes
//   off by an oblique projection: the front faces are never foreshortened, whichever
//   way the object leans, and the picture cannot distort the proportions.
// · the goal trees: one tree per goal, exactly as tall against its stake as the goal
//   is full. They grow from the same data, they are not pictures of stages.
// Every view shares one hidden WebGL canvas and copies its picture into its own 2D
// canvas. Nothing is drawn while nothing moves: a view wakes on new data, a touch or
// scrolling, settles and stops. Without WebGL 2 (or on a software renderer) the
// components in fa-glass.jsx and fa-tree.jsx draw their flat versions instead.

const FA_GLASS_FS = `#version 300 es
precision highp float;
out vec4 O;
uniform vec2 uRes;       // px of the view
uniform float uScale;    // px per world unit
uniform vec2 uLean;      // oblique shift of depth (x), eye height (y)
uniform float uTime, uWiz, uHalfW, uFocus;
uniform int uAA, uN;
uniform vec4 uV[4];      // centre x, half width of the cavity, level 0..1, emptiness(1 = no liquid ever)
uniform vec4 uW[4];      // slosh tilt, ripple, pour radius, glow
uniform vec3 uCol[4];
uniform vec3 uSlab;
uniform sampler2D uBg;
uniform vec4 uBgMap;     // screen uv of this view inside the backdrop: offset, size

const float ZF=.62, ZC=-.22, HD=.33, HT=1.5, WALL=.055, BOT=.15, CT=1.40;
const float RO=.10, RC=.055;
float seed; int gA=0,gB=0;
void pick(float x){ float a=1e3,b=1e3; gA=0; gB=0; for(int i=0;i<4;i++){ if(i>=uN)break; float d=abs(x-uV[i].x)-uV[i].y; if(d<a){b=a;gB=gA;a=d;gA=i;} else if(d<b){b=d;gB=i;} } }
float rbox(vec3 p, vec3 b, float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
// rounded in plan, crisper at top and bottom
float slabbox(vec3 p, vec3 b, float r, float e){ vec2 q=abs(p.xz)-b.xz+r; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r; vec2 w=vec2(d,abs(p.y)-b.y)+e; return length(max(w,0.))+min(max(w.x,w.y),0.)-e; }
float o1(vec3 p,int i){ float hw=uV[i].y+WALL; return slabbox(p-vec3(uV[i].x,HT*.5,ZC),vec3(hw,HT*.5,HD),min(RO,hw*.8),.03); }
float sdO(vec3 p){ return min(o1(p,gA),o1(p,gB)); }
float c1(vec3 p,int i){ float hw=uV[i].y; float top=HT+.4; return slabbox(p-vec3(uV[i].x,(BOT+top)*.5,ZC),vec3(hw,(top-BOT)*.5,HD-WALL),min(RC,hw*.8),.045); }
float sdC(vec3 p){ return min(c1(p,gA),c1(p,gB)); }
int near(vec3 p){ return abs(p.x-uV[gA].x)-uV[gA].y<abs(p.x-uV[gB].x)-uV[gB].y?gA:gB; }
float surf(int i, vec3 p){ float x=p.x-uV[i].x; float l=BOT+uV[i].z*(CT-BOT); float r=uW[i].y;
  float w=uW[i].x*x + r*(.5*sin(x*9.+uTime*7.)+.35*sin(x*15.-uTime*9.+p.z*6.)+.3*cos(p.z*11.+uTime*6.));
  // meniscus: the liquid climbs the wall a little
  float e=max(-sdC(p),0.); return l+w+.022*exp(-e*38.); }
float sdL(vec3 p){ int i=near(p); if(uV[i].z<.004&&uW[i].z<.001) return 1e3; float d=(p.y-surf(i,p))*.8;
  if(uW[i].z>.001){ vec2 q=vec2(p.x-uV[i].x,p.z-ZC); d=min(d,length(q)-uW[i].z*(1.+.12*sin(p.y*9.+uTime*13.))); } return d; }
// 0 air, 1 glass, 2 liquid
int medium(vec3 p){ if(sdC(p)<0.) return sdL(p)<0.?2:0; return sdO(p)<0.?1:0; }
float nearest(vec3 p){ float c=sdC(p); float d=min(abs(sdO(p)),abs(c)); if(c<.02) d=min(d,abs(sdL(p))); return d; }
vec3 grad(vec3 p,int w){ vec2 e=vec2(.0035,0.); 
  #define F(q) (w==0?sdO(q):(w==1?sdC(q):sdL(q)))
  return normalize(vec3(F(p+e.xyy)-F(p-e.xyy),F(p+e.yxy)-F(p-e.yxy),F(p+e.yyx)-F(p-e.yyx))); }
float sq(float x){return x*x;}
float box2(vec2 p, vec2 c, vec2 b, float s){ vec2 q=abs(p-c)-b; return smoothstep(s,-s,max(q.x,q.y)); }
vec3 bgAt(vec2 uv,float lod){ vec2 e=exp2(lod)*vec2(.6/256.,.6/144.); uv=clamp(uv,.03,.97); vec3 c=textureLod(uBg,uv+e,lod).rgb+textureLod(uBg,uv-e,lod).rgb+textureLod(uBg,uv+vec2(e.x,-e.y),lod).rgb+textureLod(uBg,uv-vec2(e.x,-e.y),lod).rgb; return pow(c*.25,vec3(2.2)); }
// the room the glass reflects: a tall window left, a warm low light right, the scene around
vec3 env(vec3 d,vec3 p){
  vec2 a=vec2(atan(d.x,d.z+1e-4)/3.14159+p.x*.16-uLean.x*.5, d.y+p.y*.42); a.x+=p.y*.05;
  vec3 c=bgAt(vec2(.5+a.x*.5,.55-a.y*.4),3.5)*(uWiz>.5?1.4:1.15);
  float win=box2(a,vec2(-.30,.28),vec2(.085,.42),.03);
  win*=1.-.75*box2(a,vec2(-.30,.28),vec2(.006,.5),.006);
  win*=1.-.75*box2(a,vec2(-.30,.30),vec2(.2,.012),.01);
  c+=win*mix(vec3(3.2,3.1,2.7),vec3(.9,1.25,2.3),uWiz);
  c+=box2(a,vec2(.36,.05),vec2(.03,.30),.03)*mix(vec3(1.5,1.35,1.),vec3(3.4,1.7,.55),uWiz);
  c+=smoothstep(.75,1.,d.y)*mix(vec3(.75),vec3(.12,.16,.3),uWiz);
  return c; }
const vec3 L0=vec3(-.42,1.,-.62);
vec3 absorb(vec3 c){ return -log(clamp(c,.02,.97)); }
vec3 slabCol(vec3 p){ pick(p.x);
  vec3 base=uSlab; vec3 l=normalize(L0);
  // light through the vessels: coloured where it crosses the liquid
  vec3 T=vec3(1.); float gl=0.; float st=.13; vec3 q=p+l*(.02+st*seed);
  float pen=.035;
  for(int i=0;i<15;i++){ float o=sdO(q); if(o<.12){ float c=sdC(q); float ins=smoothstep(pen,-pen,o);
      if(c<0.){ float li=smoothstep(pen,-pen,sdL(q)); int k=near(q); T*=exp(-absorb(uCol[k])*li*st*2.1); gl+=li*st; }
      else T*=1.-.10*ins; }
    pen+=.012; q+=l*st; }
  float ao=exp(-max(sdO(p+vec3(0.,.015,0.)),0.)*9.); 
  vec3 c=base*mix(vec3(.42),vec3(1.),T)*(1.-.45*ao);
  float lum=dot(T,vec3(.33)); c+=base*T*T*gl*mix(.95,1.5,uWiz)*(1.-lum*.5);
  // light spilled by a glowing liquid
  if(uWiz>.5) for(int i=0;i<4;i++){ if(i>=uN)break; vec2 w=vec2(max(abs(p.x-uV[i].x)-uV[i].y,0.),max(abs(p.z-ZC)-HD,0.)); c+=base*uCol[i]*uV[i].z*exp(-dot(w,w)*22.)*1.5*(uV[i].w<.5?1.:0.); }
  return c; }
float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec4 shade(vec2 fc){
  vec2 u=vec2(fc.x-uRes.x*.5,fc.y)/uScale;
  vec3 d=normalize(vec3(uLean.x,-uLean.y,-1.)); vec3 p=vec3(u,ZF); p-=d*.02;
  // slab outline (rounded at the back)
  vec2 suv=uBgMap.xy+vec2(fc.x,uRes.y-fc.y)/uRes*uBgMap.zw;
  float t=0.; bool hit=false; pick(u.x+d.x/-d.z*(ZF-ZC));
  for(int i=0;i<70;i++){ float h=sdO(p); if(h<.0012){hit=true;break;} if(p.z<-.75||p.y<-.02&&h>.05) break; p+=d*max(h*.92,.0012); }
  vec4 floorC=vec4(0.);
  { float tt=-u.y/d.y; vec3 f=vec3(u,ZF)+d*tt; float bz=ZF-1.27; float rr=.26; vec2 q=vec2(abs(f.x)-uHalfW+rr,-(f.z-bz)+rr); float e=length(max(q,0.))+min(max(q.x,q.y),0.)-rr; float a=smoothstep(.5,-.5,e*uScale*uLean.y*1.6);
    if(d.y<0.&&a>0.&&!hit) floorC=vec4(slabCol(f)*mix(1.,.93,smoothstep(ZF,bz,f.z)),a); }
  if(!hit) return floorC;
  vec3 col=vec3(0.),thr=vec3(1.); int m=0; vec3 rd=d; bool out_=false; float edge=0.;
  for(int ev=0;ev<9;ev++){
    // the interface here
    float so=abs(sdO(p)),sc=abs(sdC(p)); int w=so<sc?0:1; if(sdC(p)<.003){ if(abs(sdL(p))<min(so,sc)) w=2; }
    vec3 n=grad(p,w); if(w==1) n=-n; // outward from glass
    if(dot(n,rd)>0.) n=-n;
    vec3 pn=p-n*.006; int m2=medium(pn);
    float n1=m==0?1.:(m==1?1.48:1.35), n2=m2==0?1.:(m2==1?1.48:1.35);
    if(m2!=m){
      float c1=-dot(n,rd); float f0=sq((n1-n2)/(n1+n2)); float F=f0+(1.-f0)*pow(1.-c1,5.);
      vec3 rr=reflect(rd,n); vec3 tt=refract(rd,n,n1/n2);
      bool tir=dot(tt,tt)<.01; if(tir) F=1.;
      col+=thr*F*env(rr,p)*(ev==0?1.8:.7);
      if(ev==0){ edge=pow(1.-c1,2.); }
      if(tir){ rd=rr; p+=n*.006; } else { thr*=1.-F; rd=tt; p=pn; m=m2; }
    } else p=pn;
    // travel to the next one
    float len=0.; bool end=false;
    for(int i=0;i<44;i++){ float h=nearest(p); if(h<.0016&&len>.004) break; float s=max(h*.9,.003); p+=rd*s; len+=s;
      if(p.y<=0.){ end=true; break; }
      if(m==0&&(sdO(p)>.35||p.z<-1.||p.y>HT+.3)){ end=true; break; } }
    if(m==2){ int k=near(p); vec3 c=uCol[k]; vec3 q=p-rd*len*.6;
      float lvl=surf(k,q); float up=clamp((lvl-q.y)/(CT-BOT),0.,1.);
      vec3 A=exp(-absorb(c)*len*1.9); 
      float body=1.-exp(-len*3.2);
      float lit=mix(1.32,.66,sqrt(up))*(1.+.28*smoothstep(.12,.0,lvl-q.y));
      lit*=1.+.16*(-(q.x-uV[k].x)/max(uV[k].y,.05));
      vec3 sc=c*lit;
      if(uWiz>.5){ float s=noise(q*vec3(4.,3.,4.)+vec3(0.,-uTime*.25,uTime*.1)); s=noise(q*5.+s*2.6); sc=c*(.75+1.5*s*s+.55*lit); vec3 g=q*26.+vec3(0.,-uTime*.5,0.); float sp=hash(floor(g)); sc+=step(.972,sp)*smoothstep(.34,.0,length(fract(g)-.5))*(c+.35)*6.; }
      col+=thr*sc*body; thr*=A*(1.-body*.62);
    } else if(m==1) thr*=exp(-len*mix(vec3(.34,.12,.24),vec3(.3,.25,.15),uWiz));
    if(end){ if(p.y<=.001&&abs(p.x)<uHalfW&&p.z<ZF&&p.z>ZF-1.27) col+=thr*mix(bgAt(suv,1.5),slabCol(vec3(p.x,0.,p.z)),.22); else col+=thr*bgAt(suv+vec2(rd.x-d.x,-(rd.y-d.y))*.22,1.)*1.2; thr=vec3(0.); break; }
    if(max(thr.r,max(thr.g,thr.b))<.03) break;
  }
  col+=thr*bgAt(suv,2.5);
  // a soft shoulder for the glass alone; the slab keeps the card's own colour
  vec3 h=max(col-.7,0.); return vec4(min(col,.7)+.3*(1.-exp(-h*2.2)),1.); }
void main(){
  vec4 s=vec4(0.); int n=uAA; seed=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
  for(int y=0;y<n;y++)for(int x=0;x<n;x++){ vec4 c=shade(gl_FragCoord.xy+(vec2(x,y)+.5)/float(n)-.5); c.rgb=min(c.rgb,vec3(4.)); 
    c.rgb=pow(c.rgb,vec3(1./2.2)); s+=vec4(c.rgb*c.a,c.a); seed=fract(seed+.618); }
  O=s/float(n*n); }`;

const FA_TREE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP;      // wood: grown position; leaf: corner of the leaf
layout(location=1) in vec3 aN;
layout(location=2) in vec4 aB;      // where its branch leaves the trunk, and when (0..1)
layout(location=3) in vec4 iC;      // leaf: centre, size
layout(location=4) in vec4 iD;      // leaf: direction, tint
layout(location=5) in vec3 iN;      // leaf: outward from the crown
uniform mat4 uM; uniform mat4 uLM; uniform vec4 uT; uniform vec2 uRot; uniform vec4 uG; uniform float uTime; uniform highp int uKind;
out vec3 vN; out vec3 vP; out vec4 vL; out vec4 vS; flat out float vTint;
vec3 yaw(vec3 p){ return vec3(p.x*uRot.x+p.z*uRot.y,p.y,-p.x*uRot.y+p.z*uRot.x); }
void main(){
  float g=uG.x, wind=uG.y, bloom=uG.z; float S=max(g,.1); vec3 p,n; vTint=0.; vL=vec4(0.);
  float e=aB.w<0.?1.:smoothstep(aB.w,aB.w+.24,g*1.06+.02);
  if(uKind!=1){ p=aB.xyz+(aP-aB.xyz)*e; if(aB.w<0.) p.xz*=.55+.45*g; else p=mix(aB.xyz,p,step(.001,e)); p*=S; n=aN; if(uKind==0) p+=n*.005*(1.-g); }
  else { vec3 c=(aB.xyz+(iC.xyz-aB.xyz)*e)*S; vec3 a=normalize(iD.xyz); vec3 o=normalize(iN+vec3(0.,.001,0.)); vec3 b=normalize(cross(a,o)+vec3(1e-4)); vec3 f=cross(b,a);
    float s=iC.w*e*pow(S,.36)*uG.w; s*=1.+bloom*step(.8,fract(iD.w*7.31))*.25;
    float flut=sin(uTime*3.1+iD.w*40.+c.x*9.)*wind*.5; f=normalize(f+b*flut); b=normalize(cross(a,f));
    p=c+(a*aP.y+b*aP.x+f*aP.z)*s; n=normalize(f*.42+o*.85); vTint=iD.w; vL=vec4(aP.xy,length(iC.xz)*3.,1.); }
  float bend=p.y*p.y*wind; p.x+=bend*(.055*sin(uTime*1.15+uT.x*1.7)+.018*sin(uTime*2.7+uT.x)); p.z+=bend*.02*sin(uTime*1.7+uT.x*3.);
  p=yaw(p)*uT.w+uT.xyz; vN=yaw(n); vP=p; vS=uLM*vec4(p,1.); gl_Position=uM*vec4(p,1.); }`;

const FA_TREE_FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vN; in vec3 vP; in vec4 vL; in vec4 vS; flat in float vTint; out vec4 O;
uniform vec3 uCol,uCol2; uniform vec3 uSun,uSky,uGnd; uniform vec4 uG; uniform float uWiz,uDim; uniform highp int uKind; uniform sampler2DShadow uSh; uniform vec4 uSlab; // half width, front, back, radius
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float noise(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float shadow(float b){ vec3 s=vS.xyz/vS.w*.5+.5; if(s.x<0.||s.x>1.||s.y<0.||s.y>1.) return 1.; float r=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) r+=texture(uSh,vec3(s.xy+vec2(x,y)*.0011,s.z-b)); return r/9.; }
void main(){
  vec3 n=normalize(vN); vec3 L=normalize(vec3(-.5,.78,.12)); vec3 V=normalize(vec3(-.05,.3,1.)); vec3 c; float a=1.;
  if(uKind==1){ // leaf
    vec2 q=vL.xy; float mid=1.-smoothstep(.0,.07,abs(q.x)); 
    vec3 base=mix(uCol*.72,uCol2,fract(vTint*3.7)); base*=.82+.36*fract(vTint*17.3);
    if(uG.z>.01&&fract(vTint*7.31)>.8) base=mix(base,mix(mix(uCol2,vec3(1.,.9,.86),.72),vec3(1.,.86,.45),uWiz),uG.z*.92);
    float sh=shadow(.004); float d=dot(n,L); float li=max(d*.75+.25,0.); float tr=pow(max(dot(V,-L)*.5+.5,0.),2.)*max(-d*.6+.5,0.);
    float ao=clamp(.26+vL.z*.92,0.,1.);
    c=base*(uSun*li*(.25+.75*sh)+uSky*(.55+.45*n.y)*ao+uGnd*(.5-.5*n.y)); c+=base*uCol2*uSun*tr*sh*1.3; c+=uSun*.035*pow(max(dot(n,normalize(L+V)),0.),18.)*sh; c*=1.-.1*mid;
    if(uWiz>.5) c+=base*base*(.55+1.6*step(.9,fract(vTint*5.9)));
  } else if(uKind==0){ float r=noise(vec2(atan(n.z,n.x)*4.,vP.y*22.))*.5+noise(vP.xy*46.)*.5; c=uCol*(.62+.7*r); float sh=shadow(.004); c*=uSun*max(dot(n,L)*.8+.2,0.)*(.25+.75*sh)+uSky*(.5+.5*n.y)+uGnd*.6; }
  else if(uKind==2){ // the slab: the card's own upper face
    vec2 q=vec2(abs(vP.x)-uSlab.x+uSlab.w,-(vP.z-uSlab.z)+uSlab.w); float e=length(max(q,0.))+min(max(q.x,q.y),0.)-uSlab.w; a=smoothstep(.006,-.006,e*.4); if(a<=0.) discard; c=uCol*(.52+.48*shadow(.002)); }
  else if(uKind==3){ // moss
    float m=noise(vP.xz*16.)*.5+noise(vP.xz*41.)*.3+noise(vP.xz*90.)*.2; c=mix(uCol,uCol2,m); float sh=shadow(.004); c*=uSun*max(dot(n,L)*.8+.2,0.)*(.2+.8*sh)+uSky*(.5+.5*n.y); c*=.55+.9*smoothstep(.0,.09,vP.y); }
  else { float sh=shadow(.004); c=uCol*(uSun*max(dot(n,L)*.7+.3,0.)*(.3+.7*sh)+uSky)+uSun*.5*pow(max(dot(n,normalize(L+V)),0.),40.)*uG.w; }
  c=mix(c,vec3(dot(c,vec3(.33))),uDim*.35)*(1.-uDim*.25);
  if(uKind!=2){ vec3 h=max(c-.7,0.); c=min(c,.7)+.3*(1.-exp(-h*2.)); }
  O=vec4(pow(c,vec3(1./2.2))*a,a); }`;

const FA_DEPTH_FS = `#version 300 es
precision highp float; void main(){}`;

// ── small tools ──────────────────────────────────────────────────────────
const faLin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
function faRandom(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ── the glass: widths and places, shared by the 3D view, its flat stand-in and the labels ──
const FA_GLASS = { wall: 0.055, gap: 0.05, span: 3.62, world: 4, height: 2.15, bottom: 0.15, full: 1.40 };
// parts: [{ key, share }] in any unit; → [{ key, x, hw }] in world units, cavities exactly proportional
function faGlassLayout(parts) {
  const G = FA_GLASS, n = parts.length, total = parts.reduce((s, p) => s + p.share, 0) || 1;
  const free = G.span - n * G.wall * 2 - (n - 1) * G.gap;
  let x = -G.span / 2;
  return parts.map(p => {
    const w = Math.max(free * p.share / total, 0.02);
    const out = { key: p.key, x: x + G.wall + w / 2, hw: w / 2 };
    x += w + G.wall * 2 + G.gap;
    return out;
  });
}

// ── the trees ────────────────────────────────────────────────────────────
// A tree is grown once per species: its trunk is 1 high, every branch and leaf knows
// where it leaves the trunk and at what fullness it appears.
const FA_SPECIES = {
  oak:    { trunk: 0.86, r: 0.034, lean: 0.05, n: 13, from: 0.30, to: 0.86, len: h => 0.33 * Math.sqrt(Math.max(0.12, 1 - Math.pow((h - 0.52) / 0.5, 2))), up: 0.62, sub: 4, leaf: 0.034, per: 34, ball: 0.112, slim: 0.62 },
  spruce: { trunk: 1.0, r: 0.022, lean: 0.0, n: 84, from: 0.09, to: 0.98, len: h => 0.30 * Math.pow(1.03 - h, 0.86) + 0.012, up: -0.20, sub: 0, leaf: 0.05, per: 20, ball: 0.03, slim: 0.24 },
  birch:  { trunk: 0.93, r: 0.021, lean: 0.03, n: 20, from: 0.24, to: 0.93, len: h => 0.21 * Math.sqrt(Math.max(0.1, 1 - Math.pow((h - 0.55) / 0.52, 2))), up: 1.05, sub: 3, leaf: 0.029, per: 27, ball: 0.082, slim: 0.72 },
  cherry: { trunk: 0.80, r: 0.033, lean: 0.09, n: 12, from: 0.34, to: 0.80, len: h => 0.34 * Math.sqrt(Math.max(0.16, 1 - Math.pow((h - 0.5) / 0.52, 2))), up: 0.46, sub: 4, leaf: 0.031, per: 36, ball: 0.108, slim: 0.66 },
};
const FA_SPECIES_OF = { moss: 'oak', sage: 'spruce', honey: 'birch', blush: 'cherry', clay: 'oak' };

function faGrowTree(name) {
  const S = FA_SPECIES[name], R = faRandom({ oak: 11, spruce: 23, birch: 37, cherry: 58 }[name]);
  const wood = [], idx = [], leaves = [];
  const trunkAt = h => { const t = h / S.trunk; return [S.lean * Math.sin(t * 2.6) * t, h, S.lean * 0.6 * Math.sin(t * 3.4 + 1) * t]; };
  // a tube through points [x,y,z,r]
  const tube = (pts, base, birth, sides) => {
    const start = wood.length / 10;
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d) || 1; d = d.map(v => v / l);
      const ref = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      let u = [d[1] * ref[2] - d[2] * ref[1], d[2] * ref[0] - d[0] * ref[2], d[0] * ref[1] - d[1] * ref[0]]; const ul = Math.hypot(...u) || 1; u = u.map(v => v / ul);
      const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      for (let s = 0; s < sides; s++) {
        const an = s / sides * Math.PI * 2, c = Math.cos(an), q = Math.sin(an);
        const n = [u[0] * c + v[0] * q, u[1] * c + v[1] * q, u[2] * c + v[2] * q];
        wood.push(p[0] + n[0] * p[3], p[1] + n[1] * p[3], p[2] + n[2] * p[3], ...n, ...base, birth);
      }
    });
    for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < sides; s++) {
      const a = start + i * sides + s, b = start + i * sides + (s + 1) % sides;
      idx.push(a, b, a + sides, b, b + sides, a + sides);
    }
  };
  const tp = [];
  for (let i = 0; i <= 9; i++) { const h = S.trunk * i / 9; const p = trunkAt(h); tp.push([p[0], p[1], p[2], S.r * (1 - 0.86 * i / 9) * (1 + 0.9 * Math.pow(1 - i / 9, 9))]); }
  tube(tp, [0, 0, 0], -1, 8);
  const leaf = (c, base, birth, dir, out, size) => leaves.push(c[0], c[1], c[2], size, dir[0], dir[1], dir[2], R(), out[0], out[1], out[2], base[0], base[1], base[2], birth);
  let top = 0;
  const conifer = name === 'spruce';
  for (let i = 0; i < S.n; i++) {
    const f = i / (S.n - 1), h = S.from + (S.to - S.from) * f, base = trunkAt(Math.min(h, S.trunk));
    const az = i * 2.39996 + R() * 0.5, len = S.len(h) * (0.86 + R() * 0.28);
    // the lowest branches come first; a seedling keeps two of its topmost leaves
    const birth = conifer ? (i % 3 === 0 ? -0.001 : 0.02 + 0.5 * ((i * 31) % S.n) / S.n) : (i % 3 === 0 ? -0.001 : 0.02 + 0.6 * ((i * 7) % S.n) / S.n);
    const up = S.up * (conifer ? 1 - f * 1.6 : 0.7 + 0.7 * f);
    const dir = [Math.cos(az), up, Math.sin(az)], dl = Math.hypot(...dir);
    const at = t => [base[0] + dir[0] / dl * len * t, base[1] + dir[1] / dl * len * t + (conifer ? 0.045 * t * t : 0.10 * len * t * t), base[2] + dir[2] / dl * len * t];
    const r0 = S.r * (conifer ? 0.22 : 0.44) * (1 - 0.55 * f);
    tube([0, 0.35, 0.7, 1].map(t => [...at(t), r0 * (1 - 0.8 * t)]), base, birth, conifer ? 3 : 5);
    if (conifer) {
      for (let k = 0; k < S.per; k++) {
        const t = 0.12 + 0.9 * (k + R()) / S.per, p = at(t), side = k % 2 ? 1 : -1, sp = 0.75 - 0.25 * t;
        const d = [dir[0] / dl + side * -dir[2] / dl * sp, -0.12 - R() * 0.22 + up * 0.4, dir[2] / dl + side * dir[0] / dl * sp];
        leaf([p[0], p[1], p[2]], base, birth, d, [dir[0] * 0.8, 0.62, dir[2] * 0.8], S.leaf * (0.75 + 0.5 * R()) * (0.55 + 0.45 * (1 - f)));
      }
      continue;
    }
    const tips = [at(1)];
    for (let k = 0; k < S.sub; k++) {
      const t = 0.42 + 0.5 * k / S.sub, p = at(t), a2 = az + (k % 2 ? 1 : -1) * (0.7 + R() * 0.5), l2 = len * (0.36 + R() * 0.22);
      const q = [p[0] + Math.cos(a2) * l2, p[1] + l2 * (0.35 + R() * 0.5), p[2] + Math.sin(a2) * l2];
      tube([[...p, r0 * 0.45], [...q, r0 * 0.12]], base, birth, 4);
      tips.push(q);
    }
    tips.forEach(c => {
      for (let k = 0; k < S.per; k++) {
        const y = 1 - 2 * (k + 0.5) / S.per, rr = Math.sqrt(1 - y * y), ph = k * 2.39996 + R();
        const o = [rr * Math.cos(ph), y, rr * Math.sin(ph)], q = S.ball * (0.55 + 0.5 * R());
        const pos = [c[0] + o[0] * q * 1.12, c[1] + o[1] * q * 0.8, c[2] + o[2] * q * 1.12];
        const out = [pos[0] * 1.6 + o[0] * 0.55, (pos[1] - 0.52) * 1.5 + o[1] * 0.6 + 0.12, pos[2] * 1.6 + o[2] * 0.55];
        leaf(pos, base, birth, [o[0] * 0.6 + R() - 0.5, o[1] * 0.4 - 0.35 + R() * 0.5, o[2] * 0.6 + R() - 0.5], out, S.leaf * (0.75 + 0.5 * R()));
      }
    });
  }
  // the crown's own tip carries the height: it is the part read against the stake
  for (let k = 0; k < 12; k++) { const a = k * 2.4, p = trunkAt(S.trunk); leaf([p[0] + Math.cos(a) * 0.02, S.trunk - 0.01 - 0.012 * (k % 4), p[2] + Math.sin(a) * 0.02], [0, 0, 0], -1, [Math.cos(a) * 0.75, 0.7, Math.sin(a) * 0.75], [Math.cos(a) * 0.5, 0.8, Math.sin(a) * 0.5], S.leaf * 0.95); }
  for (let i = 0; i < leaves.length; i += 15) top = Math.max(top, leaves[i + 1] + leaves[i + 3] * 0.6);
  const k = 1 / top;
  for (let i = 0; i < wood.length; i += 10) { [0, 1, 2, 6, 7, 8].forEach(j => { wood[i + j] *= k; }); }
  for (let i = 0; i < leaves.length; i += 15) { [0, 1, 2, 3, 11, 12, 13].forEach(j => { leaves[i + j] *= k; }); }
  return { wood: new Float32Array(wood), idx: new Uint16Array(idx), leaves: new Float32Array(leaves), slim: S.slim };
}

// ── the shared renderer ──────────────────────────────────────────────────
const FA3D = {
  state: 'idle',       // idle → starting → ready | off
  gl: null, canvas: null, views: new Set(), raf: 0, last: 0, slow: 0, low: false, listeners: new Set(),
  ms: null,            // what a megapixel of glass costs on this device, measured once
  frozen: false,       // too slow (or too little battery) to move: new data shows as one finished picture
  lean: { x: 0.06, tx: 0.06 }, tex: {}, trees: {},

  onState(fn) { FA3D.listeners.add(fn); return () => FA3D.listeners.delete(fn); },
  set(state) { FA3D.state = state; FA3D.listeners.forEach(fn => fn(state)); },

  start() {
    if (FA3D.state !== 'idle') return;
    const c = document.createElement('canvas');
    let gl = null;
    // a software renderer would take seconds per picture: the flat version serves it better
    // (the browser tests do draw in software; they set FA_3D_ANYWAY)
    const anyway = !!window.FA_3D_ANYWAY;
    try { gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: 'low-power', failIfMajorPerformanceCaveat: !anyway }); } catch (e) {}
    if (gl && !anyway) {
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      if (/swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))) gl = null;
    }
    if (!gl) { FA3D.set('off'); return; }
    FA3D.set('starting');
    FA3D.gl = gl; FA3D.canvas = c;
    c.addEventListener('webglcontextlost', () => { cancelAnimationFrame(FA3D.raf); FA3D.set('off'); });
    const par = gl.getExtension('KHR_parallel_shader_compile');
    const make = (vs, fs) => {
      const p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); });
      gl.linkProgram(p); return p;
    };
    const prog = {
      glass: make('#version 300 es\nvoid main(){vec2 v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,0,1);}', FA_GLASS_FS),
      tree: make(FA_TREE_VS, FA_TREE_FS), depth: make(FA_TREE_VS, FA_DEPTH_FS),
    };
    const done = () => {
      if (FA3D.state !== 'starting') return;
      for (const k in prog) if (!gl.getProgramParameter(prog[k], gl.LINK_STATUS)) { FA3D.fault = gl.getProgramInfoLog(prog[k]) || k; gl.getAttachedShaders(prog[k]).forEach(s => { FA3D.fault += gl.getShaderInfoLog(s) || ''; }); FA3D.set('off'); return; }
      const locs = p => new Proxy({}, { get: (o, n) => (n in o ? o[n] : (o[n] = gl.getUniformLocation(p, n))) });
      FA3D.prog = prog; FA3D.u = { glass: locs(prog.glass), tree: locs(prog.tree), depth: locs(prog.depth) };
      FA3D.empty = gl.createVertexArray();
      const S = FA3D.shadow = { size: 1024, tex: gl.createTexture(), fb: gl.createFramebuffer() };
      gl.bindTexture(gl.TEXTURE_2D, S.tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, S.size, S.size);
      [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
      gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, S.tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      FA3D.listen(); FA3D.set('ready'); FA3D.kick();
    };
    // the shaders compile beside the page where the browser can do that
    const wait = () => { if (Object.values(prog).every(p => gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR))) done(); else setTimeout(wait, 30); };
    if (par) wait(); else setTimeout(done, 0);
  },

  // the objects answer to the pointer, to scrolling and to the phone being tilted
  // (only where the browser gives the tilt without asking)
  listen() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const to = x => { x = Math.max(-0.17, Math.min(0.17, x)); if (Math.abs(x - FA3D.lean.tx) > 0.004) { FA3D.lean.tx = x; FA3D.kick(); } };
    window.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') to((e.clientX / window.innerWidth - 0.5) * -0.3); }, { passive: true });
    // a hand is never quite still: only a real tilt (3°) counts, and only where a frame is cheap
    window.addEventListener('deviceorientation', e => { if (e.gamma != null && Math.abs(e.gamma / 160 - FA3D.lean.tx) > 0.02 && !FA3D.low && FA3D.ms != null && FA3D.ms < 60) to(e.gamma / 160); });
    // under a fifth of the battery and not charging, the objects stop moving (where the browser says so)
    try { if (navigator.getBattery) navigator.getBattery().then(b => { const f = () => { FA3D.tired = !b.charging && b.level < 0.2; }; f(); b.addEventListener('levelchange', f); b.addEventListener('chargingchange', f); }).catch(() => {}); } catch (e) {}
    let id = 0;
    document.addEventListener('scroll', () => { clearTimeout(id); id = setTimeout(() => FA3D.refresh(), 140); }, { capture: true, passive: true });
    window.addEventListener('resize', () => FA3D.refresh());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) FA3D.refresh(); });
  },
  refresh() { FA3D.views.forEach(v => { v.dirty = true; }); FA3D.kick(); },

  // the backdrop at a middling size, for what the glass shows and mirrors
  backdrop(src) {
    const gl = FA3D.gl, hit = FA3D.tex[src];
    if (hit) return hit;
    const t = FA3D.tex[src] = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([70, 82, 58, 255]));
    // the 2 kB preview first, so that the glass never waits for the picture as plain green
    let best = 0;
    [src.replace(/(-m|-s)?\.webp$/, '-s.webp'), src].forEach((file, rank) => {
      const im = new Image();
      im.onload = () => {
        if (FA3D.state !== 'ready' || rank < best) return;
        best = rank;
        gl.bindTexture(gl.TEXTURE_2D, t);
        const c = document.createElement('canvas'); c.width = 1024; c.height = 576;
        c.getContext('2d').drawImage(im, 0, 0, 1024, 576);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
        gl.generateMipmap(gl.TEXTURE_2D);
        [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
        FA3D.views.forEach(v => { v.dirty = true; }); FA3D.kick();
      };
      im.src = file;
    });
    return t;
  },

  add(view) {
    view.dirty = true; view.visible = true;
    FA3D.views.add(view);
    if (window.IntersectionObserver) { view.io = new IntersectionObserver(es => { view.visible = es[es.length - 1].isIntersecting; if (view.visible) { view.dirty = true; FA3D.kick(); } }, { rootMargin: '60px' }); view.io.observe(view.canvas); }
    FA3D.kick();
    return () => { FA3D.views.delete(view); if (view.io) view.io.disconnect(); };
  },
  kick() { if (!FA3D.raf && FA3D.state === 'ready' && FA3D.views.size) { FA3D.last = 0; FA3D.raf = requestAnimationFrame(FA3D.frame); } },

  frame(now) {
    FA3D.raf = 0;
    if (FA3D.state !== 'ready' || document.hidden) return;
    const gap = FA3D.last ? now - FA3D.last : 16; FA3D.last = now;
    // a phone that cannot keep up draws the moving picture smaller; the settled one stays sharp
    if (gap > 34 && gap < 400) { if (++FA3D.slow > 10) FA3D.low = true; } else FA3D.slow = Math.max(0, FA3D.slow - 1);
    FA3D.learn(gap);
    const dt = Math.min(gap, 48) / 1000, l = FA3D.lean, dx = l.tx - l.x;
    const leaning = Math.abs(dx) > 0.0015;
    const frozen = FA3D.frozen || FA3D.tired;
    if (leaning && frozen) l.x = l.tx; else if (leaning) { const d = dx * Math.min(1, dt * 5); l.x += d; FA3D.views.forEach(v => { if (v.tip && !v.still) v.tip(d); }); }
    let more = false;
    FA3D.views.forEach(v => {
      if (!v.visible) return;
      const step = v.step(frozen ? 60 : dt, frozen), moving = !!step || (leaning && !v.still && !frozen);
      if (!moving && !v.dirty) return;
      // a breeze is slow: half the frames do
      if (step === 'breeze' && !leaning && now - (v.at || 0) < 30) { more = true; return; }
      v.at = now;
      if (FA3D.draw(v, moving)) { v.dirty = moving; more = true; } else v.dirty = false;
    });
    if (more) FA3D.raf = requestAnimationFrame(FA3D.frame);
  },

  // A few small pictures of the real glass tell what this device can do: the first warms the
  // shader up, the others are timed. Too slow to move: one finished picture per change.
  // Too slow even for that: the flat version.
  weigh(v, w, h) {
    if (window.FA_3D_ANYWAY === true) { FA3D.ms = 10; return true; }
    const gl = FA3D.gl, c = FA3D.canvas, px = new Uint8Array(4);
    const time = n => {
      const k = Math.min(1, Math.sqrt(n / (w * h))), sw = Math.round(w * k), sh = Math.round(h * k);
      if (c.width < sw || c.height < sh) { c.width = Math.max(c.width, sw); c.height = Math.max(c.height, sh); }
      const t = performance.now();
      v.render(gl, sw, sh, 1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return Math.max(1, performance.now() - t) / (sw * sh / 1e6);
    };
    time(6e4); FA3D.ms = time(6e4);
    // a quick device spends most of a small picture waiting: a larger one tells it better
    if (FA3D.ms < 150) FA3D.ms = Math.min(FA3D.ms, time(4e5));
    const full = FA3D.ms * w * h / 1e6;
    if (full * 0.36 > 700) { FA3D.set('off'); return false; }
    FA3D.frozen = full * 0.145 > 45;
    return true;
  },

  // An idle graphics card measures slower than it runs. While the glass moves smoothly the
  // estimate comes down, to a quarter at most; one late frame puts it up again for good.
  learn(gap) {
    if (!FA3D.ran || !FA3D.ms || gap >= 400) return;
    FA3D.ran = false;
    if (FA3D.least == null) FA3D.least = FA3D.ms / 4;
    if (gap > 26) FA3D.least = FA3D.ms = FA3D.ms * 1.25; else if (gap < 20) FA3D.ms = Math.max(FA3D.least, FA3D.ms * 0.96);
  },

  draw(v, moving) {
    const box = v.canvas, cw = box.clientWidth, ch = box.clientHeight;
    if (!cw || !ch) return false;
    const ratio = Math.min(window.devicePixelRatio || 1, 2) * (v.zoom || 1);
    const w = Math.round(cw * ratio), h = Math.round(ch * ratio), glass = v.mini === undefined, mpx = w * h / 1e6;
    if (glass && FA3D.ms == null && !FA3D.weigh(v, w, h)) return false;
    // the glass gets 11 ms while it moves and 90 ms for the picture that stays; a slower
    // device draws fewer pixels, never a different proportion
    const q = !glass ? (moving && FA3D.low ? 0.6 : 1)
      : moving ? Math.max(0.38, Math.min(FA3D.low ? 0.6 : 1, Math.sqrt(0.9 / mpx), Math.sqrt(11 / (FA3D.ms * mpx))))
        : Math.max(0.6, Math.min(1, Math.sqrt(90 / (FA3D.ms * mpx))));
    if (glass && moving) FA3D.ran = true;
    if (box.width !== w || box.height !== h) { box.width = w; box.height = h; }
    const rw = Math.round(w * q), rh = Math.round(h * q), c = FA3D.canvas, gl = FA3D.gl;
    if (c.width < rw || c.height < rh) { c.width = Math.max(c.width, rw); c.height = Math.max(c.height, rh); }
    const t0 = glass || v.drawn || window.FA_3D_ANYWAY ? 0 : performance.now();
    v.render(gl, rw, rh, !moving && glass && mpx <= 0.64 && FA3D.ms * mpx * 4 <= 70 ? 2 : 1);
    // a first tree that needs half a second goes flat
    if (t0) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); if (performance.now() - t0 > 500) { FA3D.set('off'); return false; } }
    const g = box.getContext('2d');
    g.clearRect(0, 0, w, h);
    g.drawImage(c, 0, c.height - rh, rw, rh, 0, 0, w, h);
    if (!v.drawn) { v.drawn = true; if (v.onDrawn) v.onDrawn(); }
    return true;
  },
};

// ── the glass view ───────────────────────────────────────────────────────
// Its levels outlive the component: from the Overview to the Plan and back, or from one
// month to another, the same object fills and empties instead of appearing anew.
const FA_GLASS_NOW = new Map(); // key → { x, hw, level, tilt, … }

function faGlassView(canvas, still, own) {
  const NOW = own ? new Map() : FA_GLASS_NOW;
  const view = {
    canvas, still, parts: [], colors: {}, wiz: false, slab: '#fbf7ee', time: 0, zoom: 1,
    set(p) {
      Object.assign(view, p);
      const seen = new Set();
      faGlassLayout(view.parts).forEach((l, i) => {
        const p2 = view.parts[i]; seen.add(l.key);
        let s = NOW.get(l.key);
        if (!s) { s = { x: l.x, hw: l.hw, level: still || own ? p2.level : 0, v: 0, tilt: 0, tv: 0, rip: 0, pour: 0 }; NOW.set(l.key, s); }
        s.tx = l.x; s.thw = l.hw; s.to = p2.level;
        if (still) { s.x = l.x; s.hw = l.hw; s.level = p2.level; }
      });
      [...NOW.keys()].forEach(k => { if (!seen.has(k)) NOW.delete(k); });
      view.dirty = true; FA3D.kick();
    },
    // the vessels lean one way, the liquid stays behind
    tip(d) { NOW.forEach(s => { s.tv -= d * 9; }); },
    step(dt, frozen) {
      let on = false;
      if (frozen) { NOW.forEach(s => { s.x = s.tx; s.hw = s.thw; s.level = s.to; s.v = s.tilt = s.tv = s.rip = s.pour = 0; }); return false; }
      NOW.forEach(s => {
        const ease = 1 - Math.exp(-dt * 7);
        s.x += (s.tx - s.x) * ease; s.hw += (s.thw - s.hw) * ease;
        const d = s.to - s.level, rate = Math.sign(d) * Math.min(Math.abs(d) * 3.4 + 0.02, 1.5);
        if (Math.abs(d) > 0.0015) { s.level += Math.abs(rate * dt) > Math.abs(d) ? d : rate * dt; s.rip = Math.max(s.rip, Math.min(0.045, Math.abs(rate) * 0.09)); s.tv += rate * dt * 0.8 * Math.sin(view.time * 9); on = true; } else s.level = s.to;
        const pour = d > 0.02 ? Math.min(0.055, s.hw * 0.5) : 0; s.pour += (pour - s.pour) * Math.min(1, dt * 9); if (s.pour < 0.003) s.pour = 0;
        s.tv += (-s.tilt * 95 - s.tv * 3.4) * dt; s.tilt = Math.max(-0.35, Math.min(0.35, s.tilt + s.tv * dt));
        s.rip *= Math.exp(-dt * 1.5);
        if (Math.abs(s.tilt) + Math.abs(s.tv) * 0.1 > 0.003 || s.rip > 0.0012 || Math.abs(s.tx - s.x) + Math.abs(s.thw - s.hw) > 0.002 || s.pour) on = true;
        else { s.tilt = s.tv = s.rip = 0; s.x = s.tx; s.hw = s.thw; }
      });
      if (on) view.time += dt;
      return on;
    },
    // aa: samples along a pixel's side
    render(gl, w, h, aa) {
      const u = FA3D.u.glass, V = [], W = [], C = [];
      view.parts.forEach(p => { const s = NOW.get(p.key); V.push(s.x, s.hw, s.level, p.key === 'free' ? 1 : 0); W.push(s.tilt / Math.max(s.hw * 1.6, 0.4), s.rip, s.pour, 0); C.push(...faLin(view.colors[p.key] || '#c8c8c8')); });
      while (V.length < 16) V.push(0); while (W.length < 16) W.push(0); while (C.length < 12) C.push(0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      gl.useProgram(FA3D.prog.glass); gl.bindVertexArray(FA3D.empty);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, FA3D.backdrop(window.faSceneSrc(view.wiz)));
      gl.uniform1i(u.uBg, 0); gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uScale, w / FA_GLASS.world);
      gl.uniform2f(u.uLean, still ? 0.06 : FA3D.lean.x, 0.34); gl.uniform1f(u.uTime, view.time); gl.uniform1f(u.uWiz, view.wiz ? 1 : 0);
      gl.uniform1f(u.uHalfW, FA_GLASS.world / 2); gl.uniform1i(u.uAA, aa); gl.uniform1i(u.uN, view.parts.length);
      gl.uniform4fv(u.uV, V); gl.uniform4fv(u.uW, W); gl.uniform3fv(u.uCol, C); gl.uniform3fv(u.uSlab, faLin(view.slab));
      const m = window.faSceneMap(view.canvas);
      gl.uniform4f(u.uBgMap, m[0], m[1], m[2], m[3]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
  return view;
}

// ── the trees view ───────────────────────────────────────────────────────
const FA_TREES_NOW = new Map(); // goal id → fullness shown last

function faTreeBuffers(name) {
  const hit = FA3D.trees[name];
  if (hit) return hit;
  const gl = FA3D.gl, t = name === 'ground' ? faGround() : faGrowTree(name);
  const buf = (type, data) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, gl.STATIC_DRAW); return b; };
  const wood = gl.createVertexArray(); gl.bindVertexArray(wood);
  buf(gl.ARRAY_BUFFER, t.wood);
  [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); });
  buf(gl.ELEMENT_ARRAY_BUFFER, t.idx);
  const leaf = gl.createVertexArray(); gl.bindVertexArray(leaf);
  // a leaf: a folded blade of six triangles
  const s = t.slim, L = [0, -0.15, 0, -s * 0.42, 0.22, 0.12, 0, 0.3, 0, s * 0.42, 0.22, 0.12, -s * 0.36, 0.62, 0.08, 0, 0.66, -0.02, s * 0.36, 0.62, 0.08, 0, 1.05, -0.1];
  buf(gl.ARRAY_BUFFER, new Float32Array(L)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
  buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 5, 4, 2, 3, 5, 3, 6, 5, 4, 5, 7, 5, 6, 7]));
  buf(gl.ARRAY_BUFFER, t.leaves);
  [[3, 4, 0], [4, 4, 16], [5, 3, 32], [2, 4, 44]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 60, o); gl.vertexAttribDivisor(i, 1); });
  gl.bindVertexArray(null);
  return (FA3D.trees[name] = { wood, leaf, count: t.idx.length, leaves: t.leaves.length / 15, parts: t.parts });
}

// the bed of moss, the card's upper face, the stake: one buffer, drawn in ranges
function faGround() {
  const R = faRandom(5), wood = [], idx = [], leaves = [], parts = {};
  const NX = 90, NZ = 22, hx = 1.9, z0 = -0.62, z1 = 0.40;
  const height = (x, z) => {
    const ex = (hx - Math.abs(x)) / 0.22, ez = Math.min(z - z0, z1 - z) / 0.2;
    const e = Math.max(0, Math.min(1, Math.min(ex, ez) + 0.14 * Math.sin(x * 9 + 2) + 0.1 * Math.sin(x * 23)));
    return Math.sqrt(e) * (0.075 + 0.016 * Math.sin(x * 4.1 + 1) + 0.012 * Math.sin(x * 11 + z * 9) + 0.012 * Math.sin(z * 17 - x * 6)) - 0.012;
  };
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = -hx + 2 * hx * i / NX, z = z0 + (z1 - z0) * j / NZ, e = 0.02;
    const n = [height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)], l = Math.hypot(...n);
    wood.push(x, height(x, z), z, n[0] / l, n[1] / l, n[2] / l, 0, 0, 0, -1);
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i; idx.push(a, a + NX + 1, a + 1, a + 1, a + NX + 1, a + NX + 2); }
  parts.moss = [0, idx.length];
  let v = wood.length / 10, o = idx.length;
  [[-2.1, -0.7], [2.1, -0.7], [-2.1, 0.62], [2.1, 0.62]].forEach(([x, z]) => wood.push(x, 0, z, 0, 1, 0, 0, 0, 0, -1));
  idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); parts.slab = [o, 6];
  // stake: a lath 1 high with a knob on top; the notches stand at quarters
  v = wood.length / 10; o = idx.length;
  const ring = (y, r) => { for (let s = 0; s < 8; s++) { const a = s / 8 * Math.PI * 2; wood.push(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a), 0.15, Math.sin(a), 0, 0, 0, -1); } };
  const prof = [[0, 0.0062]]; [0.25, 0.5, 0.75].forEach(q => prof.push([q - 0.006, 0.0062], [q - 0.0055, 0.0125], [q + 0.0055, 0.0125], [q + 0.006, 0.0062])); prof.push([0.985, 0.0062], [0.987, 0.0115], [1.0, 0.0145], [1.013, 0.0115], [1.02, 0.0]);
  prof.forEach(p => ring(p[0], p[1]));
  for (let i = 0; i < prof.length - 1; i++) for (let s = 0; s < 8; s++) { const a = v + i * 8 + s, b = v + i * 8 + (s + 1) % 8; idx.push(a, a + 8, b, b, a + 8, b + 8); }
  parts.stake = [o, idx.length - o];
  for (let i = 0; i < 1700; i++) {
    const x = (R() * 2 - 1) * (hx - 0.05), z = z0 + 0.04 + (z1 - z0 - 0.06) * R(), y = height(x, z);
    if (y < 0.012) continue;
    const a = R() * 6.28;
    leaves.push(x, y - 0.006, z, 0.026 + 0.03 * R() * R() + (R() > 0.985 ? 0.05 : 0), Math.cos(a) * 0.55, 0.9, Math.sin(a) * 0.55, R(), Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3 + 0.2, 0, 0, 0, -1);
  }
  return { wood: new Float32Array(wood), idx: new Uint16Array(idx), leaves: new Float32Array(leaves), slim: 0.34, parts };
}

// trees stand side by side, alternately a little nearer and farther
function faTreePlaces(n, size) {
  const step = Math.min(1.25, 3.5 / Math.max(n, 1)), h = 2 * size * (n > 3 ? Math.max(0.62, 1.12 - n * 0.075) : 1);
  return Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * step, z: i % 2 ? -0.24 : 0.04, h }));
}

function faTreesView(canvas, still, mini) {
  const view = {
    // alone in its small frame a tree has no stake to be read against, so a new one starts as a sapling
    canvas, still, mini, goals: [], pal: null, slab: '#fbf7ee', time: 2, wind: still ? 0 : 1, calm: 0, height: 2.6, world: 4, sel: null, zoom: mini ? 1.35 : 1,
    set(p) {
      Object.assign(view, p);
      view.goals.forEach(g => {
        const k = (mini ? 'm' : '') + g.id;
        if (!FA_TREES_NOW.has(k)) FA_TREES_NOW.set(k, { now: still || mini ? g.fill : 0, to: g.fill });
        const s = FA_TREES_NOW.get(k); s.to = g.fill; if (still) s.now = g.fill;
      });
      view.wake();
    },
    wake() { view.calm = 0; view.dirty = true; FA3D.kick(); },
    step(dt, frozen) {
      let on = false;
      if (frozen) { view.goals.forEach(g => { const s = FA_TREES_NOW.get((mini ? 'm' : '') + g.id); s.now = s.to; }); view.wind = 0; return false; }
      view.goals.forEach(g => { const s = FA_TREES_NOW.get((mini ? 'm' : '') + g.id), d = s.to - s.now; if (Math.abs(d) > 0.001) { const r = Math.min(Math.abs(d) * 2.1 + 0.03, 0.7) * dt; s.now += Math.sign(d) * Math.min(r, Math.abs(d)); on = true; view.calm = Math.min(view.calm, 2); } else s.now = s.to; });
      if (still) return on;
      view.calm += dt;
      // a breeze that dies down: a few seconds of sway, then the forest stands still and costs nothing
      const w = Math.max(0, Math.min(1, view.calm / 0.8)) * Math.max(0, Math.min(1, ((FA3D.low ? 3 : 9) - view.calm) / (FA3D.low ? 1.5 : 4)));
      view.wind = w * w * (3 - 2 * w); view.time += dt * (0.35 + 0.65 * view.wind);
      return on || (view.wind > 0.001 ? 'breeze' : false);
    },
    render(gl, w, h) {
      const P = view.pal, sx = 2 * w / (view.world * w), W = view.world, H = W * h / w, zf = mini ? 0.5 : 0.62, lx = still || mini ? 0.05 : FA3D.lean.x, ly = 0.34;
      const y0 = mini ? 0.02 : 0;
      // oblique projection, column by column: x and y keep their scale at every depth
      const M = [2 / W, 0, 0, 0, 0, 2 / H, 0, 0, -lx * 2 / W, -ly * 2 / H, -0.25, 0, lx * zf * 2 / W, (ly * zf - y0) * 2 / H - 1, 0, 1];
      // light: an orthographic camera looking along the sun
      const l = [-0.5, 0.78, 0.12], ll = Math.hypot(...l), f = l.map(v => v / ll), r0 = [f[2], 0, -f[0]], rl = Math.hypot(...r0), r = r0.map(v => v / rl), up = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
      const s = mini ? 1 / 0.95 : 1 / 2.35, c = [0, mini ? 0.5 : 0.7, -0.1], dt3 = a => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
      const LM = [r[0] * s, up[0] * s, -f[0] * 0.3, 0, r[1] * s, up[1] * s, -f[1] * 0.3, 0, r[2] * s, up[2] * s, -f[2] * 0.3, 0, -dt3(r) * s, -dt3(up) * s, dt3(f) * 0.3, 1];
      const places = mini ? [{ x: 0, z: 0, h: 1 }] : faTreePlaces(view.goals.length, view.size || 1), ground = faTreeBuffers('ground');
      const trees = view.goals.map((g, i) => ({ g, p: places[i], b: faTreeBuffers(FA_SPECIES_OF[g.accent] || 'oak'), fill: Math.max(FA_TREES_NOW.get((mini ? 'm' : '') + g.id).now, mini ? 0.24 : 0), col: P[g.accent] || P.moss }));
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE);
      const pass = (u, shade) => {
        gl.uniformMatrix4fv(u.uLM, false, LM); gl.uniform1f(u.uTime, view.time);
        const kind = (k, a, b) => { gl.uniform1i(u.uKind, k); if (shade) { gl.uniform3fv(u.uCol, faLin(a)); gl.uniform3fv(u.uCol2, faLin(b || a)); } };
        trees.forEach(({ g, p, b, fill, col }) => {
          const rot = (g.id % 97) * 0.7 + p.x; gl.uniform2f(u.uRot, Math.cos(rot), Math.sin(rot)); gl.uniform4f(u.uT, p.x, mini ? 0.045 : 0.09, p.z, p.h);
          if (shade) gl.uniform1f(u.uDim, view.sel != null && view.sel !== g.id ? 1 : 0);
          gl.uniform4f(u.uG, fill, view.wind, fill >= 0.995 ? 1 : 0, mini ? 1.5 : 1.16);
          // the vertex shader tells wood (0) from leaves (1); in the depth pass too
          gl.bindVertexArray(b.wood); kind(0, P.bark); gl.drawElements(gl.TRIANGLES, b.count, gl.UNSIGNED_SHORT, 0);
          gl.bindVertexArray(b.leaf); kind(1, col[0], col[1]); gl.drawElementsInstanced(gl.TRIANGLES, 24, gl.UNSIGNED_SHORT, 0, b.leaves);
        });
        if (shade) gl.uniform1f(u.uDim, 0);
        gl.uniform2f(u.uRot, 1, 0);
        return kind;
      };
      const parts = ground.parts, stake = (u, kind) => {
        gl.bindVertexArray(ground.wood);
        trees.forEach(({ p }) => { gl.uniform4f(u.uT, p.x + 0.27 * p.h, 0.09, p.z - 0.03, p.h); gl.uniform4f(u.uG, 1, 0, 0, 1); if (kind) { gl.uniform1i(u.uKind, 0); gl.uniform1i(u.uKind, 4); gl.uniform3fv(u.uCol, faLin(P.stake)); } else gl.uniform1i(u.uKind, 0); gl.drawElements(gl.TRIANGLES, parts.stake[1], gl.UNSIGNED_SHORT, parts.stake[0] * 2); });
      };
      gl.bindFramebuffer(gl.FRAMEBUFFER, FA3D.shadow.fb); gl.viewport(0, 0, FA3D.shadow.size, FA3D.shadow.size); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
      gl.useProgram(FA3D.prog.depth); gl.uniformMatrix4fv(FA3D.u.depth.uM, false, LM);
      pass(FA3D.u.depth, false); if (!mini) stake(FA3D.u.depth, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.SCISSOR_TEST);
      const u = FA3D.u.tree;
      gl.useProgram(FA3D.prog.tree); gl.uniformMatrix4fv(u.uM, false, M);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, FA3D.shadow.tex); gl.uniform1i(u.uSh, 1);
      gl.uniform3fv(u.uSun, P.sun); gl.uniform3fv(u.uSky, P.sky); gl.uniform3fv(u.uGnd, P.gnd); gl.uniform1f(u.uWiz, P.wiz); gl.uniform4f(u.uSlab, 2, 0.62, -0.65, 0.26);
      if (!mini) {
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform2f(u.uRot, 1, 0); gl.uniform1f(u.uDim, 0); gl.uniform4f(u.uT, 0, 0, 0, 1); gl.uniform4f(u.uG, 1, 0, 0, 0); gl.uniform1f(u.uTime, view.time);
        gl.uniformMatrix4fv(u.uLM, false, LM);
        gl.bindVertexArray(ground.wood); gl.uniform1i(u.uKind, 2); gl.uniform3fv(u.uCol, faLin(view.slab)); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, parts.slab[0] * 2);
        gl.disable(gl.BLEND);
        gl.uniform1i(u.uKind, 3); gl.uniform3fv(u.uCol, faLin(P.moss0)); gl.uniform3fv(u.uCol2, faLin(P.moss1)); gl.drawElements(gl.TRIANGLES, parts.moss[1], gl.UNSIGNED_SHORT, 0);
        gl.uniform4f(u.uG, 1, 0, 0, 1); gl.bindVertexArray(ground.leaf); gl.uniform1i(u.uKind, 1); gl.uniform3fv(u.uCol, faLin(P.moss1)); gl.uniform3fv(u.uCol2, faLin(P.moss2)); gl.drawElementsInstanced(gl.TRIANGLES, 24, gl.UNSIGNED_SHORT, 0, ground.leaves);
      }
      pass(u, true); if (!mini) stake(u, true);
      gl.bindVertexArray(null);
    },
  };
  return view;
}

// leaves (dark, light), wood, moss and light of the two worlds
const FA_TREE_LIGHT = {
  forest: { wiz: 0, sun: [2.5, 2.25, 1.7], sky: [0.50, 0.58, 0.50], gnd: [0.16, 0.18, 0.09], bark: '#7d6a50', stake: '#8f7a55', moss0: '#2f3a1c', moss1: '#55652f', moss2: '#84904c',
    moss: ['#4c6e36', '#8fae55'], sage: ['#3f6449', '#7f9f72'], honey: ['#b88623', '#efc75a'], blush: ['#8b6180', '#cba3bf'], clay: ['#99502f', '#d18a5c'] },
  wizard: { wiz: 1, sun: [1.5, 1.35, 1.35], sky: [0.30, 0.38, 0.66], gnd: [0.20, 0.13, 0.06], bark: '#5d4a3a', stake: '#a98a4c', moss0: '#173328', moss1: '#2c5a44', moss2: '#4f8a62',
    moss: ['#1f7a58', '#5fc795'], sage: ['#2c5f94', '#74aede'], honey: ['#b98414', '#f6ca58'], blush: ['#7d4382', '#c987c8'], clay: ['#9c3c27', '#e08055'] },
};

Object.assign(window, { FA3D, FA_GLASS, faGlassLayout, faGlassView, faTreePlaces, faTreesView, FA_TREE_LIGHT });
