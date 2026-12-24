// El fondo del carnet: su nombre en letras gigantes de barro con una luz encendida justo detrás del carnet. Las letras se
// alargan hacia esa luz y le tapan el paso, así que al mover el carnet se mueven a la vez los costados, las sombras y los rayos.
// Es un solo rectángulo con un shader: no hay mallas ni sombras que calcular, y la letra entra como un mapa de distancias.
import { clamp, muelle, quieto } from "./util.js";

const LETRA = "'Plus Jakarta Sans Variable', 'Inter Variable', sans-serif", MARGEN = 40; // px de distancia que caben en el mapa

const VERT = "#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uS; uniform vec4 uC; uniform vec2 uR, uL; uniform vec2 uK; uniform float uE, uT, uI, uB, uG, uZ, uF, uCol; uniform vec3 uA, uD2;
out vec4 sal;
const float M = ${MARGEN}.;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
// Distancia con signo a las letras, en px: positiva por dentro.
float sd(vec2 q){vec2 u=(q-uC.xy)/uC.zw;vec2 c=clamp(u,0.,1.);float d=(texture(uS,c).r-.5)*2.*M;return u==c?d:min(d,-M);}
vec2 grad(vec2 q,float e){return vec2(sd(q+vec2(e,0))-sd(q-vec2(e,0)),sd(q+vec2(0,e))-sd(q-vec2(0,e)));}

void main(){
  vec2 px=vec2(gl_FragCoord.x,uR.y*uE-gl_FragCoord.y)/uE, p=px; float az=h21(gl_FragCoord.xy+fract(uT)*61.);
  float suelo=step(uB,p.y), hondo=(p.y-uB)*suelo;
  // El piso es pulido: se mira la misma escena del revés, con una ondulación mínima y más borrosa cuanto más lejos.
  if(suelo>.5){p.y=2.*uB-p.y;p.x+=(ruido(vec2(p.x*.012,hondo*.05-uT*.1))-.5)*min(hondo*.05,5.);}
  float suave=.7/uE+hondo*.2;
  vec2 haciaL=uL-p; float r=length(haciaL); vec2 dl=haciaL/max(r,1.);
  float enc=uI*(1.-smoothstep(uZ-.25,uZ,abs(p.x-uR.x*.5)/uR.x*2.)); // la luz se abre del centro a los lados
  vec3 calido=vec3(1.,.47,.25), frio=vec3(.36,.6,1.), claro=vec3(1.,.86,.7);
  float lado=smoothstep(-.95,-.12,(p.x-uL.x)/uR.x*2.); vec3 tono=mix(mix(frio,calido,.1),calido,lado);

  // Rayos: cuánta luz llega desde detrás del carnet después de pasar entre las letras.
  float paso=0.; const int NR=20;
  for(int i=0;i<NR;i++){vec2 q=mix(p,uL,(float(i)+az)/float(NR)*.94);paso+=1.-smoothstep(-5.,5.,sd(q));}
  paso/=float(NR); paso=mix(paso,paso*paso,.65);
  float ang=atan(dl.y,dl.x), humo=.72+.56*ruido(vec2(ang*5.,uT*.11+r*.0016))*ruido(vec2(ang*17.+3.,uT*.17-r*.0012))*1.7;
  float g0=uG/(uG+r); float halo=g0*g0*1.15+exp(-r*r/(uG*uG*2.6))*1.1;
  vec3 tinta=vec3(.062,.056,.054), col=tinta+mix(tono,claro,exp(-r/(uG*.95))*.75)*halo*paso*humo*enc*1.18;

  // Letras: la cara de delante o, si no, el costado que se aleja hacia la luz.
  float d=sd(p), cara=smoothstep(-suave,suave,d);
  if(cara<.999){
    float antes=d,t0=0.,hit=-1.,mejor=-99.,tm=0.,cubre=1.; const int NL=26; vec2 qh=p;
    for(int i=1;i<=NL;i++){float t=float(i)/float(NL),f=1.-uF*t;vec2 q=uL+(p-uL)/f;float s=sd(q);
      if(s>0.&&antes<=0.){float a0=t0,b0=t;for(int k=0;k<5;k++){hit=(a0+b0)*.5;qh=uL+(p-uL)/(1.-uF*hit);if(sd(qh)>0.)b0=hit;else a0=hit;}break;}
      if(s>mejor){mejor=s;tm=t;}antes=s;t0=t;}
    // Casi la toca: se busca el punto más cercano para suavizar la silueta del costado.
    if(hit<0.&&mejor>-14.){float a0=max(tm-1./float(NL),0.),b0=min(tm+1./float(NL),1.);
      for(int k=0;k<6;k++){float m1=mix(a0,b0,.36),m2=mix(a0,b0,.64);if(sd(uL+(p-uL)/(1.-uF*m1))>sd(uL+(p-uL)/(1.-uF*m2)))b0=m2;else a0=m1;}
      float tc=(a0+b0)*.5;vec2 qc=uL+(p-uL)/(1.-uF*tc);cubre=smoothstep(-1.5/uE-hondo*.2,.2,sd(qc));if(cubre>0.){hit=tc;qh=qc;}}
    if(hit>=0.){
      vec2 n=grad(qh,7.);float ln=length(n);n=ln>.01?-n/ln:vec2(0.);float al=clamp(dot(n,normalize(uL-qh)),0.,1.);
      float cerca=uG*1.7/(uG*1.7+r);
      vec3 pared=mix(vec3(.15,.05,.035),mix(tono,claro,.18)*1.25,al*al*(.2+.8*hit)*cerca*1.25)*(.16+enc);
      pared*=mix(.42,1.,smoothstep(0.,.22,hit)); // la arista de delante queda en sombra y separa cara de costado
      col=mix(col,pared,cubre*(1.-cara));
    }
  }
  if(cara>.001){
    float cerca=uG*1.5/(uG*1.5+r); vec3 barro=mix(vec3(.25,.09,.055),vec3(.95,.43,.27),clamp(cerca*1.15-.12,0.,1.));
    barro=mix(barro,mix(barro,vec3(.36,.3,.5)*(.35+cerca),.42),1.-lado);
    vec2 n=grad(p,1.6);float ln=length(n);n=ln>.01?-n/ln:vec2(0.);
    float canto=(1.-smoothstep(1.,5.5,d))*step(0.,d), mira=dot(n,dl);
    barro*=.9+.1*ruido(p*.55)+.06*ruido(p*vec2(.02,.5));
    // Un brillo ancho que cruza las caras cuando la luz se mueve.
    float b=dot(p-uL,normalize(vec2(1.,-.45)));b=mod(b*.0016+uT*.018,1.)-.5;barro*=1.+.34*exp(-b*b*90.);
    barro*=.12+.95*enc; barro+=canto*max(mira,0.)*mix(tono,claro,.5)*.95*cerca*enc; barro-=canto*max(-mira,0.)*.16*barro;
    col=mix(col,barro,cara);
  }
  // Polvo en el aire.
  if(uCol>.5) for(int k=0;k<2;k++){float e=k==0?74.:128.;vec2 q=(px+vec2(uT*(5.+4.*float(k)),-uT*(7.+3.*float(k))))/e,c=floor(q);vec2 o=vec2(h21(c+7.*float(k)),h21(c+31.))*.8+.1;float s=length((fract(q)-o)*e);col+=claro*smoothstep(1.7,.2,s)*halo*enc*.85*h21(c+3.)*(.5+.5*sin(uT*1.3+h21(c)*40.))*(1.-suelo);}

  if(suelo>.5){vec2 k=abs(p-uL)-uK+18.;float s=length(max(k,0.))+min(max(k.x,k.y),0.)-18.;col=mix(vec3(.2,.15,.13),col,smoothstep(-2.,3.+hondo*.12,s));float f=exp(-hondo/(uG*.27));col=mix(tinta,col*.82,f*.46);col+=tono*enc*.1*exp(-hondo/16.)*exp(-abs(px.x-uL.x)/(uR.x*.34));}
  // Arriba se funde con los dos colores en que acaba la sección anterior; abajo descansa en oscuro para que se lea.
  vec3 techo=mix(uA,uD2,smoothstep(-.06,.06,px.x/uR.x-.5)); float t=1.-smoothstep(0.,uR.y*.2,px.y); col=mix(col,techo,t*t);
  col=col/(1.+max(max(col.r,col.g),col.b)*.16); col=pow(max(col,0.),vec3(.94)); sal=vec4(col+(az-.5)/160.,1.);
}`;

/** Mapa de distancias (Felzenszwalb): exacto y en dos pasadas. */
function distancias(img, w, h) {
  const INF = 1e12, n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const una = (a, o, paso, l) => {
    for (let q = 0; q < l; q++) f[q] = a[o + q * paso]; let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < l; q++) { let s; do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (2 * (q - r)); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    k = 0; for (let q = 0; q < l; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = f[r] + (q - r) * (q - r); } for (let q = 0; q < l; q++) a[o + q * paso] = d[q];
  };
  const fuera = new Float64Array(w * h), dentro = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) { const a = img[i * 4 + 3] / 255; fuera[i] = a >= 1 ? 0 : a <= 0 ? INF : Math.max(0, 0.5 - a) ** 2; dentro[i] = a <= 0 ? 0 : a >= 1 ? INF : Math.max(0, a - 0.5) ** 2; }
  for (const a of [fuera, dentro]) { for (let x = 0; x < w; x++) una(a, x, w, h); for (let y = 0; y < h; y++) una(a, y * w, 1, w); }
  return (i) => Math.sqrt(dentro[i]) - Math.sqrt(fuera[i]);
}

/** Coloca las letras de un grupo por su tinta, con el mismo aire entre todas. Devuelve su ancho a cuerpo 1. */
function mide(g, txt) { g.font = `800 200px ${LETRA}`; let x = 0; const l = [...txt].map((c) => { const m = g.measureText(c), a = -m.actualBoundingBoxLeft, b = m.actualBoundingBoxRight, q = { c, x: x - a, w: b - a }; x += b - a + 200 * (c === "A" ? 0.02 : 0.058); return q; }), u = l.at(-1); return { l, w: (u.x + (-g.measureText(u.c).actualBoundingBoxLeft) + u.w) / 200, alto: g.measureText("E").actualBoundingBoxAscent / 200 }; }

/**
 * `grupos`: [{ txt, x0, x1, pega }], el hueco de cada trozo del nombre y a qué lado se arrima; `base`: dónde pisan; `alto`: lo más altas que pueden ser.
 */
export function crearEclipse(lienzo, gpu) {
  const gl = gpu ? lienzo.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" }) : null;
  const tinta = document.createElement("canvas"), t2 = tinta.getContext("2d", { willReadFrequently: true });
  let W = 0, H = 0, plan = null, u = {}, tex = null, lleno = false, escala = 1, tope = 1, tarda = 16, cuenta = 0, T = 0, luz = 0, listo = false, visto = false, vez = 0, clave = "", tEnc = 0; const L = { x: { x: 0, v: 0 }, y: { x: 0, v: 0 } }, golpe = { x: 0, v: 0 }, fondo = { x: 0, v: 0 };
  const t0 = performance.now(); let ms = 0;
  if (gl) {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn("eclipse", gl.getProgramInfoLog(pr), gl.getShaderInfoLog(gl.getAttachedShaders(pr)[1])); return null; }
    gl.useProgram(pr); for (const k of ["uK", "uC", "uR", "uL", "uE", "uT", "uI", "uB", "uG", "uZ", "uF", "uCol", "uA", "uD2"]) u[k] = gl.getUniformLocation(pr, k);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); ms = performance.now() - t0;
  }

  function dibujaLetras(g, k, ox, oy) { g.font = `800 ${plan.fs * k}px ${LETRA}`; g.textBaseline = "alphabetic"; for (const q of plan.letras) g.fillText(q.c, (q.x - ox) * k, (plan.base - oy) * k); }
  function reparte(p) {
    const m = p.grupos.map((q) => ({ ...q, ...mide(t2, q.txt) })), fs = Math.min(p.alto / m[0].alto, ...m.map((q) => (q.x1 - q.x0) / q.w)), letras = [];
    for (const q of m) { const x = q.pega === "der" ? q.x1 - q.w * fs : q.pega === "izq" ? q.x0 : (q.x0 + q.x1 - q.w * fs) / 2; for (const c of q.l) letras.push({ c: c.c, x: x + (c.x * fs) / 200 }); }
    return { ...p, fs, letras, alta: fs * m[0].alto };
  }
  function mapa() {
    const x0 = 0, y0 = plan.base - plan.alta - MARGEN, w = W, h = plan.alta + MARGEN * 2, k = Math.min(1, 1100 / w), tw = Math.round(w * k), th = Math.round(h * k);
    tinta.width = tw; tinta.height = th; t2.fillStyle = "#fff"; dibujaLetras(t2, k, x0, y0); const d = distancias(t2.getImageData(0, 0, tw, th).data, tw, th), b = new Uint8Array(tw * th);
    for (let i = 0; i < b.length; i++) b[i] = Math.round(clamp(d(i) / k / MARGEN / 2 + 0.5) * 255);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, tw, th, 0, gl.RED, gl.UNSIGNED_BYTE, b); gl.uniform4f(u.uC, x0, y0, w, h); lleno = true;
  }
  /** Sin 3D: el mismo cuadro, pintado una vez. */
  function plano(x, y) {
    const k = Math.min(devicePixelRatio || 1, 2), g = lienzo.getContext("2d"); lienzo.width = W * k; lienzo.height = H * k; g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = "#141413"; g.fillRect(0, 0, W, H);
    const q = g.createRadialGradient(x, y, 0, x, y, plan.radio * 3.4); q.addColorStop(0, "#f2a878"); q.addColorStop(0.22, "#8a452c"); q.addColorStop(0.6, "#2c1a14"); q.addColorStop(1, "transparent"); g.fillStyle = q; g.fillRect(0, 0, W, plan.base);
    for (let i = 26; i >= 0; i--) { const f = 1 - (plan.fuga * i) / 26; g.setTransform(k * f, 0, 0, k * f, k * x * (1 - f), k * y * (1 - f)); if (i) g.fillStyle = `rgb(${70 + i * 3} ${26 + i * 1.5} ${17 + i})`; else { const c = g.createRadialGradient(x, y, 0, x, y, W * 0.5); c.addColorStop(0, "#f09470"); c.addColorStop(1, "#a9512f"); g.fillStyle = c; } dibujaLetras(g, 1, 0, 0); }
    g.setTransform(k, 0, 0, k, 0, 0); const s = g.createLinearGradient(0, plan.base, 0, plan.base + 60); s.addColorStop(0, "#2a1a14"); s.addColorStop(1, "#141413"); g.fillStyle = s; g.fillRect(0, plan.base, W, H);
  }
  const pon = () => { const px = Math.min(tope, Math.sqrt(1.75e6 / (W * H))) * escala; lienzo.width = Math.round(W * px); lienzo.height = Math.round(H * px); gl.viewport(0, 0, lienzo.width, lienzo.height); gl.uniform1f(u.uE, lienzo.width / W); };
  const lin = (c) => c.map((v) => v / 255);
  function pinta() {
    if (!gl || !lleno) return; const cel = plan.cel; gl.uniform2f(u.uR, W, H); gl.uniform2f(u.uL, L.x.x, L.y.x); gl.uniform2f(u.uK, plan.carnet[0] / 2, plan.carnet[1] / 2); gl.uniform1f(u.uT, T); gl.uniform1f(u.uI, luz + golpe.x); gl.uniform1f(u.uB, plan.base); gl.uniform1f(u.uG, plan.radio); gl.uniform1f(u.uZ, quieto ? 3 : tEnc * 1.5); gl.uniform1f(u.uF, plan.fuga * fondo.x); gl.uniform1f(u.uCol, quieto ? 0 : 1);
    gl.uniform3fv(u.uA, lin(cel ? [52, 22, 12] : [9, 13, 30])); gl.uniform3fv(u.uD2, lin([54, 23, 13])); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return {
    /** Medidas nuevas: `p` = { grupos, base, alto, radio, fuga, cel }; (x, y) es donde descansa la luz. */
    async mide(w, p, x, y, listas) {
      const este = ++vez, igual = [w, p.hasta(p.base(100)), p.base(100), x, y].join(); if (igual === clave) return; if (clave) { await new Promise((ok) => setTimeout(ok, 140)); if (este !== vez) return; } clave = igual; W = w; tope = Math.min(devicePixelRatio || 1, 1.5); await Promise.race([document.fonts?.load(`800 100px ${LETRA}`), new Promise((ok) => setTimeout(ok, 1500))]).catch(() => {}); if (este !== vez) return;
      plan = reparte(p); plan.base = p.base(plan.alta); H = p.hasta(plan.base); const m0 = performance.now(); listas?.(plan.base); lienzo.style.width = `${W}px`; lienzo.style.height = `${H}px`; if (!gl) return plano(x, y); L.x = { x, v: 0 }; L.y = { x: y, v: 0 }; mapa(); plan.ms = performance.now() - m0; pon(); if (quieto) { luz = 1; tEnc = 2; fondo.x = 1; } listo = true; pinta();
    },
    /** Un cuadro: la luz sigue al carnet con un poco de retraso y la profundidad crece al encenderse. */
    cuadro(x, y, dt) {
      if (!gl || !listo) return; T += dt; muelle(L.x, x, dt, 120, 15); muelle(L.y, y, dt, 120, 15); muelle(golpe, 0, dt, 60, 9);
      if (tEnc || visto) { tEnc = Math.min(2, tEnc + dt); const k = clamp(tEnc / 0.9), titila = tEnc > 0.3 && tEnc < 0.37 ? 0.5 : 1; // un solo parpadeo, como un foco que prende
         luz = k * k * (3 - 2 * k) * titila; if (tEnc > 0.25) muelle(fondo, 1, dt, 42, 8.5); }
      // Si el equipo no llega, baja la resolución por escalones; nunca se queda a tirones.
      tarda += (Math.min(dt * 1000, 120) - tarda) * 0.06; if (++cuenta > 45 && tarda > 23 && escala > 0.5) { escala = Math.max(0.5, escala * 0.8); cuenta = 0; tarda = 16; pon(); }
      pinta();
    },
    enciende() { visto = true; }, apaga() { visto = false; tEnc = luz = 0; fondo.x = fondo.v = 0; }, golpe() { golpe.v += 5.5; }, get estado() { return { ms, escala, tarda, w: lienzo.width, h: lienzo.height, plan, luz, fondo: fondo.x }; },
    /** Lejos de la vista suelta su memoria. */ cerca(v) { if (!gl || !listo) return; if (v) { pon(); pinta(); } else { lienzo.width = lienzo.height = 1; } },
  };
}
