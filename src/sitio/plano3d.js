// El plano, en 3D: la hoja azul se dibuja, los edificios suben de sus líneas y solo el servicio que ya funciona se vuelve de verdad.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { vestido } from "./ropa.js";
import { trazar, PIEZAS, ACCESO, aro, CALLE } from "./plano.js";
import { clamp, lerp, smooth, quieto, respiro } from "./util.js";

/** En pantallas altas el texto va arriba y el dibujo debajo (la misma regla que en estilos.css). */
export const deArriba = (w, h) => w < 760 || w / h < 1.05;

const DISP = "'Plus Jakarta Sans Variable', 'Inter Variable', sans-serif", V3 = THREE.Vector3;
const AZUL = "#1a4fcb", LEJOS = "#123a9f", FOV = 26, G = Math.PI / 180, LISTO = 8.12, TOPE = 15;
const A = PIEZAS[ACCESO];

export async function crearPlano(lienzo, { alSuceso = () => {} } = {}) {
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: "high-performance" });
  const cel0 = innerWidth < 760; r.setPixelRatio(Math.min(devicePixelRatio || 1, cel0 ? 2 : 1.6)); r.setClearColor(LEJOS); r.localClippingEnabled = true;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping;
  const es = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 1, 600), liso = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
  const U = { uC: { value: new Array(9).fill(0) }, uD: { value: 0 }, uCorte: { value: 0 }, uPx: { value: new THREE.Vector2(1, 1) }, uDpr: { value: 1 }, uAzul: { value: new THREE.Color(AZUL) }, uLejos: { value: new THREE.Color(LEJOS) }, uCalor: { value: 0 }, uCasa: { value: new THREE.Vector2(A.x, A.z) }, uL: { value: new Array(9).fill(0) }, uTenue: { value: 0 } };
  U.uC.value[8] = 1;
  const pon = (g, m, p = es) => { const x = new THREE.Mesh(g, m); p.add(x); return x; };
  const lienzoTex = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); f?.(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { t, g, c }; };

  /* ---------- la hoja ---------- */
  const hoja = pon(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: "varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}", fragmentShader: /* glsl */ `
    uniform vec3 uAzul,uLejos; uniform vec2 uCasa; uniform float uCalor; varying vec3 vP;
    float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float ru(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
    float reja(vec2 p,float paso){vec2 q=p/paso,w=fwidth(q);vec2 g=abs(fract(q-.5)-.5)/max(w,1e-4);float l=1.-min(min(g.x,g.y),1.);return l*clamp(1.4-max(w.x,w.y)*3.2,0.,1.);}
    void main(){ vec2 p=vP.xz; float d=length(p*vec2(.92,1.)), lej=smoothstep(38.,150.,d);
      float papel=ru(p*.11)*.6+ru(p*.47+7.)*.3+ru(p*2.3)*.1; vec3 c=uAzul*(.86+.26*papel);
      float pl=exp(-abs(p.x+17.6)*2.6)*sign(p.x+17.6)+exp(-abs(p.x-17.6)*2.6)*sign(17.6-p.x)+exp(-abs(p.y-1.)*2.6)*sign(p.y-1.); c*=1.+pl*.1;
      c+=vec3(.55,.68,1.)*(reja(p,2.)*.05+reja(p,10.)*.1)*(1.-lej);
      float q=length(p-uCasa-vec2(0.,2.)); c=mix(c,vec3(1.,.6,.33),uCalor*(.33*exp(-q*q*.014)));
      c=mix(c,uLejos,lej); gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` }));
  hoja.renderOrder = -2;

  await respiro();
  /* ---------- caras y líneas ---------- */
  const plan = trazar(cel0), VERT = "uniform float uC[9];uniform float uL[9];uniform float uCorte;";
  {
    const n = plan.car.length, p = new Float32Array(n * 18), a = new Float32Array(n * 18); let k = 0;
    for (const [i, tono, ...q] of plan.car) for (const j of [0, 1, 2, 0, 2, 3]) { p.set(q[j], k * 3); a.set([i, tono, q[j][1]], k * 3); k++; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aI", new THREE.BufferAttribute(a, 3));
    const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4, vertexShader: VERT + /* glsl */ `attribute vec3 aI; varying float vC,vI,vTo,vLu; varying vec3 vP;
      void main(){ float c=uC[int(aI.x+.5)]; vec3 p=position; p.y=p.y*c+.02; vC=c; vLu=uL[int(aI.x+.5)]; vI=aI.x; vTo=aI.y; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: /* glsl */ `uniform vec3 uAzul,uLejos; uniform float uCorte; varying float vC,vI,vTo,vLu; varying vec3 vP;
      void main(){ if(vC<.02) discard; bool yo=abs(vI-1.)<.5; if(yo&&vP.y<uCorte+.01) discard;
        float l=vTo<.5?1.22:vTo<1.2?.9:vTo<1.5?1.02:vTo<2.5?.66:.5; vec3 c=uAzul*l*(.84+.3*clamp(vP.y/22.,0.,1.));
        if(vTo>1.6){ float q=(vP.x+vP.z+vP.y)*1.35, w=fwidth(q); float t=1.-min(abs(fract(q)-.5)/max(w,1e-4),1.); c+=vec3(.3,.42,.8)*t*.12*clamp(1.6-w*3.,0.,1.); }
        c=mix(c,vec3(.34,.6,1.)*(.7+.5*l),vLu*(.62-.35*clamp(vP.y/22.,0.,1.))); c=mix(c,uLejos,smoothstep(45.,190.,length(vP.xz))*.7); gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` });
    pon(g, m).frustumCulled = false;
  }
  {
    const N = plan.lin.length / 11, g = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(plan.lin, 11);
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute("aA", new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute("aB", new THREE.InterleavedBufferAttribute(b, 3, 3)); g.setAttribute("aM", new THREE.InterleavedBufferAttribute(b, 4, 6)); g.setAttribute("aTi", new THREE.InterleavedBufferAttribute(b, 1, 10)); g.instanceCount = N;
    const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VERT + /* glsl */ `
      attribute vec3 aA,aB; attribute vec4 aM; attribute float aTi; uniform float uD,uDpr,uTenue; uniform vec2 uPx; varying float vL,vO,vW,vY,vI;
      void main(){ float c=uC[int(aM.x+.5)]; vec3 a=aA,b=aB; a.y=a.y*c+.03; b.y=b.y*c+.03; float k=clamp((uD-aM.y)/.2,0.,1.); k=k*k*(3.-2.*k); b=mix(a,b,k);
        vec4 va=viewMatrix*vec4(a,1.),vb=viewMatrix*vec4(b,1.); if(va.z>-1.01&&vb.z<-1.01) va=mix(va,vb,(-1.01-va.z)/(vb.z-va.z)); else if(vb.z>-1.01&&va.z<-1.01) vb=mix(vb,va,(-1.01-vb.z)/(va.z-vb.z));
        vec4 A=projectionMatrix*va,B=projectionMatrix*vb; vec2 d=(B.xy/B.w-A.xy/A.w)*uPx; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.); vec2 n=vec2(-d.y,d.x);
        vec4 P=mix(A,B,position.x); float lejos=clamp(80./P.w,.55,1.7), w=max(aM.z*lejos,.9)*uDpr*.5+.75; P.xy+=(n*position.y+d*(position.x*2.-1.)*.35)*w/uPx*2.*P.w; gl_Position=P; if(k<=0.||max(va.z,vb.z)>-1.) gl_Position=vec4(2.,2.,2.,1.);
        vL=position.y*w; vW=w-.75; vO=aM.w*min(1.,aM.z*lejos/.9)*clamp(1.35-P.w/330.,.25,1.); vO*=1.-uTenue*.55*step(aM.x,.5)-uTenue*.55*step(1.5,aM.x); if(aTi>.5) vO*=1.-clamp(c*5.,0.,1.); else if(aM.x<7.5&&c<.02&&aA.y+aB.y>.2) vO*=.55; vY=mix(a.y,b.y,position.x); vI=aM.x; }`, fragmentShader: /* glsl */ `
      uniform float uCorte; varying float vL,vO,vW,vY,vI; void main(){ if(abs(vI-1.)<.5&&vY<min(uCorte,8.2)-.02) discard; float a=vO*clamp(vW+.75-abs(vL),0.,1.); if(a<.004) discard; gl_FragColor=vec4(vec3(.93,.96,1.),a); }` });
    const x = pon(g, m); x.frustumCulled = false; x.renderOrder = 2;
  }

  await respiro();
  /* ---------- letras en el papel ---------- */
  let letras;
  {
    const W = 2048, FH = 128, filas = PIEZAS.map((p) => p.id).concat("Eventos, RabbitMQ"), { t } = lienzoTex(W / 2, FH * 8, (g) => { g.fillStyle = "#fff"; g.textBaseline = "middle"; g.font = `700 76px ${DISP}`; filas.forEach((s, i) => { g.font = `700 ${i === 7 ? 62 : 80}px ${DISP}`; g.fillText(s, 8, FH * (i + 0.52), W / 2 - 16); }); });
    const donde = [[4.2, 33, 2], [17, 20.9, 2.1], [15.6, -2, 2.1], [-34.8, 22, 2.1], [-34.8, -2.2, 2.1], [-19, -36.8, 2.1], [2.4, -36.8, 2.1], [-7.8, 7.5, 1.9]], p = [], u = [];
    donde.forEach(([x, z, h], i) => { const w = h * 8, a = [[x, z - h / 2, 0, 1], [x, z + h / 2, 0, 0], [x + w, z + h / 2, 1, 0], [x + w, z - h / 2, 1, 1]]; for (const j of [0, 1, 2, 0, 2, 3]) { p.push(a[j][0], 0.03, a[j][1]); u.push(a[j][2], 1 - (i + 1 - a[j][3]) / 8); } });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2));
    letras = pon(g, liso("#ffffff", { map: t, transparent: true, depthWrite: false, opacity: 0 })); letras.renderOrder = 1;
  }

  await respiro();
  /* ---------- el edificio de verdad ---------- */
  const casa = new THREE.Group(); casa.position.set(A.x, 0, A.z); es.add(casa);
  const plano = new THREE.Plane(new V3(0, -1, 0), 0), corta = [plano], mate = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, clippingPlanes: corta, clipShadows: true, ...o });
  const tinte = (g, c) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute("uv"); const q = new THREE.Color(c), n = g.getAttribute("position").count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([q.r, q.g, q.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g; };
  const solido = [], brilla = [];
  const B = (c, x0, y0, z0, x1, y1, z1, { red = 0, luz = false } = {}) => { const w = x1 - x0, h = y1 - y0, d = z1 - z0; (luz ? brilla : solido).push(tinte((red ? new RoundedBoxGeometry(w, h, d, 2, Math.min(red, w / 2.1, h / 2.1, d / 2.1)) : new THREE.BoxGeometry(w, h, d)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c)); };
  const C = (c, x, y0, y1, z, ra, { rb = ra, n = 28, luz = false, giro = null } = {}) => { const g = new THREE.CylinderGeometry(rb, ra, y1 - y0, n); if (giro) g.rotateX(giro[0]).rotateZ(giro[1]); (luz ? brilla : solido).push(tinte(g.translate(x, (y0 + y1) / 2, z), c)); };
  const viga = (c, a, b, g = 0.12, a2 = solido) => { const p = new V3(...a), q = new V3(...b), l = p.distanceTo(q), geo = new THREE.BoxGeometry(g, g, l); geo.applyMatrix4(new THREE.Matrix4().lookAt(q, p, new V3(0.01, 1, 0.02))); a2.push(tinte(geo.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2), c)); };
  const HORM = "#efe7d8", MAD = "#d2ab7a", MADO = "#7d5233", ACERO = "#d9683f", GRIS = "#5a6478", TINTA = "#20253a", ORO = "#f2b441";
  // Losas, muros y escalones.
  B(HORM, -8, 0, -5, 8, 0.3, 5.2); B(MAD, -7.3, 0.3, -4.2, 7.6, 0.36, 4.6); B(HORM, -7.7, 3.9, -4.6, 7.7, 4.2, 4.7); B("#d9b98a", -7.3, 4.2, -4.2, 7.6, 4.26, 4.6); B(HORM, -7.7, 7.8, -4.6, 7.7, 8.1, 4.7);
  B(HORM, -7.6, 0.3, -4.5, 7.6, 7.8, -4.2); B(HORM, -7.6, 0.3, -4.2, -7.3, 7.8, 4.5); B("#7fa898", -7.3, 0.36, -4.2, 2, 3.9, -4.14); B("#2c3a5e", 2.2, 0.36, -4.2, 7.6, 3.9, -4.14); B("#f0c878", -7.3, 4.26, -4.2, 7.6, 7.8, -4.14); B("#6b9384", -7.3, 0.36, -4.2, -7.24, 3.9, 4.5); B("#dfb565", -7.3, 4.26, -4.2, -7.24, 7.8, 4.5);
  for (const y of [0.3, 4.2]) for (const z of [-4.4, 0, 4.4]) B(HORM, 7.3, y, z - 0.15, 7.6, y + 3.6, z + 0.15); B("#bfe0ea", 7.42, 0.3, -4.2, 7.48, 3.9, 4.3); B(HORM, 2, 0.36, -4.2, 2.2, 3.9, -0.6); B(HORM, 2, 2.9, -0.6, 2.2, 3.9, 1.4);
  for (let k = 0; k < 2; k++) B("#d8cfbf", -4 - k * 0.5, 0, 5.2 + k * 0.6, 1.5 + k * 0.5, 0.2 - k * 0.1, 5.8 + k * 0.6);
  for (const y of [0.36, 4.26]) for (let k = 1; k < 15; k++) B(y < 1 ? "#bb9363" : "#c4a071", -7.3 + k, y + 0.001, -4.1, -7.27 + k, y + 0.006, 4.6);
  // Piso 1: recepción y bóveda de la base de datos.
  B(MADO, -5.6, 0.36, -0.4, -1.4, 1.42, 0.5, { red: 0.08 }); B("#f6efe2", -5.8, 1.42, -0.55, -1.2, 1.56, 0.65, { red: 0.05 }); B(ACERO, -5.6, 0.6, 0.5, -1.4, 0.72, 0.54); B(TINTA, -5.5, 1.8, -0.3, -4.5, 2.4, -0.22, { red: 0.05 }); B(TINTA, -5.1, 1.56, -0.32, -4.9, 1.84, -0.24); B("#9fd0ff", -5.44, 1.86, -0.32, -4.56, 2.34, -0.3, { luz: true });
  for (const x of [-6.6]) { C("#c4633f", x, 0.36, 1, -3.3, 0.34, { rb: 0.44 }); for (let k = 0; k < 7; k++) { const g = new THREE.SphereGeometry(0.42, 8, 6).scale(0.38, 1.5, 0.38).translate(0, 0.62, 0).rotateZ(0.5).rotateY(k * 0.9); solido.push(tinte(g.translate(x, 1, -3.3), k % 2 ? "#4f8a4c" : "#6aa65a")); } }
  for (const z of [2.2, 3.4]) for (const x of [-1.2, 0.9]) { C(ORO, x, 0.36, 1.25, z, 0.05, { n: 10 }); C(ORO, x, 0.36, 0.42, z, 0.24, { n: 16 }); } for (const z of [2.2, 3.4]) viga("#c4413a", [-1.2, 1.15, z], [0.9, 1.15, z], 0.07);
  for (let k = 0; k < 3; k++) { C("#c9d3e6", 4.9, 0.55 + k * 0.92, 1.29 + k * 0.92, -1.4, 1.55, { n: 40 }); C("#7fd4ff", 4.9, 1.29 + k * 0.92, 1.47 + k * 0.92, -1.4, 1.42, { n: 40, luz: true }); } C("#8c98b4", 4.9, 0.36, 0.55, -1.4, 1.8, { n: 40 }); C("#e4eaf5", 4.9, 3.31, 3.42, -1.4, 1.5, { n: 40 });
  for (let k = 0; k < 4; k++) for (let j = 0; j < 5; j++) B(j % 3 ? "#7fd4ff" : "#ffc35c", 2.6 + k * 0.32, 0.9 + j * 0.5, -4.13, 2.74 + k * 0.32, 1 + j * 0.5, -4.1, { luz: true });
  // Tubos: suben los datos al taller y los bajan cifrados a la bóveda.
  C("#bcd9ea", -6.5, 0.36, 7.8, -2.6, 0.42, { n: 24 }); for (const y of [0.5, 3.7, 4.4, 7.6]) C(ORO, -6.5, y, y + 0.18, -2.6, 0.5, { n: 24 }); C("#bcd9ea", 4.9, 3.42, 5.6, -1.4, 0.4, { n: 24 }); C(ORO, 4.9, 4.26, 4.46, -1.4, 0.52, { n: 24 });
  await respiro();
  // Piso 2: el taller que cifra las contraseñas y el tablero de pruebas.
  B(GRIS, -2.7, 4.26, -3, 2.3, 4.9, -0.2, { red: 0.12 }); B("#2f7f86", -2.4, 4.9, -2.8, 2, 6.9, -0.5, { red: 0.22 }); B("#f2b441", -2.44, 5.62, -0.56, 2.04, 5.8, -0.44); C("#9aa5ba", -1.6, 6.9, 7.35, -1.6, 0.35, { rb: 0.7 }); C("#9aa5ba", 1.1, 6.9, 7.5, -1.9, 0.16); B(TINTA, -1.9, 5.95, -0.5, 1.5, 6.65, -0.42, { red: 0.06 });
  B("#3d4660", 2.3, 4.7, -1.9, 4.7, 4.95, -0.9, { red: 0.05 }); B("#3d4660", -6.2, 4.7, -3, -2.7, 4.95, -2.2, { red: 0.05 }); for (let k = 0; k < 6; k++) C("#aeb8cc", 2.55 + k * 0.4, 4.85, 5.05, -1.4, 0.1, { giro: [0, 0], n: 10 });
  B(MADO, 5.4, 5.15, 1.4, 7.1, 5.25, 3.6); for (const z of [1.5, 3.5]) for (const x of [5.5, 7]) B(MADO, x - 0.05, 4.26, z - 0.05, x + 0.05, 5.15, z + 0.05); B("#f6efe2", 5.7, 5.25, 1.9, 6.5, 5.29, 2.6);
  // Lámparas.
  for (const [x, y, z] of [[-5, 3.9, 1], [4.9, 3.9, 1.6], [-4.6, 7.8, 1.4], [0, 7.8, 1.6], [4.6, 7.8, 1.6]]) { C(TINTA, x, y - 0.5, y, z, 0.025, { n: 6 }); C(TINTA, x, y - 0.72, y - 0.5, z, 0.4, { rb: 0.12, n: 18 }); C("#fff0c9", x, y - 0.76, y - 0.71, z, 0.33, { n: 18, luz: true }); }
  // Piso 3, a medias: la estructura del inicio de sesión.
  for (const x of [-7.4, -2.5, 2.5, 7.4]) { B(ACERO, x - 0.16, 8.1, -4.56, x + 0.16, 12, -4.24); if (x < 7) B(ACERO, x - 0.16, 8.1, 4.24, x + 0.16, x < 0 ? 12 : 10.4, 4.56); } B(ACERO, -7.6, 11.7, -4.52, 7.6, 12, -4.28); B(ACERO, -7.6, 11.7, 4.28, -2.3, 12, 4.52); for (const x of [-7.4, -2.5]) B(ACERO, x - 0.12, 11.72, -4.4, x + 0.12, 11.98, 4.4);
  for (const [a, b] of [[-7.4, -2.5], [2.5, 7.4]]) { viga("#b9532f", [a, 8.3, -4.4], [b, 11.7, -4.4], 0.12); viga("#b9532f", [b, 8.3, -4.4], [a, 11.7, -4.4], 0.12); }
  for (let k = 0; k < 5; k++) for (let j = 0; j < 5 - (k > 2 ? k : 0); j++) B(j % 2 ? "#c06a48" : "#cf7a55", -7.25 + j * 0.95 + (k % 2) * 0.2, 8.12 + k * 0.34, -4.2, -6.38 + j * 0.95 + (k % 2) * 0.2, 8.42 + k * 0.34, -3.9);
  B(MADO, 3.4, 8.1, 1.4, 5.6, 8.25, 3); for (let k = 0; k < 3; k++) B(ACERO, 3.5, 8.25 + k * 0.24, 1.7 + k * 0.12, 5.5, 8.45 + k * 0.24, 1.95 + k * 0.12); C("#d7cdbb", 1, 8.1, 8.9, -2.6, 0.45, { rb: 0.5 }); C("#d7cdbb", -0.2, 8.1, 8.7, -3, 0.4, { rb: 0.45 });
  // Andamio a la derecha.
  for (const y of [0, 2.6, 5.2, 7.8, 10.4]) { for (const x of [8.3, 9.7]) for (const z of [-1.4, 3.4]) if (y < 10) C("#aeb8cc", x, y, y + 2.6, z, 0.06, { n: 8 }); if (y) { B(MAD, 8.2, y - 0.06, -1.5, 9.8, y + 0.02, 3.5); viga("#aeb8cc", [9.75, y + 0.9, -1.4], [9.75, y + 0.9, 3.4], 0.06); } if (y < 10) viga("#8d99b1", [9.75, y, -1.4], [9.75, y + 2.6, 3.4], 0.05); }
  // Conos y vallas en la acera.
  for (const [x, z] of [[-6.6, 6.6], [-5.6, 7.2], [3.4, 6.8], [4.4, 6.5]]) { C("#ff7a3d", x, 0.06, 0.7, z, 0.24, { rb: 0.06, n: 14 }); C("#fff6e8", x, 0.3, 0.45, z, 0.18, { rb: 0.14, n: 14 }); B("#ff7a3d", x - 0.3, 0, z - 0.3, x + 0.3, 0.06, z + 0.3); }
  const M1 = mate(), M2 = liso("#ffffff", { vertexColors: true, clippingPlanes: corta }), obra = pon(mergeGeometries(solido), M1, casa), focos = pon(mergeGeometries(brilla), M2, casa); obra.castShadow = obra.receiveShadow = true;
  solido.length = brilla.length = 0;

  await respiro();
  /* La grúa. */
  let pluma, gancho, cable; const grua = new THREE.Group(); grua.position.set(11.6, 0, -4.2); casa.add(grua);
  { const H = 19.5, m = []; for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) viga(ORO, [x, 0, z], [x, H, z], 0.13, m); for (let y = 0; y < H - 0.6; y += 1.1) { viga("#d39a30", [-0.45, y, 0.45], [0.45, y + 1.1, 0.45], 0.07, m); viga("#d39a30", [0.45, y, -0.45], [0.45, y + 1.1, 0.45], 0.07, m); viga("#d39a30", [-0.45, y, -0.45], [-0.45, y + 1.1, 0.45], 0.07, m); } B("#c9c2b4", -1.2, 0, -1.2, 1.2, 0.5, 1.2); m.push(...solido.splice(0)); const p = pon(mergeGeometries(m), M1, grua); p.castShadow = true;
    pluma = new THREE.Group(); pluma.position.y = H; grua.add(pluma); const j = []; for (const z of [-0.35, 0.35]) viga(ORO, [-5.5, 0, z], [16, 0, z], 0.12, j); viga(ORO, [-0.5, 1.1, 0], [15.6, 0.9, 0], 0.12, j); for (let x = 0; x < 15.6; x += 1.2) { viga("#d39a30", [x, 0, 0.35], [x + 0.6, 1, 0], 0.06, j); viga("#d39a30", [x + 0.6, 1, 0], [x + 1.2, 0, -0.35], 0.06, j); } viga(ORO, [0, 0, 0], [0, 3.4, 0], 0.2, j); viga(GRIS, [0, 3.3, 0], [11, 1, 0], 0.05, j); viga(GRIS, [0, 3.3, 0], [-5, 0.1, 0], 0.05, j); B(GRIS, -5.6, -1.3, -0.7, -4, 0.1, 0.7); B("#fff1d6", 0.5, -1.5, 0.3, 1.9, -0.1, 1.5, { red: 0.1 }); B(TINTA, 1.86, -1.2, 0.5, 1.94, -0.4, 1.3); j.push(...solido.splice(0)); pon(mergeGeometries(j), M1, pluma).castShadow = true;
    gancho = new THREE.Group(); pluma.add(gancho); const k = []; B(TINTA, -0.2, -0.25, -0.2, 0.2, 0.1, 0.2); viga(GRIS, [0, -0.2, 0], [-1.4, -1.2, 0], 0.04, k); viga(GRIS, [0, -0.2, 0], [1.4, -1.2, 0], 0.04, k); B(ACERO, -2, -1.45, -0.16, 2, -1.2, 0.16); k.push(...solido.splice(0)); pon(mergeGeometries(k), M1, gancho).castShadow = true;
    cable = pon(new THREE.CylinderGeometry(0.025, 0.025, 1, 6).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: TINTA, clippingPlanes: corta }), pluma); }

  await respiro();
  /* Pantallas y rótulos. */
  const cartel = (w, h, x, y, z, px, f, g = casa) => { const T = lienzoTex(Math.round(w * px), Math.round(h * px), f), m = pon(new THREE.PlaneGeometry(w, h), liso("#ffffff", { map: T.t, clippingPlanes: corta, transparent: true }), g); m.position.set(x, y, z); T.m = m; return T; };
  B(TINTA, -3.1, 8.1, 4.62, 3.1, 9.3, 4.78, { red: 0.08 }); { const p = pon(mergeGeometries(solido.splice(0)), M1, casa); p.castShadow = true; }
  cartel(5.8, 1, 0, 8.7, 4.8, 110, (g) => { g.fillStyle = "#fff4e2"; g.font = `800 82px ${DISP}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("auth-service", 319, 58); });
  B(TINTA, -2.6, 1.14, -4.12, 1.6, 2.66, -4.02, { red: 0.08 }); B(TINTA, 5.2, 5.2, -4.12, 7.1, 7.3, -4.04, { red: 0.06 }); pon(mergeGeometries(solido.splice(0)), M1, casa);
  const visor = cartel(4, 1.36, -0.5, 1.9, -4, 137.5), hash = cartel(3.2, 0.58, -0.2, 6.3, -0.4, 120); cartel(1.7, 1.9, 6.15, 6.25, -4.02, 130, (g) => { g.fillStyle = "#f8f3e8"; g.fillRect(0, 0, 221, 247); g.strokeStyle = "#3f8f5b"; g.lineWidth = 13; g.lineCap = "round"; g.lineJoin = "round"; for (const y of [66, 172]) { g.beginPath(); g.moveTo(30, y); g.lineTo(50, y + 21); g.lineTo(86, y - 24); g.stroke(); g.fillStyle = "#20253a"; g.fillRect(108, y - 20, 84, 11); g.fillStyle = "#b7ae9c"; g.fillRect(108, y + 4, 60, 9); } });
  cartel(1.7, 0.5, 4.9, 2, 0.22, 150, (g) => { g.fillStyle = "#20253a"; g.beginPath(); g.roundRect(0, 0, 255, 75, 14); g.fill(); g.fillStyle = "#fff4e2"; g.font = `700 46px ${DISP}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("auth_db", 127, 38); });
  function ponVisor(a, b, c = "#9fd0ff") { const { g, t } = visor; g.fillStyle = "#0f1526"; g.fillRect(0, 0, 550, 171); g.fillStyle = c; g.font = `800 66px ${DISP}`; g.textBaseline = "middle"; g.fillText(a, 26, 62, 500); g.fillStyle = "#c9d5ee"; g.font = `600 38px ${DISP}`; g.fillText(b, 28, 124, 490); t.needsUpdate = true; }
  const ABC = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789./"; let hashT = -1;
  function ponHash(n) { if (n === hashT) return; hashT = n; const { g, t } = hash; g.fillStyle = "#0f1526"; g.fillRect(0, 0, 384, 70); g.fillStyle = "#ffc35c"; g.font = "600 34px ui-monospace, Menlo, Consolas, monospace"; g.textBaseline = "middle"; let s = "$2a$10$"; for (let i = 0; i < 11; i++) s += ABC[(n * 31 + i * i * 17 + i * n * 7) % ABC.length]; g.fillText(s, 12, 37, 360); t.needsUpdate = true; }
  ponVisor("POST", "/auth/register"); ponHash(0);

  /* La carta que viaja. */
  const carta = new THREE.Group(); casa.add(carta); { const g = mergeGeometries([tinte(new RoundedBoxGeometry(0.92, 0.6, 0.09, 2, 0.04), "#fffaf0"), tinte(new THREE.BoxGeometry(0.92, 0.13, 0.1).translate(0, 0.16, 0), "#2f6fe0"), tinte(new THREE.BoxGeometry(0.42, 0.06, 0.1).translate(-0.15, -0.06, 0), "#9aa5ba"), tinte(new THREE.BoxGeometry(0.3, 0.06, 0.1).translate(-0.21, -0.17, 0), "#c4ccda")]); pon(g, mate({ clippingPlanes: null, emissive: "#ffffff", emissiveIntensity: 0.12 }), carta).castShadow = true; } carta.visible = false;

  await respiro();
  /* ---------- la gente ---------- */
  const gente = [], trajes = {};
  const actor = (traje, x, y, z, ry, f = null, sitio = "casa", esc = 1) => gente.push({ traje, x, y, z, ry, f, sitio, esc, a: Math.random() * 6 });
  const CASCO = [["casco", "#ffc845"]], paso = (t, a, v = 9) => Math.abs(Math.sin(t * v + a)) * 0.09;
  actor("caja", -3, 0.36, -1.3, 0, (q, t) => { q.y += Math.sin(t * 5 + q.a) > 0.4 ? 0.05 : 0; q.rz = Math.sin(t * 1.3) * 0.03; });
  actor("azul", -0.2, 0.36, 2.8, -2.4, (q, t) => { q.y += viaje ? paso(t, 0, 7) : 0; q.ry += Math.sin(t * 0.7) * 0.12; }); actor("mochila", 1.2, 0.36, 4, -2.7, (q, t) => { q.ry += Math.sin(t * 0.6 + 2) * 0.25; });
  actor("operario", -3.7, 4.26, 0.9, 2.6, (q, t) => { q.y += paso(t, 1, 5); q.rz = Math.sin(t * 5) * 0.05; }); actor("gafas", 4.2, 4.26, 2.4, 1.3, (q, t) => { q.rz = Math.sin(t * 1.1) * 0.04; }); actor("gafas", 3.1, 0.36, 1.3, 2.6, (q, t) => { q.ry += Math.sin(t * 0.5) * 0.4; });
  actor("casco", -4.8, 8.1, 1.4, 2.7, null); actor("casco", 1.6, 8.1, -3, 2.2, (q, t) => { q.y += paso(t, 0, 6); }); actor("casco", 6.2, 8.1, 0.6, -0.9, (q, t) => { q.rz = Math.sin(t * 2) * 0.05; }); actor("casco", -1, 8.1, 3, 0, (q, t) => { const u = Math.sin(t * 0.28); q.x += u * 3; q.ry = Math.cos(t * 0.28) > 0 ? 1.57 : -1.57; q.y += paso(t, 0); });
  actor("casco", 9, 5.22, 1.8, 0.7, (q, t) => { q.y += paso(t, 2, 4); }); actor("casco", 9, 10.42, 0.6, -0.8);
  // Por el plano, midiendo lo que falta. Sus coordenadas son las de la hoja.
  const camina = (pts, v, ida) => { const d = [0]; for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const T = d.at(-1); return (q, t) => { let u = (t * v + ida) % (T * 2), s = 1; if (u > T) { u = 2 * T - u; s = -1; } let i = 1; while (i < d.length - 1 && d[i] < u) i++; const k = (u - d[i - 1]) / (d[i] - d[i - 1]), a = pts[i - 1], b = pts[i]; q.x = lerp(a[0], b[0], k); q.z = lerp(a[1], b[1], k); q.ry = Math.atan2((b[0] - a[0]) * s, (b[1] - a[1]) * s); q.y = paso(t, ida); }; };
  const vuelta = (() => { const p = aro(CALLE.ax, CALLE.az, CALLE.r, 9); return [...p, p[0]]; })(), ronda = (ida, v = 1.5) => { let T = 0; const d = [0]; for (let i = 1; i < vuelta.length; i++) d.push((T += Math.hypot(vuelta[i][0] - vuelta[i - 1][0], vuelta[i][1] - vuelta[i - 1][1]))); return (q, t) => { const u = (t * v + ida * T) % T; let i = 1; while (d[i] < u) i++; const k = (u - d[i - 1]) / (d[i] - d[i - 1]), a = vuelta[i - 1], b = vuelta[i]; q.x = lerp(a[0], b[0], k); q.z = lerp(a[1], b[1], k); q.ry = Math.atan2(b[0] - a[0], b[1] - a[1]); q.y = paso(t, ida * 9); }; };
  for (const k of [0, 0.02, 0.5, 0.77]) actor("casco", 0, 0, 0, 0, ronda(k), "hoja", 1.25);
  actor("casco", 0, 0, 0, 0, camina([[1.4, 58], [1.4, 30], [1.4, 14]], 1.6, 0), "hoja", 1.25); actor("casco", 0, 0, 0, 0, camina([[-34, 17.8], [-30, 19], [-14.4, 19.4]], 1.1, 9), "hoja", 1.25); actor("casco", 0, 0, 0, 0, camina([[-15.4, -6.6], [-15.4, -20]], 1.2, 3), "hoja", 1.25); actor("casco", 0, 0, 0, 0, camina([[15.2, -4.4], [32, -4.2]], 1.4, 5), "hoja", 1.25);
  for (const [x, z, ry] of [[-10, 24, 2.2], [11.5, 22.6, -0.4], [2, -20.4, 2.8], [-6, 3.4, 0.6], [5.4, -3, -2]]) actor("casco", x, 0, z, ry, (q, t) => { q.ry += Math.sin(t * 0.45 + x) * 0.35; q.rz = Math.sin(t * 1.7 + z) * 0.03; }, "hoja", 1.25);
  const ROPA = { casco: CASCO, caja: [["gorra", "#4f86c6"], ["corbatin", "#4f86c6"]], azul: [["mochila", "#4f86c6"]], mochila: [["boina", "#7fae5c"], ["mochila", "#efb43f"]], operario: [["audifonos", "#3fae9f"], ["delantal", "#d64c3f"]], gafas: [["redondas", "#d9dce2"], ["cuello", "#17161a"]] };
  for (const k in ROPA) {
    await respiro();
    const g = vestido(ROPA[k]), c = g.getAttribute("aCol"), q = new THREE.Color(); for (let i = 0; i < c.count; i++) { q.setRGB(c.getX(i), c.getY(i), c.getZ(i), THREE.SRGBColorSpace); c.setXYZ(i, q.r, q.g, q.b); } g.setAttribute("color", c); g.deleteAttribute("aCol"); g.deleteAttribute("aT");
    const m = new THREE.InstancedMesh(g, mate({ clippingPlanes: null }), gente.filter((a) => a.traje === k).length); m.castShadow = true; m.frustumCulled = false; es.add(m); trajes[k] = { m, i: 0 };
  }
  const Mx = new THREE.Matrix4(), Qx = new THREE.Quaternion(), Ex = new THREE.Euler(), Px = new V3(), Sx = new V3(), W0 = { x: 0, y: 0, z: 0, ry: 0, rz: 0, a: 0 };
  function muevete(t, corte, hojaK) {
    for (const k in trajes) trajes[k].i = 0;
    for (const a of gente) {
      const q = W0; q.x = a.x; q.y = a.y; q.z = a.z; q.ry = a.ry; q.rz = 0; q.a = a.a; a.f?.(q, t); let e = a.esc; if (a.sitio === "casa") { e *= smooth(a.y + 0.6, a.y + 2, corte); q.x += A.x; q.z += A.z; } else e *= smooth(0, 1, hojaK);
      Mx.compose(Px.set(q.x, q.y, q.z), Qx.setFromEuler(Ex.set(0, q.ry, q.rz)), Sx.setScalar(Math.max(e, 0.0001))); const T = trajes[a.traje]; T.m.setMatrixAt(T.i++, Mx);
    }
    for (const k in trajes) trajes[k].m.instanceMatrix.needsUpdate = true;
  }

  await respiro();
  /* ---------- chispas, pulsos de eventos y línea de corte ---------- */
  const punto = lienzoTex(64, 64, (g) => { const d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, "#fff"); d.addColorStop(0.25, "rgba(255,255,255,.75)"); d.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = d; g.fillRect(0, 0, 64, 64); }).t;
  const puntos = (n, size) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: punto, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })); p.frustumCulled = false; p.renderOrder = 4; es.add(p); return { p, a: g.getAttribute("position"), c: g.getAttribute("color") }; };
  const chispas = puntos(44, 0.34), NP = cel0 ? 60 : 108, pulsos = puntos(NP, 2.4), estela = puntos(26, 0.8);
  /* Contratar a alguien (Selección) avisa a Empleados, y de ahí a Vacaciones, Nómina y Reportes: así está pensado. */
  const POR = { recruitment: [[-7.2, -20.4], [-7.2, -CALLE.az]], employee: [[CALLE.ax, -9], [17, -9]], leave: [[-CALLE.ax, 8], [-23, 8]], payroll: [[-CALLE.ax, -9], [-17, -9]], reporting: [[7, -CALLE.az], [7, -23]] };
  const porCalle = (a, b) => { const p = vuelta.slice(0, -1), cerca = (q) => p.reduce((m, w, i) => (Math.hypot(w[0] - q[0], w[1] - q[1]) < Math.hypot(p[m][0] - q[0], p[m][1] - q[1]) ? i : m), 0), i = cerca(a), j = cerca(b), n = p.length, s = (j - i + n) % n <= n / 2 ? 1 : -1, o = [a]; for (let k = i; k !== j; k = (k + s + n) % n) o.push(p[k]); o.push(p[j], b); return o; };
  const medida = (p) => { const d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { p, d, T: d.at(-1) }; };
  const R1 = medida([...POR.recruitment, ...porCalle(POR.recruitment[1], POR.employee[0]), POR.employee[1]]), R2 = ["leave", "payroll", "reporting"].map((k) => medida([POR.employee[1], ...porCalle(POR.employee[0], POR[k][0]), POR[k][1]]));
  const enRuta = (R, u, o) => { u = clamp(u, 0, R.T); let i = 1; while (i < R.d.length - 1 && R.d[i] < u) i++; const k = (u - R.d[i - 1]) / Math.max(1e-4, R.d[i] - R.d[i - 1]); o[0] = lerp(R.p[i - 1][0], R.p[i][0], k); o[1] = lerp(R.p[i - 1][1], R.p[i][1], k); };
  const o2 = [0, 0];
  function eventos(t, fuerza) {
    pulsos.p.visible = fuerza > 0.01; if (!pulsos.p.visible) { U.uL.value.fill(0); return; }
    const V = 15, T1 = R1.T / V, T2 = Math.max(...R2.map((q) => q.T)) / V, u = t % (T1 + T2 + 1.6), por = NP / 4; let n = 0;
    const luz = (i, t0) => { U.uL.value[i] = smooth(0, 0.3, u - t0) * (1 - smooth(0.5, 2.6, u - t0)) * fuerza; }; luz(5, 0); luz(2, T1); [3, 4, 6].forEach((i, k) => luz(i, T1 + 0.25 + R2[k].T / V));
    for (const [R, t0] of [[R1, 0], ...R2.map((q) => [q, T1 + 0.25])]) for (let k = 0; k < por; k++, n++) { const w = (u - t0) * V - k * 0.3, si = w > 0 && w < R.T; if (si) enRuta(R, w, o2); pulsos.a.setXYZ(n, si ? o2[0] : 0, si ? 0.5 : -50, si ? o2[1] : 0); const b = si ? (1 - k / por) ** 1.6 * fuerza : 0; pulsos.c.setXYZ(n, b, b * 0.95, b * 0.85); }
    pulsos.a.needsUpdate = pulsos.c.needsUpdate = true;
  }
  const filo = pon(new THREE.PlaneGeometry(17.6, 11.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "uniform float k;varying vec2 v;void main(){vec2 d=min(v,1.-v)*vec2(17.6,11.4);float m=min(d.x,d.y);float a=exp(-m*5.)*.9+.1;gl_FragColor=vec4(vec3(1.,.72,.42)*a*k,1.);}" }), casa); filo.renderOrder = 3;

  /* ---------- luces ---------- */
  es.add(new THREE.HemisphereLight("#eaf1ff", "#9a7a66", 1.75)); const sol = new THREE.DirectionalLight("#fff0d8", 2.7); sol.position.set(A.x - 15, 25, A.z + 19); sol.target.position.set(A.x, 3, A.z); sol.castShadow = true; sol.shadow.mapSize.set(cel0 ? 1024 : 2048, cel0 ? 1024 : 2048); Object.assign(sol.shadow.camera, { left: -17, right: 19, top: 21, bottom: -13, near: 4, far: 80 }); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.04; es.add(sol, sol.target);
  const bombillas = [[-3, 3, 2.4, 9], [4.4, 2.8, 1.6, 8], [-2.6, 6.9, 1.8, 9], [3.6, 6.9, 1.8, 8]].map(([x, y, z, d]) => { const l = new THREE.PointLight("#ffdcab", 0, d, 1.5); l.position.set(x, y, z); casa.add(l); return l; });
  const sombra = pon(new THREE.PlaneGeometry(44, 40).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: "#06164d", opacity: 0.42 })); sombra.position.set(A.x + 3, 0.012, A.z - 2); sombra.receiveShadow = true; sombra.renderOrder = -1;

  /* ---------- la petición de registro ---------- */
  let viaje = null; const correos = new Set(), P = (x, y, z) => new V3(x, y, z);
  const IDA = [[0, P(-0.8, 1.2, 9)], [0.55, P(-0.4, 1.9, 4.2)], [0.95, P(-3, 2.2, 1)], [1.2, P(-3, 2.2, 1)], [1.75, P(3.4, 2.6, 1)], [2.05, P(4.9, 2.4, 0.4)]];
  const NUEVO = [[2.35, P(4.9, 2.4, 0.4)], [2.9, P(-5.4, 1.4, -0.9)], [3.1, P(-6.5, 1.6, -1.9)], [3.65, P(-6.5, 5.7, -1.9)], [4, P(-3.4, 5.6, 0)], [4.25, P(-0.4, 5.4, 0.2)], [5.05, P(0.4, 5.4, 0.2)], [5.45, P(3.6, 5.5, -0.6)], [5.7, P(4.9, 5.2, -0.8)], [6.1, P(4.9, 3.6, -0.6)], [6.4, P(4.9, 2.4, 0.2)]], REPE = [[2.45, P(4.9, 2.4, 0.4)], [3, P(-3, 2.2, 1)], [3.25, P(-3, 2.2, 1)], [3.7, P(-0.4, 1.9, 4.2)], [4.3, P(-0.8, 1.2, 10)]];
  function pide(clave, correo) {
    if (viaje) return false; const repe = correos.has(clave); correos.add(clave);
    viaje = { t: 0, repe, K: [...IDA, ...(repe ? REPE : NUEVO)], visto: 0, sucesos: [[0.05, () => ponVisor("POST", "/auth/register")], [1.95, () => alSuceso("revisa")], ...(repe ? [[2.2, () => { ponVisor("409 Conflict", correo, "#ff8f7a"); alSuceso("409"); }]] : [[4, () => alSuceso("cifra")], [6.4, () => { ponVisor("201 Created", correo, "#8fe3a8"); alSuceso("201"); }]])] };
    if (quieto) { for (const s of viaje.sucesos) s[1](); viaje = null; pinta(); }
    return true;
  }
  const historia = Array.from({ length: 26 }, () => new V3(0, -50, 0));
  function lleva(dt, t) {
    if (viaje) {
      viaje.t += dt; const { K } = viaje; while (viaje.visto < viaje.sucesos.length && viaje.t >= viaje.sucesos[viaje.visto][0]) viaje.sucesos[viaje.visto++][1]();
      let i = 1; while (i < K.length - 1 && K[i][0] < viaje.t) i++; const [t0, a] = K[i - 1], [t1, b] = K[i], k = smooth(0, 1, (viaje.t - t0) / (t1 - t0)); carta.position.lerpVectors(a, b, k); carta.position.y += Math.sin(Math.PI * k) * Math.min(0.7, a.distanceTo(b) * 0.09); carta.rotation.set(0, Math.sin(viaje.t * 2.4) * 0.35, Math.sin(viaje.t * 3) * 0.1); carta.visible = viaje.t < K.at(-1)[0]; if (viaje.t > K.at(-1)[0] + 0.3) viaje = null;
    } else carta.visible = false;
    for (let i = 25; i > 0; i--) historia[i].copy(historia[i - 1]); if (carta.visible) historia[0].copy(carta.position).add(casa.position); else historia[0].set(0, -50, 0);
    for (let i = 0; i < 26; i++) { const h = historia[i], b = (1 - i / 26) ** 2 * 0.55; estela.a.setXYZ(i, h.x, h.y, h.z); estela.c.setXYZ(i, b, b * 0.78, b * 0.45); } estela.a.needsUpdate = estela.c.needsUpdate = true;
    ponHash(viaje && !viaje.repe && viaje.t > 4 && viaje.t < 5.3 ? 1 + Math.floor(t * 18) : Math.max(0, hashT));
  }

  await respiro();
  /* ---------- cámara ---------- */
  let AN = 1, AL = 1, prog = 0, suave = 0, t = 4, ant = 0, raf = 0, vivo = false, dib = quieto ? 1 : 0, chico = false, prueba = null; const rat = { x: 0, y: 0, sx: 0, sy: 0 };
  /* Cada toma: a dónde mira, giro, altura, ancho y alto que deben caber, y el hueco libre de texto (0 a 1). */
  function tomas() {
    const cel = !quieto && deArriba(AN, AL), med = AN < 1100, tx = cel || quieto ? 0 : med ? 0.2 : 0.17;
    return [
      { p: [0, 0, -3], az: 0, el: 89.5, w: cel ? 78 : 80, h: cel ? 88 : 82, sx: tx, sy: cel ? 0.17 : 0.025 },
      { p: [cel ? 0 : 1, 4, -3], az: -34, el: 33, w: cel ? 78 : 92, h: cel ? 60 : 68, sx: tx, sy: cel ? 0.19 : 0.03 },
      { p: [A.x + 0.6, cel ? 6.4 : 6.1, A.z], az: cel ? 12 : 17, el: cel ? 4 : 3, w: cel ? 20.4 : 25.5, h: cel ? 21 : 18, sx: cel ? -0.01 : med ? 0.2 : 0.18, sy: cel ? 0.22 : 0.01 },
      { p: [cel ? 0 : 1, 5, -3], az: 13, el: cel ? 32 : 25, w: cel ? 70 : 88, h: 60, sx: tx, sy: cel ? 0.29 : quieto ? 0 : 0.05 },
    ].map((k) => { const alto = Math.tan(FOV * G / 2) * 2, libreW = cel ? 1 : 1 - Math.abs(k.sx) * 2 * 0.98, libreH = cel ? 0.56 : 0.94; return { ...k, d: Math.max(k.w / (alto * (AN / AL) * libreW), k.h / (alto * libreH)) }; });
  }
  let K = [];
  const TR = [[0.12, 0.34], [0.42, 0.58], [0.75, 0.9]];
  function coloca(p) {
    const e = TR.map(([a, b]) => smooth(a, b, p)), i = p < TR[0][1] ? 0 : p < TR[1][1] ? 1 : 2, a = K[i], b = K[i + 1], k = e[i], m = (x, y) => lerp(x, y, k);
    const az = (m(a.az, b.az) + (quieto ? 0 : Math.sin(t * 0.13) * 1.6 * smooth(0.1, 0.3, p)) - rat.sx * 3 * smooth(0.1, 0.3, p)) * G, el = Math.min(89.5, m(a.el, b.el) + rat.sy * 1.6 * smooth(0.1, 0.3, p)) * G, d = Math.exp(m(Math.log(a.d), Math.log(b.d))), x = m(a.p[0], b.p[0]), y = m(a.p[1], b.p[1]), z = m(a.p[2], b.p[2]);
    cam.position.set(x + Math.sin(az) * Math.cos(el) * d, y + Math.sin(el) * d, z + Math.cos(az) * Math.cos(el) * d); cam.lookAt(x, y, z); cam.near = Math.max(1, d * 0.08); cam.far = d + 420;
    cam.setViewOffset(AN, AL, -m(a.sx, b.sx) * AN, -m(a.sy, b.sy) * AL, AN, AL);
    return e;
  }
  const rot = PIEZAS.map((q) => new V3(q.x, q.alto, q.z)), pisos = [P(A.x - 7.9, 6.2, A.z + 4.6), P(A.x - 7.9, 10.6, A.z + 4.6)], vv = new V3();
  const enPantalla = (v) => { vv.copy(v).project(cam); return { x: (vv.x + 1) / 2 * AN, y: (1 - vv.y) / 2 * AL }; };
  let alPintar = () => {};
  function pinta() {
    if (chico) return; const p = prueba ?? suave, e = coloca(p), sube = quieto && prueba == null ? 1 : null;
    U.uD.value = dib; for (let i = 0; i < 8; i++) { const o = i === 7 ? 0.05 : [0, 0.02, 0.05, 0.02, 0.04, 0.06, 0.08][i]; U.uC.value[i] = (sube ?? smooth(0.13 + o, 0.27 + o, p)) * (i === 0 || i === 7 ? 1 - smooth(0.42, 0.53, p) * (1 - smooth(0.77, 0.89, p)) : 1); }
    const corte = smooth(0.47, 0.62, p) * TOPE; U.uCorte.value = corte; plano.constant = corte; const calor = smooth(0.52, 0.66, p); U.uCalor.value = calor; U.uTenue.value = smooth(0.46, 0.57, p) * (1 - smooth(0.76, 0.86, p)); filo.position.y = corte; filo.material.uniforms.k.value = smooth(0.1, 1, corte) * (1 - smooth(TOPE - 2, TOPE - 0.2, corte)); filo.visible = filo.material.uniforms.k.value > 0.01; casa.visible = sombra.visible = corte > 0.01; sol.castShadow = casa.visible;
    for (const l of bombillas) l.intensity = 6.5 * calor; letras.material.opacity = smooth(0.55, 1, dib) * 0.92;
    pluma.rotation.y = 2.75 + Math.sin(t * 0.16) * 0.34; gancho.position.set(11.2 + Math.sin(t * 0.23) * 1.6, -4.6 + Math.sin(t * 0.31) * 1.1, 0); cable.position.set(gancho.position.x, 0, 0); cable.scale.y = -gancho.position.y;
    muevete(t, corte, smooth(0.55, 1, dib));
    for (let i = 0; i < 44; i++) { const f = i % 2, on = calor > 0.5 && Math.sin(t * 2.7 + f * 2.4) > -0.25, u = (t * 1.9 + i * 0.137) % 1, a = i * 2.39996, b = on ? 1 - u : 0; chispas.a.setXYZ(i, A.x + (f ? 2.3 : -5.4) + Math.cos(a) * u * 1.3, (f ? 8.9 : 9) + Math.sin(a * 3.1) * u * 0.7 - u * u * 1.1 + 0.25, A.z + (f ? -3.7 : 0.5) + Math.sin(a) * u * 1.1); chispas.c.setXYZ(i, b * 1.5, b * 1.05, b * 0.55); } chispas.a.needsUpdate = chispas.c.needsUpdate = true;
    eventos(t, quieto ? 0 : smooth(0.86, 0.94, p));
    r.render(es, cam); alPintar(p, e, rot, pisos, enPantalla);
  }
  function mide() { if (chico) return; AN = lienzo.clientWidth || 1; AL = lienzo.clientHeight || 1; r.setSize(AN, AL, false); cam.aspect = AN / AL; const d = r.getPixelRatio(); U.uPx.value.set(AN * d, AL * d); U.uDpr.value = d; K = tomas(); if (!raf) pinta(); }
  function bucle(now) { raf = vivo ? requestAnimationFrame(bucle) : 0; const dt = ant ? Math.min(0.05, (now - ant) / 1000) : 1 / 60; ant = now; t += dt; if (dibuja) dib = Math.min(1, dib + (dt / 2.6) * (prog > 0.1 ? 3 : 1)); suave += (prog - suave) * (1 - Math.exp(-7 * dt)); rat.sx += (rat.x - rat.sx) * (1 - Math.exp(-4 * dt)); rat.sy += (rat.y - rat.sy) * (1 - Math.exp(-4 * dt)); lleva(dt, t); pinta(); }
  let dibuja = quieto;
  // Los programas de la gráfica se preparan ahora, para que el edificio no dé un tirón al aparecer.
  AN = lienzo.clientWidth || 1; AL = lienzo.clientHeight || 1; K = tomas(); casa.visible = sombra.visible = true; await r.compileAsync(es, cam); await respiro(); prueba = 0.7; mide(); prueba = null; new ResizeObserver(mide).observe(lienzo);
  return {
    pide, sigue: (v) => { prog = v; if (quieto) { suave = v; if (!chico) pinta(); } }, salta: (v) => { prog = suave = v; }, dibuja: () => { dibuja = true; }, raton: (x, y) => { rat.x = x; rat.y = y; }, alPintar: (f) => { alPintar = f; pinta(); },
    vive: (v) => { vivo = v && !quieto; if (vivo && !raf) { ant = 0; raf = requestAnimationFrame(bucle); } },
    /** Lejos de la sección el lienzo suelta su memoria de vídeo. */
    cerca: (v) => { if (v === !chico) return; if (v) { chico = false; mide(); pinta(); } else { chico = true; r.setSize(2, 2, false); } },
    prueba: { r, es, cam, U, foto: (p, tt = 9, d = 1) => { prueba = p; dib = d; t = tt; pinta(); }, libre: () => { prueba = null; }, get dib() { return dib; } },
  };
}
