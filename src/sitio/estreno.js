// El atrezo del gran estreno: tres piezas que giran, se funden en una y dejan caer el aparato con la app de verdad.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { C, caja, cil, bola } from "./ropa.js";
import { clamp, lerp, smooth, quieto } from "./util.js";

const N = "#1d1a17", CR = "#f6efe2";
const calendario = () => [C(caja(10.4, 9.4, 1.7, 0, -0.5, 0, 0.6), CR), C(caja(10.6, 2.5, 1.9, 0, 3.4, 0, 0.6), "#d97757"), ...[-2.8, 2.8].map((x) => C(cil(0.36, 0.36, 2.2, 4.9, x, 0, 10), N)), ...[0, 1, 2].flatMap((f) => [0, 1, 2, 3].map((c) => C(caja(1.5, 1.3, 0.4, -3.3 + c * 2.2, 0.9 - f * 2, 0.95, 0.2), f === 1 && c === 2 ? "#7fae5c" : "#d8cdb8")))];
const portatil = () => [C(caja(12, 0.8, 7.6, 0, -3.8, 1.6, 0.35), "#c9ced6"), C(caja(9.6, 0.2, 3.6, 0, -3.35, 0.9, 0.1), "#4b515c"), C(caja(3, 0.2, 1.7, 0, -3.35, 4, 0.1), "#aab1bc"), ...[[caja(11.4, 7.8, 0.6, 0, 3.9, 0, 0.5), "#c9ced6"], [caja(10.4, 6.7, 0.3, 0, 3.95, 0.25, 0.2), "#28415f"], [caja(5.4, 0.7, 0.2, -1.8, 5.8, 0.45, 0.1), "#8fc0ec"], [caja(7.6, 0.5, 0.2, -0.7, 4.5, 0.45, 0.1), "#6a9bcc"], [caja(6.2, 0.5, 0.2, -1.4, 3.3, 0.45, 0.1), "#6a9bcc"], [caja(2.2, 1, 0.2, -3.4, 1.9, 0.45, 0.2), "#a9bd8b"]].map(([g, c]) => C(g.rotateX(-0.2).translate(0, -3.6, -2.1), c))];
const alerta = () => [C(new THREE.CylinderGeometry(6.4, 6.4, 1.7, 3).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(0, -0.6, 0), "#efb43f"), C(new THREE.CylinderGeometry(5, 5, 2, 3).rotateX(Math.PI / 2).rotateZ(Math.PI).translate(0, -0.6, 0), "#ffcf66"), C(caja(1.1, 3.6, 2.5, 0, 0.9, 0, 0.4), N), C(caja(1.2, 1.2, 2.5, 0, -2, 0, 0.5), N), ...[[5, 3.6, 1.25], [-5.2, 2.6, 0.85], [3.7, 5.6, 0.7]].map(([x, y, r]) => C(new THREE.OctahedronGeometry(r).scale(0.72, 1.35, 0.72).translate(x, y, 0.8), "#c9a7ff"))];

/** `pon(geo, mat)` añade a la escena; `mat(vs, fs, op)` crea materiales con los uniformes de la sala. */
export function crearEstreno({ escena, pon, mat, VS, celular, PW, PH, PY, marca, asientos, puntos }) {
  const g0 = new THREE.Group(), uL = { value: 1 };
  const mI = mat(VS, `varying vec3 vW,vN2,vI; uniform float uL; void main(){vec3 n=normalize(vN2),v=normalize(cameraPosition-vW); float k=max(0.,dot(n,normalize(vec3(-.45,.7,.9)))); float b=pow(1.-max(0.,dot(n,v)),2.6); float e=pow(max(0.,dot(reflect(-normalize(vec3(-.45,.7,.9)),n),v)),26.); gl_FragColor=vec4((vI*(.2+.95*k)+vec3(.75,.85,1.)*b*.6+e*.35)*uL,1.);}`, { defines: { ROPA: "" }, u: { uL } });
  const T = [calendario, portatil, alerta].map((f) => { const m = pon(mergeGeometries(f()), mI, g0); m.scale.setScalar(0.001); m.visible = false; return { m, e: 0, x: 0, y: PY, z: 2, ry: 0 }; });

  /* ---- el aparato ---- */
  const AN = 6.4, AL = AN * 0.703, ap = new THREE.Group(), uG = { value: 0 }, uF = { value: 1 }, tx = new THREE.Texture(), uX = { value: tx }; tx.colorSpace = THREE.NoColorSpace; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.anisotropy = 8;
  pon(new RoundedBoxGeometry(AN + 0.42, AL + 0.42, 0.3, 5, 0.15), mat(`varying vec3 vN,vV; void main(){vec4 v=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-v.xyz;gl_Position=projectionMatrix*v;}`, `varying vec3 vN,vV; uniform float uF; void main(){vec3 n=normalize(vN); float b=pow(1.-abs(dot(n,normalize(vV))),2.2); float k=max(0.,n.y)*.5+max(0.,-n.x)*.3; gl_FragColor=vec4(vec3(.05,.05,.06)+vec3(.85,.9,1.)*(b*.75+k*.55),uF);}`, { transparent: true, u: { uF } }), ap);
  const cristal = pon(new THREE.PlaneGeometry(AN, AL), mat(`varying vec2 vU; void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `varying vec2 vU; uniform sampler2D uX; uniform float uG,uF; void main(){vec3 c=texture2D(uX,vU).rgb*1.12; float r=vU.x+vU.y*.45; c+=vec3(.9,.95,1.)*exp(-pow((r-uG)*9.,2.))*.55; c+=.05*smoothstep(.2,1.,vU.y); gl_FragColor=vec4(c,uF);}`, { transparent: true, u: { uX, uG, uF } }), ap); cristal.position.z = 0.162; ap.visible = false;

  /* ---- los rayos que salen por detrás ---- */
  const uR = { value: 0 }, rayos = pon(new THREE.PlaneGeometry(34, 24), mat(`varying vec2 vU; void main(){vU=(uv-.5)*vec2(34.,24.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `varying vec2 vU; uniform float uR,uT; uniform vec3 uC; void main(){float d=length(vU),a=atan(vU.y,vU.x); float r=.5+.5*sin(a*9.+uT*.35); r*=.5+.5*sin(a*14.-uT*.5+1.7); r=pow(r,1.4); float s=exp(-d*.17)*smoothstep(12.,4.,d); vec3 c=mix(vec3(1.,.97,.9),uC,.35); gl_FragColor=vec4(c*(r*s*.75+exp(-d*d*.09)*.55)*uR,1.);}`, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, u: { uR } })); rayos.visible = false; rayos.renderOrder = 3;

  /* ---- el público saca fotos ---- */
  const uFl = { value: 0 }; let fl;
  { const o = [], n = []; for (const a of asientos) { o.push(a.x + 0.4, a.y + 2, a.z - 0.7); n.push(Math.random()); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(o, 3)); g.setAttribute("aN", new THREE.Float32BufferAttribute(n, 1));
    const m = mat(`attribute float aN; uniform float uT,uPx,uFl; varying float vB; void main(){float k=floor(uT*3.1+aN*17.),h=fract(sin(k*12.9898+aN*78.233)*43758.5453),f=fract(uT*3.1+aN*17.); vB=step(.8,h)*exp(-f*7.)*uFl; vec4 v=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=vB>.01?min(uPx*2.2/-v.z,uPx*.13):0.;}`, `varying float vB; void main(){vec2 p=abs(gl_PointCoord-.5)*2.; float d=length(p); float s=pow(max(0.,1.-d),4.)+max(0.,1.-p.x*14.)*max(0.,1.-p.y)*.7+max(0.,1.-p.y*14.)*max(0.,1.-p.x)*.7; gl_FragColor=vec4(vec3(.92,.96,1.)*s*vB*1.3,1.);}`, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, u: { uFl, uPx: { value: 1 } } }); puntos.push(m); fl = new THREE.Points(g, m); fl.frustumCulled = false; fl.visible = false; fl.renderOrder = 10; }

  const est = { n: 0, t: 0, de: 0, av: 0, giro: 0, ap: { x: 0, y: 17, z: 3, e: 1, ry: 0 } }, LADO = [-1, 1, -1], X = celular ? 4 : 4.05, YI = PY + (celular ? 0.6 : 0.85);
  escena.add(g0, ap, fl);
  return {
    oculta() { for (const g of [g0, ap, fl, rayos]) g.visible = false; }, est,
    foto(im) { if (tx.image === im) return; tx.image = im; tx.needsUpdate = true; },
    /** 0 nada · 1 a 3 una pieza · 4 las tres girando · 5 se funden · 6 cae el aparato · 7 se vuelve pantalla. */
    va(n) { if (n === est.n) return; est.de = est.n; est.n = n; est.t = 0; if (n === 6) Object.assign(est.ap, { y: 17, ry: 0 }); if (quieto) est.t = 9; },
    cuadro(dt, t) {
      g0.visible = true; const n = est.n, f = quieto ? 1 : 1 - Math.exp(-7 * dt); est.t += dt; const s = est.t;
      est.av += ((n === 4 ? 2.2 + 7.5 * smooth(0.5, 5.2, s) : n === 5 ? 13 : 1.1) - est.av) * (quieto ? 1 : 1 - Math.exp(-2.5 * dt)); if (n === 4 || n === 5) est.giro += est.av * dt;
      T.forEach((q, i) => {
        const solo = n === i + 1, o = est.giro + (i * Math.PI * 2) / 3, junta = n === 5 ? 1 - smooth(0, 0.75, s) : 1, r = celular ? 4.7 : 5;
        const M = n === 4 || n === 5 ? { x: Math.sin(o) * r * junta, y: PY + 1 + Math.cos(o * 1) * 0.5 * junta, z: 2.2 + Math.cos(o) * 2.6 * junta, e: n === 5 ? 1.15 * (1 - smooth(0.45, 0.8, s)) : 1.02 } : { x: solo ? LADO[i] * X : LADO[i] * X, y: solo ? YI + Math.sin(t * 1.7 + i) * 0.14 : YI + (i < n - 1 ? 7 : -1), z: 2, e: solo ? 1.55 : 0 };
        const g = n === 4 || n === 5 ? (quieto || s > 0.7 ? 1 : 1 - Math.exp(-(4 + s * 26) * dt)) : f; q.x += (M.x - q.x) * g; q.y += (M.y - q.y) * g; q.z += (M.z - q.z) * g; q.e += (M.e - q.e) * f * (solo && !quieto ? 1.15 : 1);
        q.ry = n === 4 || n === 5 ? o * 1 : quieto ? -0.4 : solo ? s * 1.1 - 1.2 + (1 - smooth(0, 1, s)) * -5 : q.ry; q.m.visible = q.e > 0.02; q.m.position.set(q.x, q.y, q.z); q.m.rotation.set(0.1 + Math.sin(t * 0.9 + i) * 0.07, q.ry, 0); q.m.scale.setScalar(Math.max(0.001, q.e));
      });
      uL.value = n === 5 ? 1 + smooth(0, 0.6, s) * 2.2 : 1;
      // La caída: baja girando, frena y se queda flotando. Al salir, crece hasta ser la pantalla.
      const a = est.ap, cae = smooth(0, 1.7, s), YA = PY - (celular ? 1.1 : 1.15);
      if (n === 6) { a.x = 0; a.y = lerp(15.5, YA, 1 - Math.pow(1 - clamp(s / 1.7), 3)) + Math.sin(t * 1.3) * 0.12 * cae; a.z = 3; a.e = 1.24; a.ry = (1 - Math.pow(1 - clamp(s / 2.1), 3)) * Math.PI * 4 + Math.sin(t * 0.8) * 0.2 * cae; uF.value = 1; }
      else if (n === 7 && est.de === 6) { const k = smooth(0, 0.7, s); a.x = lerp(a.x, 0, k); a.y = lerp(a.y, PY + PH / 2 - (PW * 0.703) / 2, k); a.z = lerp(a.z, 0.5, k); a.e = lerp(a.e, PW / AN, k); a.ry = lerp(a.ry, Math.PI * 4, k); uF.value = 1 - smooth(0.6, 0.95, s); }
      else uF.value = Math.max(0, uF.value - dt * 4);
      ap.visible = (n === 6 || n === 7 || uF.value > 0.02) && est.ap.y < 15.4 && uF.value > 0.01 && (n === 6 || est.de === 6); ap.position.set(a.x, a.y, a.z); ap.rotation.set(n === 6 ? -0.06 : 0, a.ry, 0); ap.scale.setScalar(a.e); uG.value = ((t * 0.42) % 1) * 3.4 - 0.6;
      const lr = n === 6 ? smooth(0.05, 0.5, s) : n === 5 ? smooth(0.35, 0.8, s) * 0.55 * (1 - smooth(1.4, 3, s) * 0.6) : 0; uR.value += (lr - uR.value) * f; rayos.visible = uR.value > 0.01; rayos.position.set(0, n === 6 ? a.y : PY + 1, 0.6);
      uFl.value += ((n === 6 ? 1 : 0) - uFl.value) * (quieto ? 1 : 1 - Math.exp(-(n === 6 ? 3 : 1.2) * dt)); if (quieto) uFl.value = 0; fl.visible = uFl.value > 0.03;
    },
  };
}
