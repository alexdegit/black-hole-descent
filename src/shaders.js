import { NOISE } from './common.js';
const BASE = /* glsl */`precision highp float; varying vec2 v; uniform float uT,uAs,uFov,uSeed; uniform vec3 uRo; uniform mat3 uCam; uniform vec2 uR; ${NOISE}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f3(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 stars(vec3 d,float blur){ vec3 c=vec3(0.); for(int k=0;k<3;k++){ float S=38.+float(k)*46.; vec3 p=d*S; vec3 i=floor(p); float h=h31(i+float(k)*17.+uSeed); if(h>.955){ vec3 o=vec3(h31(i+3.1),h31(i+5.7),h31(i+9.3))*.6+.2; float r=length(p-i-o); float b=pow(fract(h*917.),5.)*2.6+.16; vec3 tc=mix(vec3(1.,.72,.5),vec3(.62,.78,1.),fract(h*331.)); c+=tc*b*exp(-r*r*(60.+float(k)*-14.)); } } return c; }
vec3 sky(vec3 d){ vec3 c=stars(d,0.); float bd=dot(d,normalize(vec3(.35,.86,-.36))); float m=exp(-bd*bd*9.); float n=f3(d*3.2+uSeed), n2=f3(d*7.5+3.+uSeed); float dust=smoothstep(.42,.72,n2); vec3 mw=mix(vec3(.10,.13,.26),vec3(.46,.30,.22),smoothstep(.3,.75,n))*m*(.12+.75*smoothstep(.36,.75,n)); mw*=1.-dust*.8; mw+=vec3(.05,.02,.07)*smoothstep(.5,.8,f3(d*1.7+11.+uSeed)); return c+mw*.5; }
vec3 ray(){ vec2 p=v*vec2(uAs,1.)*uFov; return uCam*normalize(vec3(p,-1.)); }`;
export const VERT = `varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }`;
export const HOLE = BASE + /* glsl */`
uniform float uBri;
float pv(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=mod(i.y,per),b=mod(i.y+1.,per); return mix(mix(h21(vec2(i.x,a)),h21(vec2(i.x+1.,a)),f.x),mix(h21(vec2(i.x,b)),h21(vec2(i.x+1.,b)),f.x),f.y); }
float swirl(float r,float ph,float t){ float w=2.6/pow(r,1.5); float a=(ph+w*t)/6.28318; float s=0.; s+=pv(vec2(r*3.2,a*9.+90.),9.)*.46; s+=pv(vec2(r*8.5+5.,a*18.+180.),18.)*.28; s+=pv(vec2(r*21.+9.,a*30.+300.),30.)*.17; s+=pv(vec2(r*52.,a*44.+440.),44.)*.09; return s; }
vec4 disk(vec3 p,vec3 rd){ float r=length(p.xz); float R0=2.55,R1=11.5; if(r<R0||r>R1) return vec4(0.); float ph=atan(p.z,p.x);
  float P=14.,t=uT*1.25; float a=fract(t/P),b=fract(t/P+.5); float w=abs(a*2.-1.); float n=mix(swirl(r,ph,a*P+floor(t/P)*3.7),swirl(r,ph,b*P+floor(t/P+.5)*3.7+50.),w);
  float x=(r-R0)/(R1-R0); float den=smoothstep(0.,.05,x)*pow(1.-x,1.35); float str=smoothstep(.30,.74,n+.10*(1.-x));
  float vel=sqrt(.5/(r-1.)); vec3 tg=normalize(vec3(p.z,0.,-p.x)); float g=sqrt(max(1.-1.5/r,.02))/(1.+vel*dot(tg,rd)); g=clamp(g,.3,1.9);
  float T=pow(R0/r,.78)*g; vec3 col=mix(vec3(.55,.085,.012),vec3(1.,.40,.10),smoothstep(.16,.52,T)); col=mix(col,vec3(1.,.80,.52),smoothstep(.45,.95,T)); col=mix(col,vec3(.80,.90,1.15),smoothstep(1.0,1.55,T));
  float e=pow(T,2.1)*pow(g,1.7)*6.5; return vec4(col*e*(.10+1.15*str)*den, clamp(den*(.25+1.1*str),0.,.94)); }
void main(){ vec3 p=uRo,d=ray(); vec3 hv=cross(p,d); float h2=dot(hv,hv); vec3 col=vec3(0.); float tr=1.; bool cap=false; float glow=0.;
  float jit=h21(gl_FragCoord.xy+fract(uT)*61.);
  if(length(p)<1.02) cap=true; else for(int i=0;i<190;i++){ float r2=dot(p,p),r=sqrt(r2); if(r<1.){ cap=true; break; } if(r>34.&&dot(p,d)>0.) break;
    float dt=clamp((r-.92)*.17,.018,1.3); if(i==0) dt*=jit; float ay=abs(p.y); if(r<13.&&ay<1.2) dt=min(dt,max(ay*.55,.06)+.05);
    vec3 a=-1.5*h2*p/(r2*r2*r); vec3 np=p+d*dt+a*dt*dt*.5; d=d+a*dt; 
    if(p.y*np.y<0.){ float k=p.y/(p.y-np.y); vec3 q=mix(p,np,k); vec4 c=disk(q,normalize(d)); col+=tr*c.rgb; tr*=1.-c.a; if(tr<.02) break; }
    float rr=length(p.xz); glow+=dt*exp(-ay*5.5)*smoothstep(2.4,3.4,rr)*exp(-(rr-3.)*.42)*tr; p=np; }
  if(!cap) col+=tr*sky(normalize(d)); col+=vec3(1.,.42,.14)*glow*.085; gl_FragColor=vec4(col*uBri,1.); }`;
export const TUNNEL = BASE + /* glsl */`
uniform float uZ,uBri; mat2 r2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
// 狭缝扫描：几层嵌套的隧道壁，每根光丝是一条被拉长的“时刻”
float pl(vec2 p,float k){ p=abs(p); return pow(pow(p.x,k)+pow(p.y,k),1./k); }
void main(){ vec2 sc=v*vec2(uAs,1.); sc+=vec2(sin(uZ*.11),cos(uZ*.083))*.16; sc=r2(uZ*.02+sin(uZ*.05)*.3)*sc; vec3 col=vec3(0.); float ce=length(sc);
  float kk=mix(2.,7.,.5+.5*sin(uZ*.045+1.2)); float q=pl(sc,kk); float ang=atan(sc.y,sc.x)/6.28318+.5;
  for(int k=0;k<6;k++){ float R=.34+float(k)*.42+float(k*k)*.10; float z=R/max(q,.004); float zz=z*2.2+uZ*(1.1+.12*float(k)); float tw=z*(.012+.006*float(k))*(mod(float(k),2.)*2.-1.); float a=fract(ang+tw+float(k)*.137);
    float N=90.+float(k)*56.; float x=a*N; float id=floor(x); float h=h11(id+float(k)*91.), h2=h11(id*1.7+float(k)*37.+5.); float px=N/(6.28318*ce)*(2./uR.y)*1.4; float ln=smoothstep(.16+px,.16-px*.3,abs(fract(x)-.5))*min(1.,.55/px);
    float L=5.+h*16.; float ph=fract(zz/L+h2*13.); float seg=smoothstep(0.,.02,ph)*pow(1.-ph,2.6)*step(.66,h2); float fine=.65+.35*sin(zz*(9.+h*22.));
    vec3 c=h<.5?mix(vec3(1.,.26,.04),vec3(1.,.58,.20),h*2.):mix(vec3(.08,.26,1.),vec3(.42,.70,1.),h*2.-1.); c=mix(c,vec3(1.,.95,.88),step(.93,h));
    float far=exp(-z*.10)*smoothstep(.0,.5,z*.8); col+=c*ln*seg*fine*far*(1.5+2.2*h*h)*(1.-float(k)*.06); 
    float ring=fract(zz/13.+float(k)*.31); col+=c*smoothstep(.985,1.,ring)*far*.22*smoothstep(0.,.3,vn(vec2(a*40.,floor(zz/13.)))-.35); }
  col+=vec3(.80,.89,1.)*(exp(-ce*ce*420.)*2.2+.0035/(.006+ce*ce)); gl_FragColor=vec4(col*uBri,1.); }`;
export const GALAXY = BASE + /* glsl */`
uniform float uBri;
float arm(vec2 p,out float r){ r=length(p); float a=atan(p.y,p.x)-uT*.035; float s=a*2.-log(r+.12)*5.2; return .5+.5*cos(s); }
void main(){ vec3 o=uRo,d=ray(); vec3 col=sky(d); float t0=(.55-o.y)/d.y,t1=(-.55-o.y)/d.y; if(t0>t1){float q=t0;t0=t1;t1=q;} t0=max(t0,0.); t1=min(t1,40.);
  if(t1>t0){ float n=26.; float dt=(t1-t0)/n; float t=t0+dt*h21(gl_FragCoord.xy); vec3 acc=vec3(0.); float tr=1.; for(int i=0;i<26;i++){ vec3 p=o+d*t; float r; float am=arm(p.xz,r); if(r<10.){ float th=.10+.30*exp(-r*.9); float vz=exp(-p.y*p.y/(th*th)); float a=-uT*.035+0.; mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a)); vec2 q=m*p.xz; float n1=fbm(q*1.5+4.),n2=fbm(q*4.3+9.); float dn=pow(am,1.8)*exp(-r*.34)*smoothstep(.22,.75,n1+.15)*2.4+exp(-r*r*1.5)*4.; float dust=smoothstep(.45,.72,n2)*pow(.5+.5*cos((atan(q.y,q.x))*2.-log(r+.12)*5.2+1.1),2.)*exp(-r*.25);
      vec3 c=mix(vec3(1.,.74,.46),vec3(.42,.60,1.15),smoothstep(.3,3.2,r)); c=mix(c,vec3(1.2,.32,.52),smoothstep(.66,.8,n2)*step(.8,r)*.75); acc+=tr*c*dn*1.5*smoothstep(8.5,4.5,r)*vz*min(dt,.5); tr*=exp(-(dust*3.2+dn*.12)*vz*dt); } t+=dt; } col=col*tr+acc; vec3 hp=o+d*(-o.y/d.y); float hr; float ha=arm(hp.xz,hr); float a2=-uT*.035; vec2 hq=mat2(cos(a2),sin(a2),-sin(a2),cos(a2))*hp.xz; for(int k=0;k<3;k++){ float S=9.+float(k)*9.; vec2 ci=floor(hq*S); float hs=h21(ci+float(k)*31.); vec2 of=h22(ci)*.6+.2; float rr=length(hq*S-ci-of); col+=step(.80,hs)*exp(-rr*rr*(26.-float(k)*5.))*pow(fract(hs*71.),4.)*(.12+pow(ha,1.6))*smoothstep(8.5,3.5,hr)*mix(vec3(1.,.8,.6),vec3(.65,.8,1.3),fract(hs*313.))*2.6*tr; } }
  gl_FragColor=vec4(col*uBri,1.); }`;
export const POST = /* glsl */`precision highp float; varying vec2 v; uniform sampler2D t,b1,b2,b3; uniform vec2 uR; uniform float uT,uAb,uFlash,uSq,uFade; uniform vec3 uPulse; ${NOISE}
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 uv=v*.5+.5; vec2 c=uv-.5; float as=uR.x/uR.y; vec2 q=(uv-uPulse.xy)*vec2(as,1.); float l=length(q); float w=exp(-pow((l-uPulse.z)*9.,2.))*exp(-uPulse.z*1.4)*step(.001,uPulse.z); uv-=normalize(q+1e-5)/vec2(as,1.)*w*.045*sin((l-uPulse.z)*38.);
  uv=.5+(uv-.5)*(1.+uSq*(dot(c,c)*2.2-.2))/(1.+uSq*.9); vec2 o=c*uAb*dot(c,c); vec3 col=vec3(texture2D(t,uv+o).r,texture2D(t,uv).g,texture2D(t,uv-o).b);
  vec3 bl=texture2D(b1,uv).rgb*.34+texture2D(b2,uv).rgb*.30+texture2D(b3,uv).rgb*.26; float an=0.; col+=bl*.62; col=mix(col,vec3(3.,2.8,2.6),uFlash); col=aces(col*.92); col=pow(col,vec3(1./2.2)); col*=1.-dot(c,c)*.75; col+=(h21(gl_FragCoord.xy+fract(uT)*77.)-.5)*.028; gl_FragColor=vec4(col*uFade,1.); }`;
export const BLUR = /* glsl */`precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 uD; uniform float uTh; void main(){ vec2 uv=v*.5+.5; vec3 s=vec3(0.); float W=0.; for(int i=-7;i<=7;i++){ float w=exp(-float(i*i)/18.); vec3 c=texture2D(t,uv+uD*float(i)).rgb; c=min(c,vec3(9.)); if(uTh>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uTh*.5,uTh*1.6,l); } s+=c*w; W+=w; } gl_FragColor=vec4(s/W,1.); }`;
