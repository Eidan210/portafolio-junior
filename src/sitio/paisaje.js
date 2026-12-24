// El paisaje de la trayectoria: un mundo de píxeles donde el año de cada paso sale por detrás de las montañas como un sol y las
// alumbra. Empieza de noche y va amaneciendo hasta «Hoy». Un rectángulo con un shader; cada plano lleva su propia cuadrícula, así
// que se mueve suave sin perder el píxel.
import { clamp } from "./util.js";

const LETRA = "'Plus Jakarta Sans Variable', 'Inter Variable', sans-serif", ANCHO = 512, ALTO = 48, BORDE = 26, PERFIL = 1024;

const VERT = "#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uTira, uAnio, uPerfil; uniform vec2 uR; uniform float uE, uP, uX, uDia, uAlza, uT, uHz, uFarol; uniform vec4 uQ; uniform vec3 uC; uniform vec2 uB; uniform vec4 uCielo;
out vec4 sal;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n1(float x){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float bayer(vec2 c){ivec2 p=ivec2(mod(c,4.));int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(m[p.y*4+p.x])+.5)/16.;}
vec3 tres(vec3 a,vec3 b,vec3 c){return uDia<.5?mix(a,b,uDia*2.):mix(b,c,uDia*2.-1.);}
vec3 rgb(int h){return vec3(float((h>>16)&255),float((h>>8)&255),float(h&255))/255.;}
// Cresta de una sierra, en celdas desde abajo: el perfil viene hecho en una textura.
// Delante del año las cumbres se agachan, para que siempre se lea.
float cresta(float x,int k,float b,float a,float px){float h=b+a*texelFetch(uPerfil,ivec2(int(mod(x,${PERFIL}.)),k),0).r;
  float tope=(uR.y-uCielo.z+uCielo.w*.26+max(0.,abs(px-uCielo.x)-uCielo.y*.5)*.55)/uP; return floor(h>tope?tope+(h-tope)*.16:h);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uR.y-gl_FragCoord.y/uE); p.x/=uE; float y=uR.y-p.y;
  vec2 c=floor(vec2(p.x,y)/uP); float by=bayer(c), alto=uR.y/uP;
  vec3 arriba=tres(rgb(0x0c1330),rgb(0x1d2a5a),rgb(0x2c5b9e)), medio=tres(rgb(0x1a2757),rgb(0x54508c),rgb(0x7fa6cf)), bajo=tres(rgb(0x37407a),rgb(0xc9776f),rgb(0xffcf9a));
  vec3 luz=mix(vec3(1.,.66,.42),vec3(1.,.8,.55),uDia);

  // Cielo en franjas tramadas.
  float hz=1.-uHz/uR.y, t=clamp((c.y/alto-hz*.8)/(1.-hz*.8),0.,1.); t=floor(t*26.+by)/26.;
  vec3 col=t<.42?mix(bajo,medio,smoothstep(0.,.42,t)):mix(medio,arriba,smoothstep(.42,1.,t));
  float st=h2(c+7.); if(st>.9955){float br=.45+.55*sin(uT*(.8+st*90.)+st*900.);col+=vec3(.75,.8,1.)*br*(1.-smoothstep(.15,.7,uDia))*smoothstep(.12,.5,t)*(st>.9985?1.:.55);}
  // El año: sale por detrás de la sierra y es la luz de toda la escena.
  vec2 L=vec2(uQ.x+uQ.z*.5,uQ.y+uQ.w*.5+(1.-uAlza)*uQ.w*1.15);
  vec2 qc=(c+.5)*uP; vec2 an=vec2(qc.x,uR.y-qc.y); vec2 uv=(an-vec2(uQ.x,uQ.y+(1.-uAlza)*uQ.w*1.15))/uP; vec2 tm=vec2(textureSize(uAnio,0));
  vec2 e=abs(an-L)/vec2(uQ.z*.62,uQ.w*.8); float hal=exp(-dot(e,e)*.55); hal=floor(hal*12.+by)/12.;
  col+=luz*hal*uAlza*mix(.34,.24,uDia);
  // Nubes bajas, encendidas por debajo.
  {float cx=floor((p.x+uX*.03+uT*5.)/uP),cy=c.y-floor(alto*(hz+.04));float k=n1(cx*.035+floor(cy/3.)*7.3)*n1(cx*.11+floor(cy/2.)*3.1+40.);float f=smoothstep(.30,.42,k-abs(cy-7.)*.022);if(f>by)col=mix(col,mix(medio,bajo,.65)+luz*uAlza*.3*exp(-pow((p.x-L.x)/(uR.x*.28),2.)),.62);}
  vec2 g=uv+${BORDE}.; if(g.x>0.&&g.y>0.&&g.x<tm.x&&g.y<tm.y&&uAlza>0.){float d=texelFetch(uAnio,ivec2(g),0).r;
    float re=exp(min(d,0.)/5.5);re=floor(re*8.+by)/8.;col+=luz*re*mix(.5,.3,uDia)*uAlza*step(d,0.);
    if(d>0.){float v=clamp(uv.y/(uQ.w/uP),0.,1.);vec3 cuerpo=mix(vec3(1.,.96,.86),mix(vec3(1.,.62,.4),vec3(1.,.8,.5),uDia),floor(v*7.+by)/7.);cuerpo=mix(cuerpo,vec3(1.,.99,.94),step(d,1.3)*.75);col=cuerpo;}}
  // Tres sierras: la luz les dibuja el filo y les entra por la ladera que mira al año.
  for(int k=0;k<3;k++){
    float f=float(k), v=.05+.075*f+.02*f*f, cx=floor((p.x+uX*v)/uP), b=(uR.y-uHz)/uP*(1.-.2*f)-f*3., a=alto*(.17-.035*f), h=cresta(cx,k,b,a,p.x), d=h-c.y;
    if(d>=0.){
      float pend=cresta(cx+2.,k,b,a,p.x+2.*uP)-cresta(cx-2.,k,b,a,p.x-2.*uP), lado=clamp((L.x-p.x)/(uR.x*.11),-1.,1.);
      float fac=n1(cx*.1+d*.13+f*9.)-n1(cx*.1-d*.15+f*9.+20.); float cara=clamp(.5-pend*lado*.12+fac*.42*lado,0.,1.); cara=floor(cara*3.+by*.9)/3.;
      vec3 roca=tres(rgb(0x141c40),rgb(0x3a3a72),rgb(0x51719f)); roca=mix(roca,tres(rgb(0x0c1229),rgb(0x23264f),rgb(0x33567a)),f*.5);
      vec3 m=roca*(.82+.36*cara); m=mix(mix(medio,bajo,.35),m,.55+.2*f);
      float cer=exp(-pow((p.x-L.x)/(uR.x*.26),2.))*uAlza;
      m+=luz*cer*(cara*(.17-.03*f)*exp(-d/22.)+.75*exp(-d/1.1)*(1.-.22*f));
      m+=luz*uDia*uDia*.12*exp(-d/8.)*(1.-uAlza*.5);
      if(k==0){float nieve=step(d,3.+5.*n1(cx*.3)-(1.-(h-b)/a)*7.);m=mix(m,mix(medio,vec3(1.),.42)*(.7+.3*cara)+luz*cer*.35,nieve*.75);}
      float niebla=clamp((d-9.)/(h*.75),0.,1.); m=mix(m,mix(medio,bajo,.55),floor(niebla*7.+by)/7.*(.62-.14*f));
      col=m;
    }
  }
  // Bosque: dos filas de pinos de la tira dibujada, con el filo hacia la luz.
  float piso=29.;
  for(int k=0;k<2;k++){
    float f=float(k), v=.34+.2*f, s=k==0?.7:1.; vec2 q=vec2(floor((p.x+uX*v)/uP),c.y-piso+3.+(1.-f)*9.); vec2 u=floor(vec2(q.x*(k==0?1.:1.)+f*190.,q.y/s));
    if(u.y>=0.&&u.y<${ALTO}.){ivec2 iu=ivec2(mod(u.x,${ANCHO}.),u.y);vec4 x=texelFetch(uTira,iu,0);if(x.a>.5){
      vec2 dd=vec2(sign(L.x-p.x),1.);float bo=1.-step(.5,texelFetch(uTira,ivec2(mod(u.x+dd.x,${ANCHO}.),min(u.y+dd.y,${ALTO - 1}.)),0).a);
      vec3 m=mix(tres(rgb(0x0b1428),rgb(0x1c2a44),rgb(0x25513f)),tres(rgb(0x18284a),rgb(0x3a4d63),rgb(0x5d8f5a)),x.r); if(k==0)m=mix(m,mix(medio,bajo,.4),.34);
      float cer=exp(-pow((p.x-L.x)/(uR.x*.24),2.))*uAlza; m+=luz*bo*(cer*.5+uDia*.16)*(.6+.4*f);
      float fa=length((vec2(p.x,p.y)-uB)/vec2(1.,.9))/ (uP*46.); m+=vec3(1.,.62,.3)*uFarol*max(0.,1.-fa)*.2*x.r;
      col=m;}}
  }
  // El camino y su pasto. La luz del farol cae en óvalos tramados.
  {vec2 q=vec2(floor((p.x+uX)/uP),c.y);if(q.y<piso){vec4 x=texelFetch(uTira,ivec2(mod(q.x,${ANCHO}.),${ALTO}+int(piso-1.-q.y)),0);
    vec3 amb=tres(vec3(.26,.32,.58),vec3(.62,.55,.72),vec3(1.06,.98,.86)); vec3 m=x.rgb*amb; float cer=exp(-pow((p.x-L.x)/(uR.x*.3),2.))*uAlza; m+=x.rgb*luz*cer*mix(.4,.12,uDia)*(q.y>piso-3.?1.6:.7);
    float fa=length((vec2(p.x,p.y)-uB-vec2(0.,uP*8.))/vec2(1.,.42))/(uP*44.); fa=floor(clamp(1.-fa,0.,1.)*6.+by)/6.; m+=x.rgb*vec3(1.,.66,.34)*uFarol*fa*1.15;
    float so=length((vec2(p.x,p.y)-vec2(uB.x-uC.x,uR.y-uC.y))/vec2(uC.z,uC.z*.13)); m*=1.-.42*step(so,1.); col=m;}}
  sal=vec4(min(col,1.),1.);
}`;

/** Las tiras que se repiten: arriba los pinos (tono y silueta), abajo el camino con su color. */
function tira() {
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }); c.width = ANCHO; c.height = ALTO + 29; let s = 4211; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, R = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, w, h); };
  const gris = (v) => `rgb(${v} ${v} ${v})`;
  for (let x = 6; x < ANCHO - 14; x += 7 + r() * 17) {
    const h = 15 + r() * 25, w = Math.round(h * 0.46), y = ALTO - h; R(gris(20), x - 1, ALTO - 5, 2, 5);
    for (let k = 0; k < 4; k++) for (let j = 0; j < h * 0.3; j++) { const an = Math.max(1, Math.round(((j + 1.5) / (h * 0.3)) * w * (0.42 + k * 0.2))), yy = y + k * h * 0.215 + j; if (yy < ALTO - 3) { R(gris(70), x - an / 2, yy, an, 1); R(gris(j < 2 ? 235 : 150), x - an / 2, yy, Math.max(1, an * 0.45), 1); } }
  }
  g.translate(0, ALTO); const n = ANCHO;
  R("#5f8a4c", 0, 0, n, 29); R("#8db86a", 0, 0, n, 1); R("#75a058", 0, 1, n, 2); R("#b98d5d", 0, 7, n, 10); R("#d3ab78", 0, 7, n, 1); R("#8d6641", 0, 17, n, 1); R("#55803f", 0, 18, n, 11);
  for (let x = 0; x < n; x += 1 + r() * 4) { R(r() > 0.5 ? "#6f9b55" : "#466f38", x, 19 + r() * 9, 1 + r() * 2, 1); if (r() > 0.68) R(r() > 0.4 ? "#a67d4f" : "#cda573", x, 9 + r() * 7, 1 + r() * 3, 1); if (r() > 0.95) { R("#f4efe6", x, 3, 2, 2); R("#ffc35c", x, 3, 1, 1); } if (r() > 0.5) R("#4d7540", x, 3 + r() * 3, 1, 2); }
  return c;
}

/** El perfil de las tres sierras, de -0,5 a 1. */
function perfil() {
  const h = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); }, n1 = (x) => { const i = Math.floor(x), f = x - i, q = f * f * (3 - 2 * f); return h(i) + (h(i + 1) - h(i)) * q; }, d = new Float32Array(PERFIL * 3);
  for (let k = 0; k < 3; k++) for (let x = 0; x < PERFIL; x++) { const s = k * 37 + 3, r = 1 - Math.abs(n1(x * 0.021 + s) * 2 - 1), q = 1 - Math.abs(n1(x * 0.057 + s * 3.1) * 2 - 1); d[k * PERFIL + x] = r * r * 0.95 + q * 0.34 + n1(x * 0.21 + s) * 0.1 - 0.55; }
  return d;
}

/** Mapa de distancias por vecinos, suficiente para un letrero de pocas celdas. */
function halo(img, w, h) {
  const d = new Float32Array(w * h).fill(99), dentro = (i) => img[i * 4 + 3] > 120, borde = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, a = dentro(i); if ((x && a !== dentro(i - 1)) || (x < w - 1 && a !== dentro(i + 1)) || (y && a !== dentro(i - w)) || (y < h - 1 && a !== dentro(i + w))) borde.push(x, y, a ? 1 : 0); }
  for (let k = 0; k < borde.length; k += 3) { const X = borde[k], Y = borde[k + 1], b = borde[k + 2], R = BORDE; for (let y = Math.max(0, Y - R); y <= Math.min(h - 1, Y + R); y++) for (let x = Math.max(0, X - R); x <= Math.min(w - 1, X + R); x++) { const i = y * w + x; if (dentro(i) !== !!b) continue; const v = Math.hypot(x - X, y - Y) + 0.5; if (v < d[i]) d[i] = v; } }
  for (let i = 0; i < d.length; i++) if (!dentro(i)) d[i] = -d[i]; return d;
}

export function crearPaisaje(lienzo) {
  const gl = lienzo.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false }); if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram(), fs = sh(gl.FRAGMENT_SHADER, FRAG); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn("paisaje", gl.getProgramInfoLog(pr), gl.getShaderInfoLog(fs)); return null; }
  gl.useProgram(pr); const u = {}; for (const k of ["uTira", "uAnio", "uPerfil", "uR", "uE", "uP", "uX", "uDia", "uAlza", "uT", "uHz", "uFarol", "uQ", "uC", "uB", "uCielo"]) u[k] = gl.getUniformLocation(pr, k);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const textura = (n) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  textura(0); { // Los pinos se leen de abajo arriba; el camino, de arriba abajo.
    const c = tira(), im = c.getContext("2d").getImageData(0, 0, ANCHO, ALTO + 29), f = ANCHO * 4, d = new Uint8Array(im.data.length); for (let y = 0; y < ALTO; y++) d.set(im.data.subarray((ALTO - 1 - y) * f, (ALTO - y) * f), y * f); d.set(im.data.subarray(ALTO * f), ALTO * f); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ANCHO, ALTO + 29, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); }
  textura(2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, PERFIL, 3, 0, gl.RED, gl.FLOAT, perfil()); gl.uniform1i(u.uPerfil, 2);
  gl.uniform1i(u.uTira, 0); gl.uniform1i(u.uAnio, 1); gl.uniform1f(u.uE, 1);
  const tinta = document.createElement("canvas"), g = tinta.getContext("2d", { willReadFrequently: true }); let W = 0, H = 0, P = 5, letreros = {}, puesto = "";
  function letrero(txt, alto) {
    const fs = alto / 0.71; g.font = `800 ${fs}px ${LETRA}`; g.letterSpacing = `${(-fs * 0.03).toFixed(2)}px`; const m = g.measureText(txt), w = Math.ceil(m.actualBoundingBoxRight + m.actualBoundingBoxLeft), h = Math.ceil(alto), baja = Math.ceil(m.actualBoundingBoxDescent);
    tinta.width = w + BORDE * 2; tinta.height = h + Math.max(0, baja) + BORDE * 2; g.font = `800 ${fs}px ${LETRA}`; g.letterSpacing = `${(-fs * 0.03).toFixed(2)}px`; g.fillStyle = "#fff"; g.fillText(txt, BORDE + m.actualBoundingBoxLeft, BORDE + h); const t = textura(1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, tinta.width, tinta.height, 0, gl.RED, gl.FLOAT, halo(g.getImageData(0, 0, tinta.width, tinta.height).data, tinta.width, tinta.height)); return { t, w, h };
  }
  return {
    /** `anio` = { alto, ancho, cx, pie }: el sitio del letrero en px; `hz`, la altura media de la sierra del fondo. */
    async mide(w, h, p, anio, hz, textos) {
      await Promise.race([document.fonts?.load(`800 100px ${LETRA}`), new Promise((ok) => setTimeout(ok, 1500))]).catch(() => {});
      W = w; H = h; P = p; lienzo.width = W; lienzo.height = H; gl.viewport(0, 0, W, H); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.activeTexture(gl.TEXTURE1); for (const k in letreros) gl.deleteTexture(letreros[k].t); letreros = {}; puesto = "";
      const base = Math.max(...textos.map((t) => letrero(t, 40)).map((q) => { gl.deleteTexture(q.t); return q.w / 40; })), alto = Math.round(Math.min(anio.alto, anio.ancho / base) / P);
      for (const t of textos) { const q = letrero(t, alto); letreros[t] = { ...q, x: Math.round((anio.cx - (q.w * P) / 2) / P) * P, y: Math.round((anio.pie - q.h * P) / P) * P }; }
      gl.uniform2f(u.uR, W, H); gl.uniform1f(u.uP, P); gl.uniform1f(u.uHz, hz); gl.uniform4f(u.uCielo, anio.cx, Math.max(...Object.values(letreros).map((q) => q.w)) * P, anio.pie, alto * P);
    },
    pinta({ x, dia, alza, texto, t, buddy, farol }) {
      if (!W) return; const q = letreros[texto]; if (!q) return; if (texto !== puesto) { puesto = texto; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, q.t); }
      gl.uniform4f(u.uQ, q.x, q.y, q.w * P, q.h * P); gl.uniform1f(u.uX, x); gl.uniform1f(u.uDia, clamp(dia)); gl.uniform1f(u.uAlza, alza); gl.uniform1f(u.uT, t); gl.uniform1f(u.uFarol, farol); gl.uniform2f(u.uB, buddy.fx, buddy.fy); gl.uniform3f(u.uC, buddy.fx - buddy.x, H - buddy.y, buddy.r); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
