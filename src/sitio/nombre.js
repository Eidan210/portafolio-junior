// El nombre detrás del carnet, con los bordes encendidos: un filo de luz con resplandor, un destello que lo recorre solo y la luz
// del carnet, que aviva los bordes que tiene cerca. Un rectángulo, un shader y las letras como mapa de distancias.
import { clamp, muelle, quieto } from "./util.js";

const LETRA = "'Plus Jakarta Sans Variable', 'Inter Variable', sans-serif", MARGEN = 64, AIRE = 60; // px: distancia que cabe en el mapa y sitio para el resplandor
const TEXTOS = 10; // cuántos textos puede esquivar el brillo

const VERT = "#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uS; uniform vec2 uR, uL, uK; uniform float uE, uG, uZ, uO, uF, uD; uniform vec4 uQ[${TEXTOS}];
out vec4 sal;
float sd(vec2 q){return texture(uS,q/uR).r;}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uR.y*uE-gl_FragCoord.y)/uE; float d=sd(p), px=1./uE;
  if(d<-${AIRE}.){sal=vec4(0.);return;}
  vec3 barro=vec3(.851,.467,.341), claro=vec3(1.,.93,.87);
  // Cuánto le llega del carnet, medido desde su borde, y hasta dónde se ha encendido el nombre.
  vec2 v=uL-p; float r=length(max(abs(v)-uK,0.)), c=uG/(uG+r); c*=c;
  float enc=1.-smoothstep(uZ-uG*.8,uZ,r), w=r-uO; c+=exp(-w*w/(uG*uG*.1))*step(0.,uO)*.9;
  vec2 dir=normalize(v), n=vec2(sd(p+vec2(1.+2.5*uF,0))-sd(p-vec2(1.+2.5*uF,0)),sd(p+vec2(0,1.+2.5*uF))-sd(p-vec2(0,1.+2.5*uF))); float l=length(n); n=l>.05?-n/l:vec2(0.);
  float mira=smoothstep(-.3,1.,dot(n,dir));
  // El destello cruza en diagonal, de la E a la N.
  float x=p.x+(uR.y-p.y)*.45-uD, k=uR.x*.05; float des=exp(-x*x/(k*k))+.35*exp(-x*x/(k*k*9.));
  float luz=(.42+1.1*c*(.35+.65*mira)+1.25*des)*enc;
  // Donde hay un texto encima, el brillo se aparta.
  float libre=1.; for(int i=0;i<${TEXTOS};i++){vec4 q=uQ[i];if(q.z<=0.)continue;vec2 b=abs(p-q.xy)-q.zw;libre*=mix(.16,1.,smoothstep(2.,30.,length(max(b,0.))));}
  luz*=libre;
  float cara=smoothstep(-px*.7,px*.7,d), g=.7+.9*uF;
  float filo=1.-smoothstep(g*.5,g*.5+px*1.3,abs(d-g*.5));
  vec3 tono=mix(barro*1.08,claro,clamp(luz*.75-.12,0.,1.));
  vec3 col=tono*filo*min(luz*1.15,1.25);
  // Resplandor: por fuera se abre y por dentro la luz entra un poco en la letra.
  float f=max(-d,0.), h=max(d,0.), corta=1.-smoothstep(${AIRE}.*.45,${AIRE}.,f);
  col+=barro*luz*(1.-cara)*corta*(.3*exp(-f/(5.*uF+1.))+.17*exp(-f/(22.*uF)));
  col+=barro*luz*cara*(.27*exp(-h/(6.*uF+1.))+.13*exp(-h/(34.*uF)));
  float a=.15*cara*(.4+.6*enc); col+=barro*a;
  float az=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); col=max(col+(az-.5)/255.,0.);
  sal=vec4(min(col,1.),max(a,filo*min(luz,1.)*.9));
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
function mide(g, txt) { g.font = `800 200px ${LETRA}`; let x = 0; const l = [...txt].map((c) => { const m = g.measureText(c), a = -m.actualBoundingBoxLeft, b = m.actualBoundingBoxRight, q = { c, x: x - a, w: b - a }; x += b - a + 200 * (c === "A" ? 0.012 : 0.045); return q; }), u = l.at(-1); return { l, w: (u.x + (-g.measureText(u.c).actualBoundingBoxLeft) + u.w) / 200, alto: g.measureText("E").actualBoundingBoxAscent / 200 }; }

/**
 * `grupos`: [{ txt, x0, x1, pega }], el hueco de cada trozo del nombre y a qué lado se arrima; `base`: dónde pisan; `alto`: lo más altas que pueden ser.
 */
export function crearNombre(lienzo, gpu) {
  const gl = gpu ? lienzo.getContext("webgl2", { alpha: true, antialias: false, depth: false, stencil: false }) : null;
  const tinta = document.createElement("canvas"), t2 = tinta.getContext("2d", { willReadFrequently: true });
  let W = 0, H = 0, y0 = 0, plan = null, u = {}, escala = 1, tarda = 16, cuenta = 0, listo = false, vez = 0, clave = "", onda = -1, T = 0, textos = new Float32Array(TEXTOS * 4);
  const L = { x: { x: 0, v: 0 }, y: { x: 0, v: 0 } }, alcance = { x: 0, v: 0 }; let visto = quieto;
  if (gl) {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn("nombre", gl.getProgramInfoLog(pr), gl.getShaderInfoLog(gl.getAttachedShaders(pr)[1])); return null; }
    gl.useProgram(pr); for (const k of ["uR", "uL", "uK", "uE", "uG", "uZ", "uO", "uF", "uD", "uQ"]) u[k] = gl.getUniformLocation(pr, k);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }

  function dibujaLetras(g, k, como = "fillText") { g.font = `800 ${plan.fs * k}px ${LETRA}`; g.textBaseline = "alphabetic"; for (const q of plan.letras) g[como](q.c, q.x * k, (plan.base - y0) * k); }
  function reparte(p) {
    const m = p.grupos.map((q) => ({ ...q, ...mide(t2, q.txt) })), fs = Math.min(p.alto / m[0].alto, ...m.map((q) => (q.x1 - q.x0) / q.w)), letras = [];
    for (const q of m) { const x = q.pega === "der" ? q.x1 - q.w * fs : q.pega === "izq" ? q.x0 : (q.x0 + q.x1 - q.w * fs) / 2; for (const c of q.l) letras.push({ c: c.c, x: x + (c.x * fs) / 200 }); }
    return { ...p, fs, letras, alta: fs * m[0].alto };
  }
  function mapa() {
    const k = Math.min(1.5, 1500 / W), tw = Math.round(W * k), th = Math.round(H * k);
    tinta.width = tw; tinta.height = th; t2.fillStyle = "#fff"; dibujaLetras(t2, k); const d = distancias(t2.getImageData(0, 0, tw, th).data, tw, th), b = new Float32Array(tw * th);
    for (let i = 0; i < b.length; i++) b[i] = clamp(d(i) / k, -MARGEN, MARGEN);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, tw, th, 0, gl.RED, gl.FLOAT, b);
  }
  /** Sin 3D: el mismo cuadro, pintado una vez. */
  function plano(x, y) {
    const k = Math.min(devicePixelRatio || 1, 2), g = lienzo.getContext("2d"); lienzo.width = W * k; lienzo.height = H * k; g.setTransform(k, 0, 0, k, 0, 0);
    const luz = (a, b, c) => { const q = g.createRadialGradient(x, y - y0, plan.carnet[0] * 0.4, x, y - y0, plan.radio * 2.6); q.addColorStop(0, a); q.addColorStop(0.4, b); q.addColorStop(1, c); return q; };
    g.lineJoin = "round"; g.shadowColor = "rgb(217 119 87/.75)"; g.shadowBlur = 26 * k; g.strokeStyle = luz("#ffe6d8", "#f0a584", "#c96c4d"); g.lineWidth = 3; dibujaLetras(g, 1, "strokeText"); g.globalCompositeOperation = "destination-out"; g.shadowColor = "rgb(0 0 0/.8)"; g.shadowBlur = 16 * k; g.fillStyle = "rgb(0 0 0/.8)"; for (const q of plan.textos()) g.fillRect(q.x - q.w - 6, q.y - q.h - y0, q.w * 2 + 12, q.h * 2);
    g.globalCompositeOperation = "source-over"; g.shadowBlur = 0; g.fillStyle = "#33211b"; dibujaLetras(g, 1); // el relleno tapa los cruces internos del trazo
  }
  const pon = () => { const px = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (W * H))) * escala; lienzo.width = Math.round(W * px); lienzo.height = Math.round(H * px); gl.viewport(0, 0, lienzo.width, lienzo.height); gl.uniform1f(u.uE, lienzo.width / W); };
  function pinta() { gl.uniform2f(u.uR, W, H); gl.uniform2f(u.uL, L.x.x, L.y.x - y0); gl.uniform2f(u.uK, plan.carnet[0] * 0.45, plan.carnet[1] * 0.4); gl.uniform1f(u.uG, plan.radio); gl.uniform1f(u.uZ, quieto ? 1e5 : alcance.x * (W * 0.75 + plan.radio)); gl.uniform1f(u.uO, onda); gl.uniform1f(u.uF, clamp(plan.alta / 330, 0.3, 1.2)); gl.uniform4fv(u.uQ, textos);
    // Un destello cada seis segundos; sin animaciones queda quieto a un lado del carnet.
    const vuelta = quieto ? 0.36 : (T % 6) / 2.6; gl.uniform1f(u.uD, (vuelta * 1.5 - 0.2) * W); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  return {
    /** Medidas nuevas; (x, y) es donde descansa el carnet. */
    async mide(w, p, x, y, listas) {
      const igual = [w, p.base(100), p.alto, x, y].join(); if (igual === clave) return; const este = ++vez; if (clave) { await new Promise((ok) => setTimeout(ok, 140)); if (este !== vez) return; } clave = igual; W = w; await Promise.race([document.fonts?.load(`800 100px ${LETRA}`), new Promise((ok) => setTimeout(ok, 1500))]).catch(() => {}); if (este !== vez) return;
      plan = reparte(p); plan.base = p.base(plan.alta, plan.fs); y0 = Math.round(plan.base - plan.alta - AIRE); H = Math.round(plan.alta + AIRE * 2); listas?.(plan.base); lienzo.style.cssText = `top:${y0}px;width:${W}px;height:${H}px`; if (!gl) return plano(x, y); L.x = { x, v: 0 }; L.y = { x: y, v: 0 }; mapa(); pon(); textos.fill(0); p.textos().slice(0, TEXTOS).forEach((q, i) => textos.set([q.x, q.y - y0, q.w, q.h], i * 4)); listo = true; pinta();
    },
    /** Un cuadro: la luz es el carnet, sin retraso apreciable. */
    cuadro(x, y, dt) {
      if (!gl || !listo) return; muelle(L.x, x, dt, 260, 26); muelle(L.y, y, dt, 260, 26); if (visto) T += dt; if (visto) muelle(alcance, 1, dt, 7, 5.2); if (onda >= 0) { onda += dt * W * 0.9; if (onda > W) onda = -1; }
      // Si el equipo no llega, baja la resolución por escalones; nunca se queda a tirones.
      tarda += (Math.min(dt * 1000, 120) - tarda) * 0.06; if (++cuenta > 45 && tarda > 23 && escala > 0.5) { escala = Math.max(0.5, escala * 0.8); cuenta = 0; tarda = 16; pon(); }
      pinta();
    },
    enciende() { visto = true; }, apaga() { visto = false; alcance.x = alcance.v = T = 0; }, /** Al girar el carnet, una onda de luz recorre el nombre. */ onda() { onda = 0; },
    get estado() { return { escala, tarda, w: lienzo.width, h: lienzo.height, plan, alcance: alcance.x }; },
    /** Lejos de la vista suelta su memoria. */ cerca(v) { if (!gl || !listo) return; if (v) { pon(); pinta(); } else lienzo.width = lienzo.height = 1; },
  };
}
