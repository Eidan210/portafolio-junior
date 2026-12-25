/**
 * El cielo y el aire de la portada: una cúpula con luna, estrellas, Vía Láctea y nubes finas (de día, sol y nubes), y la
 * bruma que se lleva los colores con la distancia. Las dos comparten el color del horizonte, así que el paisaje se funde con
 * el cielo sin una línea que lo corte, se mire por donde se mire.
 *
 * La bruma sustituye a la niebla recta de three (`fog_*`) en todos los materiales de esta página: crece con la distancia de
 * verdad (no con la profundidad en pantalla), se acuesta en el fondo del valle y se aclara hacia la luna.
 */
import * as THREE from "three";
import type { Part } from "@/scene/ctx";

/** Hacia dónde está la luna vista desde la tarima: a la izquierda del encuadre de casa, baja sobre el lago. */
export const LUNA_AZ = 0.8;
const EL = 0.074;
export const LUNA = new THREE.Vector3(-Math.sin(LUNA_AZ) * Math.cos(EL), Math.sin(EL), -Math.cos(LUNA_AZ) * Math.cos(EL));
/** De donde llega su luz: el mismo lado, pero más alta (para que las sombras no midan media colina). */
export const LUZ_LUNA = new THREE.Vector3(-Math.sin(LUNA_AZ - 0.12) * 0.72, 0.69, -Math.cos(LUNA_AZ - 0.12) * 0.72).normalize();
/** Altura del fondo del valle: ahí se acuesta la bruma. */
export const VALLE = -14;

const v = (n: THREE.Vector3) => `vec3(${n.x.toFixed(5)},${n.y.toFixed(5)},${n.z.toFixed(5)})`;

/** Resplandor de la luna en el aire (en el espacio de color de salida). De día el horizonte es claro y no suma nada. */
const RESPLANDOR = `
vec3 resplandor(vec3 d, vec3 horizonte) {
  float m = max(dot(d, ${v(LUNA)}), 0.0);
  float n = smoothstep(0.55, 0.2, horizonte.r);
  float velo = exp(-pow((d.y - 0.07) * 8.0, 2.0)) * (0.5 + 0.5 * sin(atan(-d.x, -d.z) * 2.6 + 0.9));
  return (vec3(0.42, 0.52, 0.78) * (0.3 * pow(m, 160.0) + 0.15 * pow(m, 22.0) + 0.035 * pow(m, 4.0)) + vec3(0.015, 0.085, 0.07) * velo) * n;
}`;

/**
 * Auroras: tres cortinas que ondulan sobre la cordillera. Cada una tiene su borde de abajo (nítido, con un filo rosado), sus
 * rayos verticales y se deshace hacia arriba de verde a violeta. Es una función de la dirección, así que el lago la refleja
 * con la misma cuenta.
 */
const AURORA = `
float auH(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float auN(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(auH(i), auH(i + 1.0), f); }
vec3 aurora(vec3 d, float t) {
  float az = atan(-d.x, -d.z), el = d.y;
  vec3 s = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float x = az * (1.5 + 0.45 * k) + k * 4.1;
    float w = auN(x * 2.1 + t * 0.045 + k * 7.0) + 0.32 * auN(x * 6.7 - t * 0.08 + k);
    float y = el - (-0.006 + 0.026 * k + 0.078 * w);
    float xr = az * (64.0 - 13.0 * k) + w * 26.0;
    float rayo = (0.3 + 0.7 * auN(xr + t * 0.32)) * (0.55 + 0.45 * auN(xr * 3.3 - t * 0.5));
    float alto = 0.05 + 0.1 * auN(x * 3.1 + t * 0.06);
    float cuerpo = smoothstep(-0.005, 0.012, y) * exp(-max(y, 0.0) / alto);
    float donde = (0.18 + 0.82 * smoothstep(0.2, 0.62, auN(x * 1.35 - t * 0.025 + 3.0 + k)));
    vec3 c = mix(vec3(0.14, 0.92, 0.55), vec3(0.18, 0.62, 0.86), smoothstep(0.015, 0.075, y));
    c = mix(c, vec3(0.52, 0.3, 0.95), smoothstep(0.05, 0.17, y));
    c = mix(vec3(0.85, 0.32, 0.6), c, smoothstep(-0.004, 0.011, y));
    s += c * cuerpo * (rayo + 0.16) * donde * (0.98 - 0.16 * k);
  }
  return s;
}`;

/** Se llama antes de compilar ningún material. */
export function ponerBruma(): void {
  const c = THREE.ShaderChunk as Record<string, string>;
  // Una luz que no llega a un punto (está fuera de su alcance, o la cara mira a otro lado) suma cero: no se calcula. El
  // resultado es el mismo número; lo que se ahorra es el brillo de diez luces en cada píxel del valle y las montañas.
  if (!c.lights_fragment_begin!.includes("LUZ_CERO")) {
    c.lights_fragment_begin = `#ifdef USE_CLEARCOAT
  #define LUZ_CERO (directLight.color == vec3(0.0))
#else
  #define LUZ_CERO (directLight.color == vec3(0.0) || dot(geometryNormal, directLight.direction) <= 0.0)
#endif
${c.lights_fragment_begin!.replaceAll("RE_Direct( directLight,", "if (!LUZ_CERO) RE_Direct( directLight,")}`;
    // Las luces puntuales no proyectan sombra aquí: un solo bucle en vez de una copia del cálculo por luz. La misma cuenta, y
    // la tarjeta prepara los programas mucho antes.
    const desde = c.lights_fragment_begin.indexOf("#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )");
    const hasta = c.lights_fragment_begin.indexOf("#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )");
    if (desde > 0 && hasta > desde) {
      c.lights_fragment_begin = `${c.lights_fragment_begin.slice(0, desde)}#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
  for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
    getPointLightInfo(pointLights[i], geometryPosition, directLight);
    if (!LUZ_CERO) RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
#endif
${c.lights_fragment_begin.slice(hasta)}`;
    }
  }
  c.fog_pars_vertex = "#ifdef USE_FOG\n  varying vec3 vBruma;\n#endif";
  c.fog_vertex = "#ifdef USE_FOG\n  vBruma = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif";
  c.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor;
  uniform float fogNear;
  uniform float fogFar;
  varying vec3 vBruma;
  ${RESPLANDOR}
#endif`;
  c.fog_fragment = `#ifdef USE_FOG
  if (fogNear < 1e5) {
    float bd = length(vBruma);
    vec3 bw = vBruma / max(bd, 1e-3);
    float lejos = 1.0 - exp(-pow(max(bd - fogNear, 0.0) / fogFar, 1.3));
    float wy = abs(bw.y) < 1e-3 ? 1e-3 : bw.y;
    float b = 0.16;
    float valle = 0.011 * exp(-(cameraPosition.y - (${VALLE.toFixed(1)})) * b) * (1.0 - exp(-bd * wy * b)) / (wy * b);
    valle *= smoothstep(fogNear * 0.9, fogNear * 2.0, bd);
    float f = 1.0 - (1.0 - lejos) * exp(-min(valle, 1.5));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor + resplandor(bw, fogColor), f);
  }
#endif`;
}

export type Cielo = Part & { malla: THREE.Mesh };

export function crearCielo(scene: THREE.Scene, fino: boolean): Cielo {
  const salida = (hex: number) => {
    const c = new THREE.Color(hex);
    const t = { r: 0, g: 0, b: 0 };
    c.getRGB(t, THREE.SRGBColorSpace);
    return new THREE.Vector3(t.r, t.g, t.b);
  };
  const u = { uNoche: { value: 1 }, uT: { value: 0 }, uHor: { value: new THREE.Vector3() }, uAlto: { value: salida(0x03060f) }, uMedio: { value: salida(0x081028) }, uDAlto: { value: salida(0x5f9bd8) }, uDMedio: { value: salida(0xa9cfec) }, uFa: { value: new THREE.Vector3(0, 0, -1) }, uFb: { value: new THREE.Vector3(0, 0, -1) }, uFk: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    vertexShader: `varying vec3 vD;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vD = w.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: `uniform float uNoche, uT, uFk;
uniform vec3 uFa, uFb;
uniform vec3 uHor, uAlto, uMedio, uDAlto, uDMedio;
varying vec3 vD;
${RESPLANDOR}
${AURORA}
float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < ${fino ? 5 : 3}; i++) { s += a * n3(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
float estrellas(vec3 d, float esc, float umbral, float r) {
  vec3 p = d * esc, c = floor(p), f = fract(p) - 0.5;
  float a = h3(c + 3.7);
  if (a < umbral) return 0.0;
  vec3 o = (vec3(h3(c + 11.0), h3(c + 23.0), h3(c + 41.0)) - 0.5) * 0.5;
  float brillo = 0.4 + 0.75 * pow(h3(c + 5.0), 3.0);
  float tit = 0.78 + 0.22 * sin(uT * (0.8 + a * 2.4) + a * 90.0);
  return smoothstep(r, r * 0.25, length(f - o)) * brillo * tit;
}
void main() {
  vec3 d = normalize(vD);
  float h = max(d.y, 0.0);
  /* noche */
  vec3 c = mix(uHor, uMedio, smoothstep(0.0, 0.22, h));
  c = mix(c, uAlto, smoothstep(0.12, 0.62, h));
  float cerca = max(dot(d, ${v(LUNA)}), 0.0);
  float limpio = smoothstep(-0.01, 0.06, d.y) * (1.0 - 0.85 * pow(cerca, 40.0));
  // Vía Láctea: una banda ancha y tenue con grumos y una grieta oscura.
  float eje = dot(d, normalize(vec3(0.52, 0.55, -0.65)));
  float via = exp(-eje * eje * 26.0);
  if (via > 0.0015 && limpio > 0.0) {
    float grieta = abs(eje - 0.03) > 0.13 ? 0.0 : exp(-pow(eje - 0.03 + 0.1 * (fbm(d * 5.0 + 9.0) - 0.5), 2.0) * 900.0);
    via *= (0.35 + 1.1 * fbm(d * 6.0)) * (1.0 - 0.7 * grieta);
  }
  vec3 au = uNoche > 0.01 && d.y < 0.75 ? aurora(d, uT) * (1.0 - 0.9 * pow(cerca, 70.0)) : vec3(0.0);
  c += vec3(0.13, 0.15, 0.24) * via * limpio * 0.8;
  c += (vec3(0.95, 0.97, 1.0) * 1.15 * estrellas(d, 150.0, 0.92, 0.24) + vec3(0.8, 0.88, 1.0) * estrellas(d, 260.0, 0.88 - via * 0.14, 0.27) * 0.75 + vec3(1.0, 0.9, 0.78) * estrellas(d, 60.0, 0.968, 0.1) * 1.35) * limpio;
  c = 1.0 - (1.0 - c) * (1.0 - min(au, vec3(0.92)));
  // Estrella fugaz: una cabeza que corre y una cola que se apaga.
  if (uFk > 0.0) {
    vec3 ab = uFb - uFa;
    float q = clamp(dot(d - uFa, ab) / dot(ab, ab), 0.0, uFk);
    float lejosDe = length(d - uFa - ab * q);
    float cola = clamp((q - uFk + 0.5) / 0.5, 0.0, 1.0);
    c += vec3(0.86, 0.95, 1.0) * cola * cola * exp(-pow(lejosDe / 0.0011, 2.0)) * sin(3.1416 * uFk) * 1.5;
  }
  // Nubes finas y largas, encendidas por la luna.
  vec3 q = vec3(d.xz / (h + 0.16), uT * 0.006);
  float nube = smoothstep(0.0, 0.07, h) * smoothstep(0.75, 0.15, h);
  if (nube > 0.0) nube *= smoothstep(0.5, 0.86, fbm(vec3(q.x * 0.9 + uT * 0.004, q.y * 2.2, q.z)));
  c = mix(c, vec3(0.13, 0.17, 0.3) + vec3(0.5, 0.56, 0.7) * pow(cerca, 26.0), nube * 0.55);
  c += resplandor(d, uHor);
  // La luna: disco con mares, borde algo más tenue y un aro de luz pegado.
  vec3 l = ${v(LUNA)}, lx = normalize(cross(vec3(0,1,0), l)), ly = cross(l, lx);
  vec2 m = vec2(dot(d, lx), dot(d, ly)) / 0.0215;
  float r = length(m);
  if (cerca > 0.9) c += vec3(0.5, 0.56, 0.68) * 0.62 * exp(-max(r - 0.95, 0.0) * 1.4) * smoothstep(0.85, 1.0, r);
  if (cerca > 0.9 && r < 1.0) {
    float mares = fbm(vec3(m * 1.7 + 4.0, 2.0)), crat = fbm(vec3(m * 6.0, 8.0));
    vec3 disco = vec3(1.05, 1.03, 0.97) * (1.0 - 0.24 * smoothstep(0.4, 0.68, mares)) * (0.97 + 0.12 * (crat - 0.5)) * (1.0 - 0.05 * r * r * r);
    c = mix(c, disco, smoothstep(1.0, 0.93, r) * (1.0 - nube * 0.3));
  }
  /* día */
  if (uNoche < 0.999) {
    vec3 s = normalize(vec3(-0.47, 0.77, 0.52));
    vec3 e = mix(uHor, uDMedio, smoothstep(0.0, 0.2, h));
    e = mix(e, uDAlto, smoothstep(0.12, 0.7, h));
    float g = max(dot(d, s), 0.0);
    e += vec3(1.0, 0.86, 0.6) * (0.35 * pow(g, 18.0) + 1.2 * smoothstep(0.9988, 0.9994, g));
    float cu = smoothstep(0.46, 0.74, fbm(vec3(q.x * 0.8 + uT * 0.006, q.y * 1.5, 3.0))) * smoothstep(0.01, 0.12, h);
    e = mix(e, vec3(1.0, 0.99, 0.97), cu * 0.85);
    c = mix(e, c, uNoche);
  }
  // Un grano de medio nivel: el degradado oscuro no se ve en bandas.
  c += (h3(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`,
  });
  const malla = new THREE.Mesh(new THREE.SphereGeometry(1450, 48, 32), mat);
  malla.name = "terrain"; // el halo no lo cuenta como algo que tape bombillas
  malla.frustumCulled = false;
  // Lo último de lo opaco: solo se calculan los píxeles de cielo que de verdad se ven.
  malla.renderOrder = 5;
  scene.add(malla);
  const t = { r: 0, g: 0, b: 0 };
  let fugaz = -1;
  return {
    malla,
    update(s) {
      u.uT.value = s;
      // Una estrella fugaz cada tanto, en un sitio distinto y siempre sobre las montañas.
      const n = Math.floor(s / 8.5);
      const p = (s - n * 8.5 - 3.2) / 0.95;
      u.uFk.value = p > 0 && p < 1 && u.uNoche.value > 0.5 ? p : 0;
      if (n !== fugaz) {
        fugaz = n;
        const az = 0.02 + 0.62 * Math.abs(Math.sin(n * 12.9898 + 1.3));
        const el = 0.13 + 0.05 * Math.abs(Math.sin(n * 4.1));
        const va = n % 2 ? -1 : 1;
        u.uFa.value.set(-Math.sin(az), el, -Math.cos(az)).normalize();
        u.uFb.value.set(-Math.sin(az + va * 0.17), el - 0.055, -Math.cos(az + va * 0.17)).normalize();
      }
    },
    night(k) {
      u.uNoche.value = k;
      if (scene.fog) {
        scene.fog.color.getRGB(t, THREE.SRGBColorSpace);
        u.uHor.value.set(t.r, t.g, t.b);
      }
    },
  };
}

/** Reflejo del cielo en el lago (en el espacio de color de salida): lo mismo que la cúpula, sin sus detalles. */
export const GLSL_AGUA = AURORA;
