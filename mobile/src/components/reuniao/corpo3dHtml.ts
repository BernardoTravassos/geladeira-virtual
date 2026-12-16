import { CORPO_3D_DADOS } from "./corpo3dDados";

/**
 * O desenho 3D do corpo, dentro de uma WebView (WebGL puro, sem bibliotecas e sem
 * internet). O corpo é o modelo humano do MakeHuman (CC0, ver corpo3dDados.ts):
 * a forma sai da soma de morfismos (sexo, gordura, músculo e cada região).
 *
 * App → página: corpo({formas, sel, marcas, mapa, pele, cabelo, auto, giro, editavel}) e giro(graus).
 * Página → app: {t:"toque", regiao} · {t:"giro", g} · {t:"solto", g} · {t:"erro"} · {t:"pronto"}
 */
const ESTILO = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<style>html,body{margin:0;height:100%;overflow:hidden;background:
radial-gradient(ellipse 75% 55% at 50% 40%,#1a4a4d 0%,rgba(26,74,77,0) 100%),
linear-gradient(180deg,#07222a 0%,#0c3138 68%,#124048 80%,#0b2c33 100%)}
canvas{display:block;width:100%;height:100%;touch-action:none}</style></head><body><canvas id="c"></canvas>`;

const PROGRAMA = String.raw`
"use strict";
var IDS=["cabeca","ombros","peito","costas","bracos","abdomen","quadril","gluteos","coxas","pernas"];
function enviar(m){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(m))}
function falhar(e){enviar({t:"erro"});throw new Error(e)}

/* ── dados ── */
function bytes(s){var b=atob(s),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
function u16(s){return new Uint16Array(bytes(s).buffer)}
function i16(s){return new Int16Array(bytes(s).buffer)}
var N=D.n,BASE=i16(D.base),BRACO=bytes(D.braco),PERNA=bytes(D.perna),ALVOS={},ATTR={};
for(var k in D.alvos)ALVOS[k]={i:u16(D.alvos[k].i),d:i16(D.alvos[k].d)};
for(var s in D.attr)ATTR[s]={reg:bytes(D.attr[s].reg),rep:i16(D.attr[s].rep),ao:bytes(D.attr[s].ao)};
function malha(m){return {p:u16(m.p),uv:u16(m.uv),t:u16(m.t),refs:m.refs,esc:m.esc}}
var CORPO=malha(D.corpo),PECAS={};for(var q in D.pecas)PECAS[q]=malha(D.pecas[q]);
/* triângulos do corpo por vértice de posição, para normais sem emenda */
var TRI=new Uint16Array(CORPO.t.length);for(var i=0;i<TRI.length;i++)TRI[i]=CORPO.p[CORPO.t[i]];

/* ── forma → morfismos ── */
function lim(v,a,b){return v<a?a:v>b?b:v}
function somar(P,nome,w){if(!w)return;var a=ALVOS[nome];if(!a)return;var e=w/D.escala,I=a.i,d=a.d;
  for(var i=0;i<I.length;i++){var o=I[i]*3;P[o]+=d[i*3]*e;P[o+1]+=d[i*3+1]*e;P[o+2]+=d[i*3+2]*e}}
var ESCURO=[0,0,0.25,0.75,1];
function moldar(f,pele){
  var P=new Float32Array(N*3);for(var i=0;i<N*3;i++)P[i]=BASE[i]/1000;
  var g=f.g,m=f.m;
  var gt=(g.abdomen*2+g.quadril+g.coxas+g.peito+g.costas+g.bracos)/7,mt=(m.abdomen+m.peito+m.costas+m.bracos*1.5+m.coxas*1.5+m.ombros)/7;
  var W=lim(gt*0.95,-1,1.35),U=lim(mt*0.85,-1,1.15);
  var wm=[Math.max(0,-U),1-Math.abs(U),Math.max(0,U)],ww=[Math.max(0,-W),1-Math.abs(W),Math.max(0,W)];
  [["m",f.sexo],["f",1-f.sexo]].forEach(function(sx){
    var s=sx[0],w=sx[1];if(w<=0)return;
    somar(P,s+"_c",w*(1-ESCURO[pele]));somar(P,s+"_a",w*ESCURO[pele]);
    if(s==="f")somar(P,"mamilo",w);
    for(var a=0;a<3;a++)for(var b=0;b<3;b++)somar(P,s+"_"+a+b,w*wm[a]*ww[b]);
  });
  function par(nome,v){v=lim(v,-1.4,1.7);if(Math.abs(v)>0.01)somar(P,nome+(v>0?"+":"-"),Math.abs(v))}
  function rg(r){return g[r]-gt} function rm(r){return m[r]-mt}
  par("cintura",rg("abdomen")*0.9+Math.max(g.abdomen,0)*0.45+f.cintura*5);
  par("barriga",Math.max(g.abdomen,0)*0.26+Math.max(rg("abdomen"),0)*0.25);
  par("tonus",(rm("abdomen")-rg("abdomen"))*0.6);
  par("quadrilC",rg("quadril")*0.8);par("quadrilL",f.quadril*5);
  par("ombrosL",f.ombros*4);par("vshape",f.ombros*2.5+rm("costas")*0.3);
  par("peitoC",rg("peito")*0.5);par("peitoM",rm("peito")*0.9+Math.max(mt,0)*0.2);
  par("costasM",rm("costas")+Math.max(mt,0)*0.2);
  par("gluteos",rg("gluteos")*0.8+rm("gluteos")*0.6);
  par("coxaC",rg("coxas")*0.8);par("coxaM",rm("coxas")*0.9);par("coxaG",rg("coxas")*0.5);
  par("pantC",rg("pernas")*0.8+rm("pernas")*0.3);par("pantM",rm("pernas")*0.9);
  par("bracoC",rg("bracos")*0.8);par("bracoM",rm("bracos")*0.9);par("bracoG",rg("bracos")*0.5);
  par("ombroM",rm("ombros")+Math.max(mt,0)*0.2);
  par("pescoco",rg("cabeca")*0.7);
  par("pernasH",f.pernas*16);
  return P;
}

/* braços ao lado do corpo (o modelo original os tem abertos) */
function posar(P,gordura){
  var lados=[["l-shoulder","l-hand"],["r-shoulder","r-hand"]].map(function(n){
    return n.map(function(k){var c=[0,0,0],J=D.juntas[k];J.forEach(function(v){for(var a=0;a<3;a++)c[a]+=P[v*3+a]/J.length});return c})});
  var alvo=0.14+Math.max(0,gordura)*0.11;
  lados.forEach(function(l){var o=l[0],h=l[1];l.lado=h[0]>0?1:-1;l.teta=Math.atan2(Math.abs(h[0]-o[0]),o[1]-h[1])-alvo});
  var Q=new Float32Array(P);
  for(var v=0;v<N;v++){var w=BRACO[v]/255;if(!w)continue;
    var x=P[v*3],l=(x>0)===(lados[0].lado>0)?lados[0]:lados[1],o=l[0];
    var t=-l.lado*l.teta*w,c=Math.cos(t),sn=Math.sin(t),dx=x-o[0],dy=P[v*3+1]-o[1];
    Q[v*3]=o[0]+dx*c-dy*sn;Q[v*3+1]=o[1]+dx*sn+dy*c}
  /* antebraços para o lado do corpo, não para a frente (o cotovelo do modelo é dobrado) */
  lados.forEach(function(l){var o=l[0],h=l[1],dy=o[1]-h[1],dx=Math.abs(h[0]-o[0]);l.frente=Math.atan2(h[2]-o[2],Math.hypot(dx,dy))-0.07});
  for(var v=0;v<N;v++){var w=BRACO[v]/255;if(!w)continue;
    var l=(P[v*3]>0)===(lados[0].lado>0)?lados[0]:lados[1],o=l[0];
    var y=Q[v*3+1]-o[1],z=Q[v*3+2]-o[2];
    /* quanto mais longe do ombro, mais corrige: é no antebraço que o braço dobra */
    var longe=Math.max(0,Math.min(1,-y/3.2)),a=l.frente*w*(0.35+1.25*longe),c=Math.cos(a),sn=Math.sin(a);
    Q[v*3+1]=o[1]+y*c-z*sn;Q[v*3+2]=o[2]+y*sn+z*c}
  var quadris=["l-upper-leg","r-upper-leg"].map(function(k){var c=[0,0,0],J=D.juntas[k];J.forEach(function(v){for(var a=0;a<3;a++)c[a]+=P[v*3+a]/J.length});return c});
  var fecha=Math.max(0.012,0.055-Math.max(0,gordura)*0.03);
  for(var v=0;v<N;v++){var w=PERNA[v]/255;if(!w)continue;
    var o=(P[v*3]>0)===(quadris[0][0]>0)?quadris[0]:quadris[1],t=-(o[0]>0?1:-1)*fecha*w,c=Math.cos(t),sn=Math.sin(t),dx=Q[v*3]-o[0],dy=Q[v*3+1]-o[1];
    Q[v*3]=o[0]+dx*c-dy*sn;Q[v*3+1]=o[1]+dx*sn+dy*c}
  return Q;
}
function normais(P,T,n){
  var nor=new Float32Array(n*3);
  for(var i=0;i<T.length;i+=3){var a=T[i]*3,b=T[i+1]*3,c=T[i+2]*3;
    var ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];
    var x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
    nor[a]+=x;nor[a+1]+=y;nor[a+2]+=z;nor[b]+=x;nor[b+1]+=y;nor[b+2]+=z;nor[c]+=x;nor[c+1]+=y;nor[c+2]+=z}
  for(var j=0;j<n*3;j+=3){var l=Math.sqrt(nor[j]*nor[j]+nor[j+1]*nor[j+1]+nor[j+2]*nor[j+2])||1;nor[j]/=l;nor[j+1]/=l;nor[j+2]/=l}
  return nor;
}

/* ── WebGL ── */
var cv=document.getElementById("c"),gl=cv.getContext("webgl",{alpha:true,antialias:true,stencil:true,premultipliedAlpha:true,preserveDrawingBuffer:true});
if(!gl)falhar("sem WebGL");
var CAM="uniform float giro,f,asp,centro;const float P_=0.11,DIST=4.0;"+
"vec3 gira(vec3 v){float c=cos(giro),s=sin(giro);return vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c);}"+
"vec4 proj(vec3 q){q.y-=centro;float c=cos(P_),s=sin(P_);q=vec3(q.x,q.y*c-q.z*s,q.y*s+q.z*c);float z=q.z-DIST;"+
"return vec4(q.x*f/asp,q.y*f,(-z*1.05-0.205*4.0)*1.0,-z);}";
/* campo com sinal (em fração da altura): positivo = coberto. r = (x, y, z, peso do braço) em repouso. */
var ROUPA="float roupa(vec4 r,float mulher){float x=abs(r.x),h=r.y,w=r.w;"+
"float fundo=mix(0.425,0.437,mulher),cintura=mix(0.585,0.578,mulher);"+
"float s=min(min(h-fundo,cintura-h),(0.2-w)*0.2);"+
"if(mulher<0.5)return s;"+
"float frente=smoothstep(-0.01,0.01,r.z);"+
"float decote=0.787+2.2*min(x,0.052)*min(x,0.052)-max(0.0,x-0.063)*0.9,costas=0.772+0.05*(1.0-smoothstep(0.0,0.05,x));"+
"float cima=mix(costas,decote,frente);float corpoTop=min(min(h-0.690,cima-h),0.088-x);"+
"float centro=mix(0.030,0.052,frente),larg=0.011;float alca=min(min(larg-abs(x-centro),h-0.76),0.850-h);"+
"float t=min(max(corpoTop,alca),(0.3-w)*0.2);return max(s,t);}";
var VS="attribute vec3 p,n;attribute vec2 uv;attribute vec4 aux,rep;uniform mediump float mulher;"+CAM+ROUPA+
"varying vec3 vn,vp;varying vec2 vuv;varying float vreg,vao;varying vec4 vrep;"+
"void main(){vec3 pos=p+n*0.0022*smoothstep(-0.006,0.002,roupa(rep,mulher));vrep=rep;"+
"vec3 q=gira(pos);vn=gira(n);vp=q;vuv=uv;vreg=aux.x*255.0;vao=aux.z;gl_Position=proj(q);}";
var LUZ="vec3 lin(vec3 c){return pow(c,vec3(2.2));}"+
"vec3 luz(vec3 alb,vec3 N,vec3 V,float ao,float brilho,float dur,float sss){"+
"vec3 K=normalize(vec3(-0.55,0.55,0.62)),F=normalize(vec3(0.75,0.15,0.55));"+
"float nk=dot(N,K);float dk=clamp((nk+0.25)/1.25,0.0,1.0);dk*=dk*1.15;"+
"vec3 c=alb*(vec3(1.55,1.42,1.3)*dk+vec3(0.20,0.26,0.32)*clamp(dot(N,F)*0.8+0.2,0.0,1.0));"+
"c+=alb*mix(vec3(0.07,0.11,0.12),vec3(0.36,0.33,0.31),N.y*0.5+0.5);"+
"c+=alb*vec3(0.55,0.12,0.05)*sss*smoothstep(0.55,0.0,abs(nk-0.05));c*=ao;"+
"float fr=pow(1.0-clamp(dot(N,V),0.0,1.0),3.5);"+
"c+=vec3(0.10,0.34,0.36)*fr*(0.35+0.65*clamp(dot(N,vec3(0.9,0.2,-0.2)),0.0,1.0))*ao*0.9;"+
"c+=vec3(0.45,0.36,0.30)*fr*clamp(dot(N,vec3(-0.8,0.3,0.0)),0.0,1.0)*0.35;"+
"c+=vec3(1.0,0.95,0.9)*pow(max(dot(N,normalize(K+V)),0.0),dur)*brilho*ao;return c;}"+
"vec3 saida(vec3 c){c=c*(1.0+c/3.2)/(1.0+c);return pow(c,vec3(1.0/2.2));}";
var FS="precision highp float;varying vec3 vn,vp;varying vec2 vuv;varying float vreg,vao;varying vec4 vrep;"+
"uniform mediump float mulher;uniform sampler2D t0,t1;uniform float escuro,brilhoPele;uniform vec3 tom,cores[10];uniform float forca[10];"+ROUPA+LUZ+
"void main(){vec3 N=normalize(vn);vec3 V=normalize(vec3(0.0,0.0,4.0)-vp);"+
"vec3 alb=lin(mix(texture2D(t0,vuv).rgb,texture2D(t1,vuv).rgb,escuro))*tom;"+
"float d=roupa(vrep,mulher),pano=smoothstep(-0.0009,0.0009,d);"+
"vec3 tecido=vec3(0.016,0.028,0.058);float barra=1.0-smoothstep(0.0045,0.006,d);tecido=mix(tecido,tecido*1.75,barra);"+
"tecido*=0.94+0.06*sin(vp.y*2600.0)*sin((vp.x+vp.z)*2600.0);"+
"vec3 cp=luz(alb,N,V,vao,brilhoPele,26.0,0.32),ct=luz(tecido,N,V,vao,0.11,14.0,0.0);"+
"vec3 c=mix(cp,ct,pano);"+
"int r=int(vreg+0.5);for(int i=0;i<10;i++){if(i==r&&forca[i]>0.0)c=mix(c,cores[i]*(0.35+0.65*max(dot(N,V),0.0)),forca[i]);}"+
"gl_FragColor=vec4(saida(c),1.0);}";
var FS_PECA="precision highp float;varying vec3 vn,vp;varying vec2 vuv;"+
"uniform sampler2D t0;uniform float corte,modo;"+LUZ+
"void main(){vec4 t=texture2D(t0,vuv);vec3 N=normalize(vn);if(!gl_FrontFacing)N=-N;vec3 V=normalize(vec3(0.0,0.0,4.0)-vp);"+
"if(corte>0.0?t.a<corte:(t.a>=0.6||t.a<0.04))discard;vec3 c;"+
"if(modo<0.5){float l=dot(t.rgb,vec3(0.33));vec3 alb=vec3(0.020,0.011,0.007)+vec3(0.10,0.058,0.034)*l*l;c=luz(alb,N,V,1.0,0.07,18.0,0.0);}"+
"else if(modo<1.5){c=luz(lin(t.rgb),N,V,0.8,0.25,60.0,0.0);}"+
"else{c=vec3(0.012,0.008,0.006);}"+
"float a=corte>0.0?1.0:t.a;gl_FragColor=vec4(saida(c)*a,a);}";
var VS_SOMBRA="attribute vec3 p;attribute vec2 uv;"+CAM+"uniform mediump float plano;varying vec2 vuv;"+
"void main(){vec3 q=gira(p);if(plano>0.5)q=vec3(q.x+q.y*0.42,0.001,q.z-q.y*0.55);vuv=uv;gl_Position=proj(q);}";
var FS_SOMBRA="precision mediump float;uniform float plano;varying vec2 vuv;"+
"void main(){float a=plano>0.5?0.16:0.5*smoothstep(1.0,0.0,length(vuv));gl_FragColor=vec4(0.0,0.02,0.03,a);}";
function sh(t,src){var s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))falhar(gl.getShaderInfoLog(s));return s}
function programa(v,f){var p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));
  ["p","n","uv","aux","rep"].forEach(function(a,i){gl.bindAttribLocation(p,i,a)});gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))falhar(gl.getProgramInfoLog(p));
  var u={};return {p:p,u:function(n){return n in u?u[n]:(u[n]=gl.getUniformLocation(p,n))}}}
var PG=programa(VS,FS),PP=programa(VS,FS_PECA),PS=programa(VS_SOMBRA,FS_SOMBRA);

var TEX={},faltam=0;
Object.keys(D.tex).forEach(function(k){faltam++;var im=new Image();im.onload=function(){
  var t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
  var pot=(im.width&(im.width-1))===0;
  if(pot){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}
  else{gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)}
  TEX[k]=t;faltam--;sujo=true};im.onerror=function(){falhar("textura")};im.src=D.tex[k]});

function buf(b,dados,alvo){b=b||gl.createBuffer();alvo=alvo||gl.ARRAY_BUFFER;gl.bindBuffer(alvo,b);gl.bufferData(alvo,dados,gl.STATIC_DRAW);return b}
function uvf(uv){var f=new Float32Array(uv.length);for(var i=0;i<uv.length;i++)f[i]=uv[i]/65535;return f}
var UV={},IDX={};
function fixos(nome,m){if(!UV[nome]){UV[nome]=buf(null,uvf(m.uv));IDX[nome]=buf(null,m.t,gl.ELEMENT_ARRAY_BUFFER)}}
/* posições e normais de um conjunto de vértices de desenho */
function gravar(o,nome,m,P,nor,aux){
  var n=m.p.length,pos=new Float32Array(n*3),nn=new Float32Array(n*3),a=new Uint8Array(n*4),rep=new Float32Array(n*4);
  for(var i=0;i<n;i++){var v=m.p[i];for(var c=0;c<3;c++){pos[i*3+c]=P[v*3+c];nn[i*3+c]=nor[v*3+c]}
    if(aux){a[i*4]=aux.reg[v];a[i*4+2]=aux.ao[v];for(var k=0;k<3;k++)rep[i*4+k]=aux.rep[v*3+k]/30000;rep[i*4+3]=BRACO[v]/255}else{a[i*4+2]=255}}
  var b=o[nome]||(o[nome]={});b.p=buf(b.p,pos);b.n=buf(b.n,nn);b.a=buf(b.a,a);b.r=buf(b.r,rep);fixos(nome,m);
}

var est=null,atual=[],alvo=[],corpos=[],angulo=0.35,zoom=1,centro=0.5,sujo=true,remoto=null,arrastando=false,ultimoGiro=0;
function penteado(f){return est.cabelo==="curto"||est.cabelo==="medio"||est.cabelo==="longo"?est.cabelo:null}
function subir(i){
  var f=atual[i],gord=(f.g.abdomen+f.g.quadril+f.g.coxas)/3;
  var P=moldar(f,est.pele),Q=posar(P,gord),sexo=f.sexo>=0.5?"m":"f";
  var chao=1e9,topo=-1e9;for(var k=0;k<CORPO.p.length;k++){var y=Q[CORPO.p[k]*3+1];if(y<chao)chao=y;if(y>topo)topo=y}
  var esc=1/(f.sexo>=0.5?17.4:16.6);
  function normal(A){for(var v=0;v<N;v++){A[v*3]*=esc;A[v*3+1]=(A[v*3+1]-chao)*esc;A[v*3+2]*=esc}return A}
  var c=corpos[i]||(corpos[i]={});
  var pecas=["olhos","sobrancelha"];if(penteado(f))pecas.push(penteado(f));
  c.pecas=pecas;
  var soltos=pecas.map(function(nome){
    var m=PECAS[nome],r=m.refs,e=m.esc,n=r.length;
    var s=["x","y","z"].map(function(a,x){var k=e[a];return k?Math.abs(P[k[0]*3+x]-P[k[1]*3+x])/k[2]:1});
    var X=new Float32Array(n*3);
    for(var j=0;j<n;j++){var q=r[j];for(var a=0;a<3;a++)X[j*3+a]=q[3]*P[q[0]*3+a]+q[4]*P[q[1]*3+a]+q[5]*P[q[2]*3+a]+q[6+a]*s[a];
      X[j*3]*=esc;X[j*3+1]=(X[j*3+1]-chao)*esc;X[j*3+2]*=esc;
      if(nome==="longo"&&X[j*3+1]<0.84){var cai=0.84-X[j*3+1],onda=Math.min(cai*9,1);X[j*3+1]=0.84-cai*0.5;
        X[j*3]+=Math.sin(cai*85+X[j*3+2]*40)*0.0032*onda;X[j*3+2]+=Math.cos(cai*70+X[j*3]*55)*0.0028*onda}}
    var T=new Uint16Array(m.t.length);for(var t=0;t<T.length;t++)T[t]=m.p[m.t[t]];
    return {m:m,X:X,nor:normais(X,T,n)};
  });
  normal(Q);
  var nor=normais(Q,TRI,N);
  gravar(c,"corpo",CORPO,Q,nor,ATTR[sexo]);
  pecas.forEach(function(nome,j){gravar(c,nome,soltos[j].m,soltos[j].X,soltos[j].nor)});
  c.P=Q;c.f=f;c.sexo=sexo;sujo=true;
}
function clonar(f){return JSON.parse(JSON.stringify(f))}
function aproxima(a,b){var mudou=false,k;for(k in b){if(typeof b[k]==="object"){if(aproxima(a[k],b[k]))mudou=true}else{var d=b[k]-a[k];if(Math.abs(d)>0.015){a[k]+=d*0.35;mudou=true}else if(d!==0){a[k]=b[k];mudou=true}}}return mudou}
window.corpo=function(e){
  var antes=est;est=e;alvo=e.formas.map(clonar);
  if(!antes)angulo=e.giro*Math.PI/180;
  if(!antes||antes.cabelo!==e.cabelo||antes.pele!==e.pele||antes.formas.length!==e.formas.length){atual=alvo.map(clonar);corpos.length=atual.length;refazer=true}
  sujo=true;
};
var refazer=false;
window.giro=function(g){remoto={a:g*Math.PI/180,q:Date.now()}};
function calor(v){var t=Math.max(0,Math.min(v/1.2,1))*2,i=Math.min(Math.floor(t),1),u=t-i,p=[[0.01,0.45,0.2],[0.9,0.45,0.04],[0.95,0.08,0.15]];
  return [0,1,2].map(function(c){return p[i][c]+(p[i+1][c]-p[i][c])*u})}
function tamanho(){var r=Math.min(window.devicePixelRatio||1,2),w=Math.round(cv.clientWidth*r),h=Math.round(cv.clientHeight*r);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;sujo=true}}
function camera(){var n=corpos.length||1,w=cv.width/n,h=cv.height,asp=w/h,f=2*4/1.12;
  if(f/asp*0.56/8>1)f=asp*8/0.56*0.5; return {w:w,h:h,asp:asp,f:f*zoom}}
function usarCamera(P,c){gl.useProgram(P.p);gl.uniform1f(P.u("giro"),angulo);gl.uniform1f(P.u("f"),c.f);gl.uniform1f(P.u("asp"),c.asp);gl.uniform1f(P.u("centro"),centro)}
function ligar(b,nome){
  [[0,b.p,3,gl.FLOAT,false],[1,b.n,3,gl.FLOAT,false],[2,UV[nome],2,gl.FLOAT,false],[3,b.a,4,gl.UNSIGNED_BYTE,true],[4,b.r,4,gl.FLOAT,false]].forEach(function(a){
    gl.bindBuffer(gl.ARRAY_BUFFER,a[1]);gl.enableVertexAttribArray(a[0]);gl.vertexAttribPointer(a[0],a[2],a[3],a[4],0,0)});
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,IDX[nome]);
}
function desenharPeca(c,nome,modo,corte){
  ligar(c[nome],nome);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,TEX[nome==="olhos"?"olhos":nome]);
  gl.uniform1i(PP.u("t0"),0);gl.uniform1f(PP.u("modo"),modo);gl.uniform1f(PP.u("corte"),corte);
  gl.drawElements(gl.TRIANGLES,PECAS[nome].t.length,gl.UNSIGNED_SHORT,0);
}
var LADRILHO=buf(null,new Float32Array([-0.24,0,-0.17,0.24,0,-0.17,0.24,0,0.17,-0.24,0,-0.17,0.24,0,0.17,-0.24,0,0.17])),
    LADRILHO_UV=buf(null,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]));
var TOM=[[1.08,1.05,1.02],[1,0.98,0.95],[0.93,0.86,0.78],[1.08,0.98,0.9],[0.8,0.76,0.72]];
function pintar(){
  gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
  if(faltam)return;
  var cam=camera();
  corpos.forEach(function(c,i){
    if(!c.corpo)return;
    gl.viewport(Math.round(i*cam.w),0,Math.round(cam.w),cam.h);
    /* sombra no chão */
    gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    usarCamera(PS,cam);
    gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(3);gl.disableVertexAttribArray(4);gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(2);
    gl.uniform1f(PS.u("plano"),0);gl.bindBuffer(gl.ARRAY_BUFFER,LADRILHO);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,LADRILHO_UV);gl.vertexAttribPointer(2,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,6);
    gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);
    gl.uniform1f(PS.u("plano"),1);ligar(c.corpo,"corpo");gl.drawElements(gl.TRIANGLES,CORPO.t.length,gl.UNSIGNED_SHORT,0);
    gl.disable(gl.STENCIL_TEST);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);
    /* corpo */
    usarCamera(PG,cam);
    var f=c.f,cores=new Float32Array(30),forca=new Float32Array(10);
    IDS.forEach(function(n,k){var cc=[0,0,0],v=0;
      if(est.mapa){cc=calor(f.g[n]);v=0.62}
      if(est.marcas.indexOf(n)>=0){cc=[0.9,0.45,0.03];v=0.5}
      if(est.sel===n){cc=[0.0,1.1,1.6];v=0.55}
      cores.set(cc,k*3);forca[k]=v});
    ligar(c.corpo,"corpo");
    var esc=ESCURO[est.pele];
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,TEX[c.sexo+"0"]);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,TEX[c.sexo+"1"]);
    gl.uniform1f(PG.u("mulher"),c.sexo==="f"?1:0);gl.uniform1i(PG.u("t0"),0);gl.uniform1i(PG.u("t1"),1);gl.uniform1f(PG.u("escuro"),esc);gl.uniform1f(PG.u("brilhoPele"),0.09);
    gl.uniform3fv(PG.u("tom"),TOM[est.pele]);gl.uniform3fv(PG.u("cores[0]"),cores);gl.uniform1fv(PG.u("forca[0]"),forca);
    gl.drawElements(gl.TRIANGLES,CORPO.t.length,gl.UNSIGNED_SHORT,0);
    /* olhos, sobrancelha e cabelo */
    usarCamera(PP,cam);
    var cab=c.pecas[2];
    desenharPeca(c,"olhos",1,0.5);
    if(cab)desenharPeca(c,cab,0,0.6);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
    desenharPeca(c,"sobrancelha",2,0);
    if(cab)desenharPeca(c,cab,0,0);
    gl.depthMask(true);gl.disable(gl.BLEND);
  });
}

/* ── toque: gira, aproxima e aponta a região ── */
var dedos={},ini=null,pinca=0;
function lista(){return Object.keys(dedos).map(function(k){return dedos[k]})}
cv.addEventListener("pointerdown",function(e){if(!est)return;cv.setPointerCapture(e.pointerId);dedos[e.pointerId]={x:e.clientX,y:e.clientY};
  if(lista().length===1){ini={x:e.clientX,y:e.clientY,a:angulo,c:centro,mov:false}}else{var l=lista();pinca=Math.hypot(l[0].x-l[1].x,l[0].y-l[1].y);if(ini)ini.mov=true}});
cv.addEventListener("pointermove",function(e){if(!dedos[e.pointerId]||!ini)return;dedos[e.pointerId]={x:e.clientX,y:e.clientY};var l=lista();
  if(l.length>1){var d=Math.hypot(l[0].x-l[1].x,l[0].y-l[1].y);if(pinca>0){zoom=Math.max(1,Math.min(3.5,zoom*d/pinca));if(zoom<1.05)centro=0.5}pinca=d;sujo=true;return}
  var dx=e.clientX-ini.x,dy=e.clientY-ini.y;if(Math.abs(dx)>7||Math.abs(dy)>7)ini.mov=true;if(!ini.mov)return;
  arrastando=true;angulo=ini.a+dx*0.012;if(zoom>1.05)centro=Math.max(0.1,Math.min(0.95,ini.c+dy/cv.clientHeight/zoom));sujo=true});
function solta(e){if(!dedos[e.pointerId])return;delete dedos[e.pointerId];if(lista().length)return;
  if(ini&&!ini.mov&&e.type==="pointerup"&&est.editavel)apontar(e.clientX,e.clientY);
  else if(arrastando&&est.editavel)enviar({t:"solto",g:graus()});
  arrastando=false;ini=null}
cv.addEventListener("pointerup",solta);cv.addEventListener("pointercancel",solta);
function graus(){return Math.round((((angulo*180/Math.PI)%360)+360)%360)}
function apontar(px,py){
  var r=cv.getBoundingClientRect(),n=corpos.length,cam=camera(),i=Math.min(n-1,Math.floor((px-r.left)/(r.width/n)));
  var c=corpos[i];if(!c||!c.P)return;
  var X=((px-r.left)-(i*r.width/n))/(r.width/n)*2-1,Y=1-(py-r.top)/r.height*2;
  var cg=Math.cos(angulo),sg=Math.sin(angulo),cp=Math.cos(0.11),sp=Math.sin(0.11),P=c.P,S=new Float32Array(N*3);
  for(var v=0;v<N;v++){var x=P[v*3],y=P[v*3+1],z=P[v*3+2],qx=x*cg+z*sg,qz=-x*sg+z*cg,qy=y-centro,ry=qy*cp-qz*sp,rz=qy*sp+qz*cp,w=4-rz;
    S[v*3]=qx*cam.f/cam.asp/w;S[v*3+1]=ry*cam.f/w;S[v*3+2]=w}
  var melhor=1e9,reg=null;
  for(var t=0;t<TRI.length;t+=3){var a=TRI[t]*3,b=TRI[t+1]*3,d=TRI[t+2]*3;
    var d1=(X-S[b])*(S[a+1]-S[b+1])-(S[a]-S[b])*(Y-S[b+1]),d2=(X-S[d])*(S[b+1]-S[d+1])-(S[b]-S[d])*(Y-S[d+1]),d3=(X-S[a])*(S[d+1]-S[a+1])-(S[d]-S[a])*(Y-S[a+1]);
    if((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0))continue;
    if(S[a+2]<melhor){melhor=S[a+2];reg=IDS[ATTR[c.sexo].reg[TRI[t]]]}}
  enviar({t:"toque",regiao:reg});
}

var antesT=Date.now();
function quadro(){
  requestAnimationFrame(quadro);
  var agora=Date.now(),dt=Math.min(agora-antesT,100);antesT=agora;
  if(!est)return;
  tamanho();
  for(var i=0;i<alvo.length;i++){
    var mudou=aproxima(atual[i],alvo[i]);
    if(mudou||refazer||!corpos[i]||!corpos[i].corpo)subir(i);
  }
  refazer=false;
  if(!arrastando){
    if(!est.editavel&&remoto&&agora-remoto.q<1500){var d=Math.atan2(Math.sin(remoto.a-angulo),Math.cos(remoto.a-angulo));if(Math.abs(d)>0.004){angulo+=d*0.25;sujo=true}}
    else if(est.auto){angulo+=dt*0.00025;sujo=true}
  }
  if(est.editavel&&(arrastando||est.auto)&&agora-ultimoGiro>140){ultimoGiro=agora;enviar({t:"giro",g:graus()})}
  if(sujo){sujo=!!faltam;pintar()}
}
requestAnimationFrame(quadro);
enviar({t:"pronto"});
`;

export const CORPO_3D_HTML = `${ESTILO}<script>var D=${CORPO_3D_DADOS};</script><script>${PROGRAMA}</script></body></html>`;
