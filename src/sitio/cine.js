// La sala en 3D: telón, tarima, público de Buddies, el que da la charla y una pantalla de cubos que se rearma cuando pasa el siguiente.
import * as THREE from "three";
import { geoBuddy, geoOjos, CADERA } from "./buddy.js";
import { armario, prenda, vestido, brazo, patas, PANTALON, ELENCO } from "./ropa.js";
import { andar, limpia } from "./andares.js";
import { crearEstreno } from "./estreno.js";
import { ESTELAR } from "./guiones.js";
import { W as TW, H as TH } from "./laminas.js";
import { clamp, lerp, smooth, muelle, quieto, respiro } from "./util.js";

const PW = 16, PH = 9, PY = 1.75 + PH / 2, FOV = 36; // pantalla: 16 × 9 unidades, su base a 1.75 del escenario
const crudo = (h) => new THREE.Color().setHex(typeof h === "string" ? parseInt(h.slice(1), 16) : h, THREE.LinearSRGBColorSpace);

const RUIDO = /* glsl */ `float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float ru(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;

export const MODOS = { estallido: 0, ola: 1, caida: 2, vortice: 3, toma: 4 };

export async function crearCine(lienzo, celular, ids) {
  const NP = ids.length, GALA = ids.indexOf(ESTELAR), FZ = celular ? 15.6 : 6.55, MARCA = celular ? 13.4 : 4.9; // hasta dónde llega la tarima y dónde se habla
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: "high-performance" });
  let dpr = Math.min(devicePixelRatio || 1, celular ? 1.8 : 1.6); r.setPixelRatio(dpr); r.setClearColor(crudo(0x0b0706), 1); r.outputColorSpace = THREE.LinearSRGBColorSpace;
  const escena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 1, 140);

  /* ---- dos telas: la que se ve y la que viene ---- */
  const telas = [0, 1].map(() => { const c = document.createElement("canvas"); c.width = TW; c.height = TH; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; const g = c.getContext("2d"); g.fillStyle = "#0b0a09"; g.fillRect(0, 0, TW, TH); return { c, t, g, media: new THREE.Color(0, 0, 0) }; });
  const mini = document.createElement("canvas"); mini.width = 4; mini.height = 4; const mg = mini.getContext("2d", { willReadFrequently: true });
  const media = (T) => { mg.drawImage(T.c, 0, 0, 4, 4); const d = mg.getImageData(0, 0, 4, 4).data; let a = 0, b = 0, c = 0; for (let i = 0; i < 64; i += 4) { a += d[i]; b += d[i + 1]; c += d[i + 2]; } T.media.setRGB(a / 4080, b / 4080, c / 4080, THREE.LinearSRGBColorSpace); };
  let cara = 0;

  const U = { uA: { value: telas[0].t }, uB: { value: telas[1].t }, uP: { value: 0 }, uM: { value: 0 }, uT: { value: 0 }, uZA: { value: 1 }, uZB: { value: 1 }, uC: { value: crudo(0xd97757) }, uE: { value: 1 }, uLuz: { value: new THREE.Color(0, 0, 0) }, uTelon: { value: 0 }, uFuera: { value: 0 }, uHolo: { value: 0 }, uBri: { value: 1 }, uSob: { value: 0 } };
  const mat = (vs, fs, op = {}) => { const { u, ...o } = op; return new THREE.ShaderMaterial({ uniforms: { ...U, ...u }, vertexShader: vs, fragmentShader: fs, ...o }); };
  const pon = (g, m, p = escena) => { const x = new THREE.Mesh(g, m); p.add(x); return x; };

  /* ---- pantalla de cubos ---- */
  const nx = celular ? 32 : 48, ny = nx * 9 / 16, N = nx * ny, cel = PW / nx;
  {
    const b = new THREE.BoxGeometry(cel, cel, cel * 0.9), g = new THREE.InstancedBufferGeometry(); g.index = b.index; for (const k of ["position", "normal", "uv"]) g.setAttribute(k, b.getAttribute(k));
    const c = new Float32Array(N * 2), a = new Float32Array(N * 4); for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) { c[k * 2] = (i + 0.5) / nx; c[k * 2 + 1] = (j + 0.5) / ny; for (let q = 0; q < 4; q++) a[k * 4 + q] = Math.random(); }
    g.setAttribute("aC", new THREE.InstancedBufferAttribute(c, 2)); g.setAttribute("aR", new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
    const m = mat(/* glsl */ `
      attribute vec2 aC; attribute vec4 aR; uniform float uP,uM,uT,uHolo; uniform vec2 uN; varying vec2 vU; varying float vK,vF,vS; varying vec3 vN;
      mat3 gira(vec3 a,float t){a=normalize(a);float s=sin(t),c=cos(t),o=1.-c;return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c);}
      void main(){
        vec2 q=aC-.5; float d=0., s=.55, L=length(q*vec2(1.,.5625))/.574; vec3 eje=normalize(aR.xyz-.5+vec3(.001)); float vueltas=1.;
        if(uM<.5){d=L*.8+aR.x*.2;} else if(uM<1.5){d=aC.x*.9+aR.x*.1;eje=vec3(0,1,0);s=1.1;} else if(uM<2.5){d=aC.y*.65+aR.x*.35;} else if(uM<3.5){d=(1.-L)*.7+aR.x*.3;vueltas=2.;} else {d=(aC.x+1.-aC.y)*.5;s=.9;eje=vec3(1.,1.,0.);}
        float p=clamp(uP*(1.+s)-d*s,0.,1.), e=p*p*(3.-2.*p), a=sin(3.14159*e); vec3 o=vec3(q*vec2(${PW}.,${PH}.),0.), f=vec3(0.);
        if(uM<.5){ vec3 v=normalize(vec3(o.xy*vec2(1.,1.1)+(aR.zw-.5)*5.,5.+4.*aR.y)); f=v*a*(5.+9.*aR.y); float w=a*.9*(aR.z-.3); f.xy+=vec2(-o.y,o.x)*w; }
        else if(uM<1.5){ f.z=a*3.4; f.y=a*sin(aC.x*9.+uP*7.)*.9; }
        else if(uM<2.5){ float baja=smoothstep(0.,.42,p); baja*=baja; float h=min(baja,1.-smoothstep(.6,1.,p)); f.y=h*(-${PY.toFixed(3)}-o.y+.2+aR.y*.7)+a*step(.6,p)*1.2; f.z=h*(.8+aR.z*4.6); f.x=h*(aR.w-.5)*6.; }
        else if(uM<3.5){ float g=a*(5.2-3.*L); vec2 z=mat2(cos(g),sin(g),-sin(g),cos(g))*o.xy*(1.+a*.42); f=vec3(z-o.xy,a*(9.*(1.-L)+2.*aR.y)); }
        else { f.z=a*.55; }
        mat3 R=gira(eje,6.28318*e*vueltas); vec3 l=R*(position*(1.-.14*min(1.,a*3.))); vec3 w=o+f+l; w.z*=1.-.72*uHolo; w.y+=${PY.toFixed(3)};
        vN=R*normal; vF=step(.5,normal.z); vU=aC+(uv-.5)/uN; vK=step(.5,p); vS=min(1.,a*2.5); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, /* glsl */ `
      uniform sampler2D uA,uB; uniform vec3 uC; uniform float uE,uZA,uZB,uT,uSob; varying vec2 vU; varying float vK,vF,vS; varying vec3 vN;
      void main(){ vec3 a=texture2D(uA,(vU-.5)/uZA+.5).rgb,b=texture2D(uB,(vU-.5)/uZB+.5).rgb; vec3 c=mix(a,b,vK); float l=.55+.45*max(0.,vN.z)+.2*max(0.,vN.y);
        vec3 lado=mix(c,uC,.55)*(.28+.5*max(0.,vN.y)+.25*max(0.,vN.x)); lado=mix(c,lado*(1.-.7*uSob),smoothstep(0.,.06,vS)); c=mix(lado,c*mix(1.,l,vS),vF); gl_FragColor=vec4(c*uE,1.); }`, { u: { uN: { value: new THREE.Vector2(nx, ny) } } });
    pon(g, m).frustumCulled = false;
  }
  const cajaP = pon(new THREE.BoxGeometry(PW + 0.36, PH + 0.36, 0.3), new THREE.MeshBasicMaterial({ color: crudo(0x080605) })); cajaP.position.set(0, PY, -0.42);

  /* ---- halo alrededor de la pantalla ---- */
  { const h = pon(new THREE.PlaneGeometry(PW * 1.75, PH * 1.9), mat(`varying vec2 vU; void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `uniform sampler2D uA,uB; uniform float uE,uFuera,uP,uBri; varying vec2 vU; void main(){vec2 p=(vU-.5)*2.; vec2 q=clamp((vU-.5)*vec2(1.75,1.9)+.5,.04,.96); vec3 c=mix(textureLod(uA,q,6.5).rgb,textureLod(uB,q,6.5).rgb,smoothstep(.35,.65,uP))*min(uBri,1.); float d=length(max(abs(p)*vec2(1.75,1.9)-1.,0.)); gl_FragColor=vec4(c*exp(-d*3.4)*smoothstep(1.,.72,max(abs(p.x),abs(p.y)))*.62*uE*(1.-uFuera*.6),1.);}`, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); h.position.set(0, PY, -0.62); }

  /* ---- luz de la sala: todo se ilumina con lo que se proyecta ---- */
  const VS = /* glsl */ `varying vec3 vW,vN2,vI;
    #ifdef ROPA
      attribute vec3 aCol; attribute float aT;
    #endif
    void main(){ vec4 w=vec4(position,1.); vec3 n=normal; vI=vec3(1.);
    #ifdef USE_INSTANCING
      w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vI=instanceColor;
    #endif
    #ifdef ROPA
      vI=mix(aCol,vI,aT);
    #endif
    w=modelMatrix*w; vW=w.xyz; vN2=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*w; }`;
  const LUZ = /* glsl */ `uniform vec3 uLuz; vec3 ilumina(vec3 b,vec3 P,vec3 n){ vec3 s=vec3(clamp(P.x,-7.,7.)*.6,clamp(P.y,2.,10.),0.)-P; float d=length(s); s/=d; vec3 v=normalize(cameraPosition-P); float k=max(0.,dot(n,s)*.62+.3)+.1; float borde=pow(1.-max(0.,dot(n,v)),3.)*max(0.,.35+dot(n,s))*.55; vec3 L=mix(uLuz,vec3(dot(uLuz,vec3(.4))),.5); return b*L*(k+borde)*(7.5/(4.+d*.62)); }`;
  const sala = (base, extra = "", op = {}) => mat(VS, `varying vec3 vW,vN2,vI; uniform vec3 uB2; uniform float uT; ${LUZ}${RUIDO} void main(){ vec3 n=normalize(vN2); vec3 b=uB2*vI; vec3 c; ${extra} c=ilumina(b,vW,n)+b*.03; gl_FragColor=vec4(c,1.); }`, { ...op, u: { uB2: { value: crudo(base) }, ...op.u } });

  // Paredes con listones, techo y foso.
  const listones = "float li=fract(vW.z*.42); b*=mix(.55,1.,smoothstep(0.,.12,li)*smoothstep(1.,.88,li)); ";
  for (const s of [-1, 1]) { const p = pon(new THREE.PlaneGeometry(64, 26), sala(0x7a4331, listones)); p.rotation.y = -s * Math.PI / 2; p.position.set(s * 17.5, 8, 30); }
  { const t = pon(new THREE.PlaneGeometry(36, 64), sala(0x3a241c)); t.rotation.x = Math.PI / 2; t.position.set(0, 19, 30); const f = pon(new THREE.PlaneGeometry(36, 64), sala(0x4a2219, "b=mix(vec3(.62,.2,.13),b,step(1.15,abs(vW.x)));")); f.rotation.x = -Math.PI / 2 - 0.08; f.position.set(0, -1.0, 32); }
  // Boca del escenario.
  const arco = sala(0x8a5a3c, "b*=.8+.2*step(.12,fract(vW.y*.5));");
  { const a = (w, h, x, y) => { const m = pon(new THREE.BoxGeometry(w, h, 1.6), arco); m.position.set(x, y, 1.9); }; a(6.6, 22, -14.6, 8); a(6.6, 22, 14.6, 8); a(24, 6.4, 0, 16.3); const fr = pon(new THREE.BoxGeometry(24, 3.1, 0.5), sala(0x4b2419, "float t=fract(vW.x*.5); b*=.7+.5*smoothstep(.0,.08,t)*smoothstep(1.,.92,t);")); fr.position.set(0, -1.62, FZ - 0.25); const at = pon(new THREE.PlaneGeometry(30, 16), new THREE.MeshBasicMaterial({ color: crudo(0x070504) })); at.position.set(0, 8, -1.4); }

  /* ---- tablas del escenario: reflejan la pantalla de verdad ---- */
  { const s = pon(new THREE.PlaneGeometry(24, FZ + 1.45), mat(`varying vec3 vW; void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, /* glsl */ `
      uniform sampler2D uA,uB; uniform vec3 uLuz; uniform float uP,uE,uFuera,uTelon,uHolo,uT; uniform vec3 uC; varying vec3 vW; ${RUIDO}
      void main(){ vec3 V=normalize(vW-cameraPosition), R=reflect(V,vec3(0,1,0)); float t=-vW.z/min(-.02,R.z); vec3 h=vW+R*t; vec2 u=(h.xy-vec2(${-PW / 2}.,1.75))/vec2(${PW}.,${PH}.); float tabla=floor(vW.x*1.4), veta=ru(vec2(vW.x*18.,vW.z*.9+tabla*7.)); u.x+=(veta-.5)*.006;
        vec2 o=smoothstep(vec2(-.05),vec2(.05),u)*smoothstep(vec2(1.05),vec2(.95),u); float lod=2.2+t*.32; vec3 c=mix(textureLod(uA,u,lod).rgb,textureLod(uB,u,lod).rgb,smoothstep(.35,.65,uP))*o.x*o.y*uE*(1.-uTelon)*(1.-uFuera*.75);
        float junta=smoothstep(0.,.05,fract(vW.x*1.4)); vec3 b=vec3(.36,.2,.13)*(.72+.35*h2(vec2(tabla,2.)))*(.82+.3*veta)*mix(.45,1.,junta); float f=.5+.5*pow(1.-max(0.,-V.y),3.);
        gl_FragColor=vec4(b*uLuz*(1.5/(1.+vW.z*.16))+c*f*mix(.6,1.,junta)+b*.03,1.); vec2 re=abs(fract(vec2(vW.x*.75,vW.z*.75-uT*.9))-.5); float ln=smoothstep(.44,.5,max(re.x,re.y)); gl_FragColor.rgb+=mix(uC,vec3(.7,.95,1.),.35)*ln*uHolo*.75; }`)); s.rotation.x = -Math.PI / 2; s.position.set(0, 0, (FZ - 1.45) / 2);
    // La alfombra redonda: ahí se para quien habla. Toma el color del proyecto.
    const al = pon(new THREE.CircleGeometry(celular ? 5.4 : 5.2, 72), mat(`varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, `varying vec2 vU; varying vec3 vW; uniform vec3 uC,uLuz; uniform float uBri,uSob; ${RUIDO} void main(){float d=length(vU-.5)*2.; if(d>1.)discard; float a=smoothstep(1.,.985,d); vec3 c=mix(uC,vec3(.16,.17,.2),uSob)*(.62+.1*ru(vW.xz*26.)); c=mix(c,c*.55,smoothstep(.93,.935,d)*smoothstep(.965,.96,d)); gl_FragColor=vec4(c*(.12+.88*uBri)*(.5+.75*exp(-pow(d*1.15,2.))),a);}`, { transparent: true })); al.rotation.x = -Math.PI / 2; al.scale.y = 0.3; al.position.set(0, 0.02, MARCA); }

  await respiro();
  /* ---- telón ---- */
  const telon = { x: 0, v: 0 }; const matsT = [];
  const cortina = (s) => { const u = { uS: { value: s }, uO: { value: 0 }, uV: { value: 0 } }, m = mat(/* glsl */ `
      uniform float uS,uO,uV,uT; varying float vL,vY,vX; varying vec3 vW;
      void main(){ float u=uv.x,y=uv.y; float o=clamp(uO-uV*(1.-y)*.055,0.,1.); float dentro=mix(-.25,9.15,o), x=mix(11.8,dentro,u); float n=${celular ? "11." : "15."}, fase=u*6.28318*n+sin(y*2.4+uS)*.5+uT*.35*(1.-o); float A=mix(.2,.36,o)*(.65+.35*(1.-y)); float olas=sin(uT*.8+u*7.+y*2.)*.1*(1.-y);
        vec3 p=vec3(uS*x,y*13.6-.02,2.35+sin(fase)*A+olas); vL=cos(fase)*uS; vX=sin(fase); vY=y; vec4 w=vec4(p,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, /* glsl */ `
      uniform vec3 uLuz; uniform float uT; uniform float uFoco; varying float vL,vY,vX; varying vec3 vW; ${RUIDO}
      void main(){ vec3 b=vec3(.63,.18,.115); float hondo=smoothstep(-1.,.7,vX); float br=pow(max(0.,1.-abs(vL-.35)),3.); float pie=exp(-vY*3.1), foco=exp(-pow(length((vW.xy-vec2(0.,6.4))/vec2(8.2,5.8)),4.));
        float l=(.16+.95*pie+.95*foco)*uFoco; vec3 c=b*(l*(.22+.85*hondo)+br*l*.55)+b*uLuz*.35*hondo; c+=vec3(.9,.42,.25)*br*l*.17; c*=.94+.12*ru(vW.xy*22.);
        float oro=smoothstep(.052,.047,vY)*smoothstep(.02,.026,vY); c=mix(c,vec3(.88,.66,.33)*(l*.8*(.3+.8*hondo)+.05),oro*.9); gl_FragColor=vec4(c,1.); }`, { side: THREE.DoubleSide, u }); matsT.push(m); pon(new THREE.PlaneGeometry(1, 1, celular ? 150 : 220, 24), m).frustumCulled = false; return m; };
  U.uFoco = { value: 1 }; cortina(-1); cortina(1);
  { const m = mat(/* glsl */ `uniform float uT; varying float vL,vY,vX; varying vec3 vW; void main(){ float u=uv.x,y=uv.y,f=u*6.28318*34.; float on=abs(sin(u*3.14159*7.)); vec3 p=vec3((u-.5)*23.4,13.9-(1.-y)*(1.7+1.15*on),2.95+sin(f)*.16+on*.15); vL=cos(f);vX=sin(f);vY=y;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, /* glsl */ `uniform vec3 uLuz; uniform float uFoco; varying float vL,vY,vX; varying vec3 vW; void main(){vec3 b=vec3(.58,.16,.1); float h=smoothstep(-1.,.7,vX),br=pow(max(0.,1.-abs(vL-.35)),3.); float l=.24+.5*uFoco*exp(-abs(vW.x)*.09); vec3 c=b*l*(.25+.8*h+br*.5)+b*uLuz*.3*h*(1.-vY); float oro=smoothstep(.13,.115,vY); c=mix(c,vec3(.9,.68,.35)*l*(.4+.8*h),oro); gl_FragColor=vec4(c,1.);}`, { side: THREE.DoubleSide }); pon(new THREE.PlaneGeometry(1, 1, 260, 6), m).frustumCulled = false; }

  await respiro();
  /* ---- bombillas de la marquesina ---- */
  const mPuntos = (fs, vs, u) => mat(vs, fs, { u: { uPx: { value: 1 }, ...u }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), puntos = [];
  { const p = [], n = []; let k = 0; for (let y = 0.4; y < 13; y += 0.92, k++) for (const s of [-1, 1]) { p.push(s * 11.72, y, 2.85); n.push(k); } for (let x = -11.2; x <= 11.2; x += 0.9334) { p.push(x, 13.5, 3.3); n.push(k + 12 - Math.abs(x)); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("aN", new THREE.Float32BufferAttribute(n, 1));
    const m = mPuntos(`varying float vB; uniform vec3 uC; void main(){float d=length(gl_PointCoord-.5)*2.; float n=smoothstep(.34,.2,d),h=pow(max(0.,1.-d),2.6); gl_FragColor=vec4((vec3(1.,.86,.62)*n+mix(vec3(1.,.62,.3),uC,.35)*h*.75)*vB,1.);}`, `attribute float aN; uniform float uT,uPx,uFuera,uBri,uSob; varying float vB; void main(){ float c=.5+.5*sin(aN*1.05-uT*(1.6+0.)-uFuera*9.); vB=mix(.62+.2*c,.25+1.1*step(.45,c),clamp(uFuera*1.6,0.,1.))*uBri*(1.-.94*uSob); vec4 v=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=uPx*1.25/-v.z; }`); puntos.push(m); escena.add(new THREE.Points(g, m)); }

  /* ---- haz del proyector y polvo ---- */
  const PRO = new THREE.Vector3(0, 13.4, 58);
  { const e = [[-PW / 2, PY - PH / 2], [PW / 2, PY - PH / 2], [PW / 2, PY + PH / 2], [-PW / 2, PY + PH / 2]], p = [], v = []; for (let i = 0; i < 4; i++) { const a = e[i], b = e[(i + 1) % 4]; p.push(PRO.x, PRO.y, PRO.z, a[0], a[1], 0.4, b[0], b[1], 0.4); v.push(0, i, 1, i, 1, i + 1); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(v, 2));
    pon(g, mat(`varying vec2 vU; varying vec3 vW; void main(){vU=uv;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, `uniform vec3 uLuz; uniform float uT; uniform float uHaz; varying vec2 vU; varying vec3 vW; ${RUIDO} void main(){float n=ru(vec2(vW.x*.5+vW.y*.4+uT*.12,vW.z*.16-uT*.09)); float cerca=smoothstep(3.,15.,distance(vW,cameraPosition)); gl_FragColor=vec4(uLuz*(.02+.085*n)*uHaz*cerca*(1.-smoothstep(.45,.97,vU.x)),1.);}`, { side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); U.uHaz = { value: 1 };
    const D = celular ? 60 : 130, q = [], s = []; for (let i = 0; i < D; i++) { const k = Math.random() ** 0.6, x = (Math.random() - 0.5) * PW, y = PY + (Math.random() - 0.5) * PH; q.push(lerp(PRO.x, x, k), lerp(PRO.y, y, k), lerp(PRO.z, 1, k)); s.push(Math.random()); } const h = new THREE.BufferGeometry(); h.setAttribute("position", new THREE.Float32BufferAttribute(q, 3)); h.setAttribute("aN", new THREE.Float32BufferAttribute(s, 1));
    const m = mPuntos(`varying float vB; uniform vec3 uLuz; void main(){float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4((uLuz+.12)*pow(max(0.,1.-d),2.)*vB,1.);}`, `attribute float aN; uniform float uT,uPx,uHaz; varying float vB; void main(){vec3 p=position+vec3(sin(uT*.2+aN*40.),sin(uT*.16+aN*70.)*.7,cos(uT*.13+aN*20.))*.8; vec4 v=viewMatrix*vec4(p,1.); vB=uHaz*(.1+.45*aN)*smoothstep(2.,8.,-v.z); gl_Position=projectionMatrix*v; gl_PointSize=min(uPx*.11/-v.z,uPx*.008);}`); puntos.push(m); escena.add(new THREE.Points(h, m)); }

  /* ---- focos del escenario ---- */
  const focos = [-10.2, -7.4, -4.4, -1.5, 1.5, 4.4, 7.4, 10.2].map((x, i) => { const g = new THREE.ConeGeometry(1.9, 17, 40, 1, true).translate(0, -8.5, 0), u = { uI: { value: 0 } }; const m = pon(g, mat(`varying float vY; varying vec3 vN3,vV; void main(){vY=uv.y;vec4 v=modelViewMatrix*vec4(position,1.);vN3=normalize(normalMatrix*normal);vV=normalize(-v.xyz);gl_Position=projectionMatrix*v;}`, `uniform vec3 uC; uniform float uI; varying float vY; varying vec3 vN3,vV; void main(){float f=pow(abs(dot(vN3,vV)),1.7); gl_FragColor=vec4(mix(uC,vec3(1.,.93,.82),.45)*f*pow(vY,1.6)*uI,1.);}`, { side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, u })); m.position.set(x, 14.2, 4.4); return { m, u, x, i }; });

  await respiro();
  /* ---- público ---- */
  const filas = celular ? 9 : 11, cols = 12, asientos = [], butaca = geoBuddy.butaca(), bud = geoBuddy(true);
  for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) { const pasillo = c < cols / 2 ? -1 : 1; asientos.push({ x: (c - (cols - 1) / 2) * 2.05 + pasillo * 0.75 + (f % 2 ? 0.28 : -0.28), y: -2.7 + f * 0.2, z: (celular ? 19 : 11) + f * 2.5, f: Math.random(), s: 0.86 + Math.random() * 0.2, hay: Math.random() < 0.8 }); }
  const mB = new THREE.InstancedMesh(butaca, sala(0xb8402c), asientos.length), gente = asientos.filter((a) => a.hay), mG = new THREE.InstancedMesh(bud, sala(0xffffff), gente.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), V = new THREE.Vector3(); mB.frustumCulled = mG.frustumCulled = false;
  asientos.forEach((a, i) => mB.setMatrixAt(i, M.makeTranslation(a.x, a.y, a.z))); gente.forEach((a, i) => mG.setColorAt(i, crudo(0xd97757).multiplyScalar(4.3 + a.f * 1.4))); escena.add(mB, mG);
  // Cada quien con lo suyo: ningún conjunto se repite. Las prendas van instanciadas y siguen a su Buddy.
  const mO = new THREE.InstancedMesh(geoOjos(), new THREE.MeshBasicMaterial({ color: crudo(0x0d0a08) }), gente.length); mO.frustumCulled = false; escena.add(mO);
  const lista = armario(gente.length), porPrenda = new Map(); lista.forEach((l, g) => l.forEach(([n, c]) => { if (!porPrenda.has(n)) porPrenda.set(n, []); porPrenda.get(n).push([g, c]); }));
  const mRopa = sala(0xffffff, "b*=4.;", { defines: { ROPA: "" } }), prendas = [...porPrenda].map(([n, l]) => { const m = new THREE.InstancedMesh(prenda(n), mRopa, l.length); m.frustumCulled = false; l.forEach(([, c], k) => m.setColorAt(k, crudo(c))); escena.add(m); return { m, l }; });
  let ovacion = 0, vuelta = 1; const MG = gente.map(() => new THREE.Matrix4());
  const publico = (t) => {
    gente.forEach((a, i) => { const j = ovacion * Math.abs(Math.sin(t * (6.4 + a.f * 2.6) + a.f * 30)) * (0.5 + a.f * 0.7), res = Math.sin(t * 1.3 + a.f * 40) * 0.02, mira = (i * 7) % 5 < 2 ? vuelta * smooth(0, 1, Math.sin(t * 0.5 + a.f * 6) * 1.5 + 1.1) : 0; V.set(a.x, a.y + 0.75 + j + res + mira * 0.12, a.z + 0.05); E.set(-ovacion * 0.08, Math.PI + Math.sin(t * 0.4 + a.f * 50) * 0.14 + mira * (a.x > 0 ? -1 : 1) * (Math.PI - 0.35), Math.sin(t * 5 + a.f * 20) * 0.1 * ovacion); S.set(a.s, a.s * (1 + res + j * 0.05), a.s); MG[i].compose(V, Q.setFromEuler(E), S); mG.setMatrixAt(i, MG[i]); mO.setMatrixAt(i, MG[i]); });
    mG.instanceMatrix.needsUpdate = mO.instanceMatrix.needsUpdate = true; for (const { m, l } of prendas) { l.forEach(([g], k) => m.setMatrixAt(k, MG[g])); m.instanceMatrix.needsUpdate = true; }
  };

  await respiro();
  /* ---- el elenco: un Buddy vestido por proyecto ---- */
  const mP = mat(VS, `varying vec3 vW,vN2,vI; ${LUZ} uniform vec3 uC; uniform float uBri; void main(){vec3 n=normalize(vN2),b=vI; vec3 f=normalize(vec3(-.35,.75,1.)); float k=max(0.,dot(n,f)); vec3 c=b*(.24+.86*k)*uBri+ilumina(b,vW,n)*.7; gl_FragColor=vec4(c,1.);}`, { defines: { ROPA: "" } });
  const elenco = []; for (const [i, id] of ids.entries()) { await respiro(); const g = new THREE.Group(), cu = new THREE.Group(); g.add(cu); pon(vestido([...(ELENCO[id] ?? []), ["micro", "#1d1a17"]], false, false), mP, cu); const [manga, pan] = PANTALON[id] ?? []; const br = [-1, 1].map((l) => { const b = new THREE.Group(); b.position.set(l * 0.62, 0.62, 0.02); pon(brazo(l, manga), mP, b); cu.add(b); return b; }); const pt = [0, 1].map((k) => { const m = pon(patas(k, pan), mP, cu); m.position.y = CADERA; return m; }); escena.add(g); g.visible = false; elenco.push({ g, cu, br, pt, A: andar(id), q: limpia({}), m: 0, paso: 0, hondo: 0, rz: 0, esc: 1, s: { x: 0, v: 0 }, i, x: 0, z: 5.2, e: 1, pr: i ? 0 : 1, y: 0, v: 0, ry: 0, giro: 0 }); }
  const foco = pon(new THREE.CircleGeometry(1, 40), mat(`varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `varying vec2 vU; uniform float uBri; void main(){float d=length(vU-.5)*2.; gl_FragColor=vec4(vec3(1.,.88,.7)*smoothstep(1.,.55,d)*.42*uBri,1.);}`, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); foco.rotation.x = -Math.PI / 2; foco.position.y = 0.05; foco.scale.set(3.2, 1.9, 1); foco.renderOrder = 2;
  // El seguidor: el haz que acompaña a quien habla.
  const segui = pon(new THREE.ConeGeometry(2.5, 17, 44, 1, true).translate(0, -8.5, 0), mat(`varying float vY; varying vec3 vN3,vV; void main(){vY=uv.y;vec4 v=modelViewMatrix*vec4(position,1.);vN3=normalize(normalMatrix*normal);vV=normalize(-v.xyz);gl_Position=projectionMatrix*v;}`, `uniform float uI; varying float vY; varying vec3 vN3,vV; void main(){float f=pow(abs(dot(vN3,vV)),2.); gl_FragColor=vec4(vec3(1.,.93,.82)*f*(.25+.75*vY*vY)*uI,1.);}`, { side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, u: { uI: { value: 0 } } })); segui.position.set(0, 16.5, MARCA + 1);

  await respiro();
  /* ---- humo, confeti y destello ---- */
  const T0 = { j: 99, c: 99 }, uJ = { value: 99 }, uK = { value: 99 };
  { const o = [], v = []; for (const x of celular ? [-7.4, -4.6, 4.6, 7.4] : [-10.4, -7.6, 7.6, 10.4]) for (let i = 0; i < 44; i++) { o.push(x, 0.1, FZ - 0.9); v.push((Math.random() - 0.5) * 2.4, 9 + Math.random() * 15, (Math.random() - 0.5) * 2.4, Math.random()); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(o, 3)); g.setAttribute("aV", new THREE.Float32BufferAttribute(v, 4));
    const m = mat(`attribute vec4 aV; uniform float uJ,uPx; varying float vA; void main(){float t=max(0.,uJ-aV.w*.28); vec3 p=position+aV.xyz*(1.-exp(-2.1*t))/2.1*vec3(1.+t,1.,1.+t); vA=step(.001,t)*pow(max(0.,1.-t/1.9),1.6); vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=min(uPx*(.5+t*2.1)/-q.z,uPx*.16);}`, `varying float vA; uniform vec3 uC; void main(){float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(vec3(.93),uC,.28),pow(max(0.,1.-d),1.5)*vA*.55);}`, { transparent: true, depthWrite: false, u: { uJ, uPx: { value: 1 } } }); puntos.push(m); const q = new THREE.Points(g, m); q.frustumCulled = false; q.renderOrder = 8; escena.add(q); T0.humo = q; }
  { const n = celular ? 170 : 320, o = [], v = [], c = [], P5 = [0xd97757, 0x6a9bcc, 0xa9bd8b, 0xe0b05f, 0xf4efe6, 0xc98bb0].map(crudo); for (let i = 0; i < n; i++) { o.push((Math.random() - 0.5) * 24, 13.4 + Math.random() * 3, -0.2 + Math.random() * (FZ + 9)); v.push(Math.random() * 6.28, 2.4 + Math.random() * 2.2, 0.5 + Math.random(), Math.random()); const k = P5[i % P5.length]; c.push(k.r, k.g, k.b); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(o, 3)); g.setAttribute("aV", new THREE.Float32BufferAttribute(v, 4)); g.setAttribute("aCo", new THREE.Float32BufferAttribute(c, 3));
    const m = mat(`attribute vec4 aV; attribute vec3 aCo; uniform float uK,uPx; varying vec3 vC; varying float vA,vG; void main(){float t=uK; vec3 p=position+vec3(sin(t*1.7*aV.z+aV.x)*1.1,-aV.y*t,cos(t*1.3*aV.z+aV.x)*.7); vC=aCo; vG=t*7.*aV.z+aV.x; vA=smoothstep(0.,.2,t)*(1.-smoothstep(4.,5.2,t))*step(-2.4,p.y); vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=uPx*.3/-q.z;}`, `varying vec3 vC; varying float vA,vG; void main(){vec2 p=gl_PointCoord-.5; float a=vG; p=mat2(cos(a),sin(a),-sin(a),cos(a))*p; if(abs(p.x)>.34||abs(p.y)>.34*abs(sin(vG*.7))+.05||vA<.02)discard; gl_FragColor=vec4(vC*(.7+.4*abs(sin(vG))),vA);}`, { transparent: true, depthWrite: false, u: { uK, uPx: { value: 1 } } }); puntos.push(m); const q = new THREE.Points(g, m); q.frustumCulled = false; q.renderOrder = 9; escena.add(q); T0.conf = q; }
  const columna = pon(new THREE.CylinderGeometry(0.95, 1.05, 9, 30, 1, true).translate(0, 4.5, 0), mat(`varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `varying vec2 vU; uniform vec3 uC; uniform float uT,uI; void main(){float a=pow(1.-vU.y,1.6)*(.55+.45*step(.5,fract(vU.y*16.-uT*2.4))); gl_FragColor=vec4(mix(uC,vec3(.75,.95,1.),.3)*a*uI,1.);}`, { side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, u: { uI: { value: 0 } } }));
  let actor = 0;
  const estreno = crearEstreno({ escena, pon, mat, VS, celular, PW, PH, PY, asientos: gente, puntos });
  /** Una foto de cada Buddy del elenco, para las láminas y el rollo. */
  async function retratos(n = 256) {
    const col = 5, fil = Math.ceil(elenco.length / col), an = col * n, al = fil * n, e2 = new THREE.Scene(), c2 = new THREE.PerspectiveCamera(26, 1, 0.1, 30), rt = new THREE.WebGLRenderTarget(an, al, { samples: 4 }), px = new Uint8Array(an * al * 4), luz = U.uLuz.value.clone(); c2.position.set(0.5, 1.15, 5.1); c2.lookAt(0, 0.82, 0); U.uLuz.value.setRGB(0.55, 0.5, 0.48);
    // Los catorce en una sola imagen y una sola lectura, sin esperar a la gráfica: leerlos uno a uno frenaba la página al llegar.
    r.setClearColor(0x000000, 0); r.setRenderTarget(rt); r.clear(); rt.scissorTest = true; const auto = r.autoClear; r.autoClear = false;
    elenco.forEach((a, i) => { const m = a.cu, x = (i % col) * n, y = Math.floor(i / col) * n; e2.add(m); m.rotation.y = -0.3; rt.viewport.set(x, y, n, n); rt.scissor.set(x, y, n, n); r.setRenderTarget(rt); r.render(e2, c2); m.rotation.y = 0; a.g.add(m); }); // y de vuelta a la tarima
    r.autoClear = auto; r.setRenderTarget(null); r.setClearColor(crudo(0x0b0706), 1); U.uLuz.value.copy(luz); await r.readRenderTargetPixelsAsync(rt, 0, 0, an, al, px); rt.dispose();
    const out = []; for (let i = 0; i < elenco.length; i++) { await respiro(); const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"), d = g.createImageData(n, n), x0 = (i % col) * n, y0 = Math.floor(i / col) * n; for (let y = 0; y < n; y++) { const o = ((y0 + n - 1 - y) * an + x0) * 4; d.data.set(px.subarray(o, o + n * 4), y * n * 4); } g.putImageData(d, 0, 0); out.push(c); }
    return out;
  }

  await respiro();
  /* ---- la presentación: catorce tarjetas holográficas ---- */
  const CA = 4, AW = 512, AH = 288, atlas = document.createElement("canvas"); atlas.width = CA * AW; atlas.height = CA * AH; const tA = new THREE.CanvasTexture(atlas); tA.colorSpace = THREE.NoColorSpace; tA.generateMipmaps = true; tA.minFilter = THREE.LinearMipmapLinearFilter; tA.anisotropy = 4;
  const filasT = celular ? [4, 3, 4, 3] : [5, 4, 5], anT = celular ? 3.85 : 4.1, altT = (anT * 9) / 16, tarjetas = [];
  { let i = 0; filasT.forEach((n, f) => { for (let c = 0; c < n && i < NP; c++, i++) { const u = { uK: { value: new THREE.Vector2(i % CA, Math.floor(i / CA)) }, uA: { value: 0 }, uI: { value: 0 }, uF: { value: 1 } };
      const m = pon(new THREE.PlaneGeometry(1, 1), mat(`varying vec2 vU; uniform float uA,uT; void main(){vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, /* glsl */ `
        uniform sampler2D uAt; uniform vec2 uK; uniform float uA,uI,uF,uT; uniform vec3 uC; varying vec2 vU; ${RUIDO}
        void main(){ float borde=uA*1.15-.05; if(vU.y>borde||uF<.01) discard; float g=(1.-uA)*(h2(vec2(floor(vU.y*22.),floor(uT*24.)))-.5)*.3; vec2 q=clamp(vec2(vU.x+g,vU.y),.004,.996); vec3 c=texture2D(uAt,(vec2(uK.x,${CA - 1}.-uK.y)+q)/${CA}.).rgb;
          float raya=.5+.5*sin(vU.y*250.-uT*5.), corte=smoothstep(.05,0.,abs(vU.y-borde))*step(uA,.999); vec2 b=min(vU,1.-vU)*vec2(1.7778,1.); float m=smoothstep(.028,.012,min(b.x,b.y)); float esq=m;
          c*=mix(.72,1.06,uI)*mix(1.,.88+.12*raya,1.-uI*.75); c=mix(c,mix(vec3(.62,.9,1.),vec3(1.),uI),esq*(.55+.45*uI)); c+=vec3(.6,.95,1.)*corte*1.4; gl_FragColor=vec4(c,uF*mix(.95,1.,uI)); }`, { transparent: true, side: THREE.DoubleSide, u: { ...u, uAt: { value: tA } } })); m.visible = false; m.renderOrder = 5;
      const x = (c - (n - 1) / 2) * (anT + (celular ? 0.2 : 0.32)), y = (celular ? 10.3 : 9.05) - f * (altT + (celular ? 0.22 : 0.34)); tarjetas.push({ m, u, x, y, z: 5.4 - Math.abs(x) * -0.12, ry: -x * 0.035, h: { x: 0, v: 0 } }); } }); }
  const barra = pon(new THREE.PlaneGeometry(0.9, 11), mat(`varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `varying vec2 vU; uniform vec3 uC; uniform float uHolo; void main(){float d=abs(vU.x-.5)*2.; float a=pow(1.-d,5.)*smoothstep(0.,.2,vU.y)*smoothstep(1.,.8,vU.y); gl_FragColor=vec4((vec3(.7,.95,1.)+uC*.4)*a*uHolo,1.);}`, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); barra.renderOrder = 6;
  function monta(f) { const g = atlas.getContext("2d"); for (let i = 0; i < NP; i++) { g.save(); g.translate((i % CA) * AW, Math.floor(i / CA) * AH); g.beginPath(); g.rect(0, 0, AW, AH); g.clip(); f(g, i, AW, AH); g.restore(); } tA.needsUpdate = true; r.initTexture(tA); }

  /* ---- encuadre: la pantalla cae justo en el rectángulo que pide la página ---- */
  let w = 1, h = 1, D = 26, rect = { x: 0, y: 0, w: 1, h: 1 }, k = 0, kM = 0, pulso = 0, px = 0, py = 0, pxs = 0, pys = 0, temb = 0;
  function mide(W, H, R) { w = W; h = H; rect = R; if (chico) return; r.setPixelRatio(dpr); r.setSize(W, H, false); cam.aspect = W / H; D = (PH * H / R.h) / (2 * Math.tan(FOV * Math.PI / 360)); for (const m of puntos) m.uniforms.uPx.value = H * dpr / Math.tan(FOV * Math.PI / 360) * 0.5; pide(); }
  // Las tomas: general, de lado, cerca del que habla. La pantalla no se mueve de su sitio en la página.
  const toma = { ang: 0, cerca: 0, foc: 0 }, tomaM = { ang: 0, cerca: 0, foc: 0 }, vC = new THREE.Vector3(), mC = new THREE.Vector3();
  function camara(t) {
    const a = smooth(0, 1, k), pu = pulso, lejos = celular ? 5 : 9.5, z = D * (celular ? lerp(1.06, 1, a) : lerp(1.42, 1, a)) * (1 - toma.cerca * 0.1 * a) + pu * lejos, y = lerp(celular ? 4.6 : 2.7, PY, a) - pu * (celular ? 0.6 : 2.6), an = (toma.ang + pxs * 0.045 + Math.sin(t * 0.17) * 0.02) * a, yo = elenco[actor], fo = toma.foc * a, yx = clamp(yo.x, -7, 7);
    vC.set(Math.sin(an) * z, y + pys * 0.7 + Math.sin(t * 0.23) * 0.15, Math.cos(an) * z); mC.set(0, lerp(celular ? 5.6 : 4.4, PY, a) - pu * (celular ? 0 : 1.2), 0);
    if (fo > 0.001) { const d = celular ? 21 : 12.5; vC.lerp(new THREE.Vector3(yx + 2.6, 3.4, yo.z + d), fo); mC.lerp(new THREE.Vector3(yx * 0.9, 2.6, yo.z), fo); }
    if (temb > 0.002) { vC.y += Math.sin(t * 71) * temb; mC.y += Math.sin(t * 83 + 1) * temb * 0.7; vC.x += Math.sin(t * 59) * temb * 0.5; } cam.position.copy(vC); cam.lookAt(mC);
    const cy = lerp(lerp(celular ? h * 0.45 : h * 0.46, rect.y + rect.h / 2, a), celular ? h * 0.36 : h * 0.44, fo), cx = lerp(w / 2, rect.x + rect.w / 2, a); cam.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h); cam.updateMatrixWorld();
  }

  /* ---- cambios ---- */
  let cambio = null; const tinte = crudo(0xd97757), tinteM = crudo(0xd97757), luzM = new THREE.Color();
  function acaba() { if (!cambio) return; const c = cambio; cambio = null; cara ^= 1; U.uA.value = telas[cara].t; U.uB.value = telas[cara ^ 1].t; U.uZA.value = U.uZB.value; U.uP.value = 0; U.uFuera.value = 0; for (const q of tarjetas) q.m.visible = false; c.ok?.(); }
  const pinta = (T, f) => { f(T.g); T.t.needsUpdate = true; media(T); };
  /** Cambia la lámina que se proyecta: "corte" es seco y "toma" la voltea. */
  function pasa(f, modo, dur, zoom = 1) {
    acaba(); if (quieto || modo === "corte") { pinta(telas[cara], f); U.uZA.value = 1; pide(); return Promise.resolve(); }
    return new Promise((ok) => { cambio = { t: 0, dur, ok }; U.uM.value = MODOS[modo]; pinta(telas[cara ^ 1], f); U.uZB.value = zoom; pide(); });
  }
  const LLEGA = 1.3, ELIGE = 0.75, ENTRA = 1.35, SOLEMNE = 3.6, BOOM = 0.95;
  /** Presenta a los catorce y deja en pantalla al elegido. `avisa(i)` dice a quién señala la luz. */
  function presenta(i, f, modo, paso, avisa) {
    acaba(); if (quieto) { actor = i; pinta(telas[cara], f); U.uZA.value = 1; pide(); return Promise.resolve(); }
    return new Promise((ok) => { const fin = LLEGA + NP * paso; cambio = { t: 0, dur: fin + ELIGE + (i === GALA ? SOLEMNE : ENTRA), ok, grande: true, i, gala: i === GALA, paso, fin, avisa, q: -1, de: actor }; U.uM.value = MODOS[modo]; pinta(telas[cara ^ 1], f); U.uZB.value = 1; pide(); });
  }
  /** Otro elegido en plena presentación: la luz va directo a él. */
  function apunta(i, f) { if (!cambio?.grande) return false; const c = cambio; if (c.t > c.fin + ELIGE - 0.06) return false; c.i = i; c.gala = i === GALA; c.dur = c.fin + ELIGE + (c.gala ? SOLEMNE : ENTRA); c.t = c.fin; pinta(telas[cara ^ 1], f); return true; }
  function salta() { if (cambio?.grande) cambio.t = cambio.gala && cambio.t > cambio.fin + ELIGE + 0.2 ? cambio.dur : Math.max(cambio.t, cambio.fin + ELIGE); }

  /* ---- bucle ---- */
  let suelta = 0, chico = false, dest = 0, bri = 1, sob = 0, apaga = 0; let viva = false, raf = 0, ant = 0, t = 0, lentos = 0, cuadros = 0, tramo = 0, zMeta = 1, pub = true;
  function cuadro(ms) {
    raf = 0; const dt = Math.min(0.05, ant ? (ms - ant) / 1000 : 0.016); if (ant) { const real = ms - ant; if (real > 350) cuadros = lentos = tramo = 0; /* ventana tapada: no cuenta */ else { cuadros++; tramo += real; if (tramo > 1200) { lentos = cuadros / tramo < 0.042 ? lentos + 1 : 0; if (lentos > 1 && dpr > 0.75) { dpr = Math.max(0.72, dpr * 0.82); lentos = 0; mide(w, h, rect); } cuadros = tramo = 0; } } } ant = ms; if (!quieto) t += dt;
    k += (kM - k) * (quieto ? 1 : 1 - Math.exp(-7 * dt)); pxs += (px - pxs) * Math.min(1, 4 * dt); pys += (py - pys) * Math.min(1, 4 * dt);
    let fu = 0, pM = 0, osc = 0; if (cambio) { const c = cambio; c.t += dt; if (!c.grande) { U.uP.value = Math.min(1, c.t / c.dur); } else {
      const T = c.fin + ELIGE; U.uP.value = c.t < LLEGA ? 0.46 * smooth(0, 0.9, c.t) : c.t < T ? 0.46 + 0.07 * ((c.t - LLEGA) / (T - LLEGA)) : 0.53 + 0.47 * smooth(T, T + ENTRA, c.t); fu = smooth(BOOM - 0.1, BOOM + 0.05, c.t) * (1 - smooth(T + (c.gala ? -0.15 : 0.2), T + (c.gala ? 0.1 : ENTRA), c.t)); pM = smooth(0, 0.5, c.t) * (1 - smooth(T - 0.1, T + 0.6, c.t));
      if (c.t > BOOM && !c.b1) { c.b1 = true; T0.j = 0; dest = 1; } if (c.t > T + 0.5 && !c.b2 && !c.gala) { c.b2 = true; T0.j = T0.c = 0; dest = 1; }
      osc = smooth(0, 0.35, c.t) * (1 - smooth(BOOM - 0.06, BOOM, c.t)); if (c.gala && c.t > T) { osc = 1 - smooth(T + 1, T + 1.6, c.t); sob = 1; } const q = c.t < LLEGA ? -1 : c.t < c.fin ? clamp(Math.floor((c.t - LLEGA) / c.paso), 0, NP - 1) : c.i; if (q !== c.q) { c.q = q; if (q >= 0) { elenco[q].v = c.t < c.fin ? 6 : 10; tarjetas[q].h.v = 6; } c.avisa?.(q, c.t >= c.fin); } if (c.t >= T - 0.05 && !c.en) { c.en = true; actor = c.i; llega(elenco[c.i], c.gala); } } if (c.t >= c.dur) acaba(); }
    if (apaga > 0) { apaga -= dt; osc = Math.max(osc, smooth(0, 0.12, apaga)); if (apaga <= 0) { T0.j = T0.c = 0; dest = 1.25; } } U.uSob.value += (sob - U.uSob.value) * (quieto ? 1 : 1 - Math.exp(-3.4 * dt)); U.uFuera.value = fu; U.uHolo.value = fu; reparto(dt); if (apaga > 0) estreno.oculta(); else estreno.cuadro(dt, t);  pulso += (pM - pulso) * (1 - Math.exp(-6 * dt)); aplaude = Math.max(0, aplaude - dt); { const m = cambio?.grande || aplaude > 0 ? 1 : 0; ovacion += (m - ovacion) * (1 - Math.exp(-(m ? 7 : 2.2) * dt)); } for (const q in toma) toma[q] += ((cambio?.grande ? (q === "foc" && cambio.t > cambio.fin + ELIGE + 0.25 && !cambio.gala ? 0.9 : 0) : tomaM[q]) - toma[q]) * (quieto ? 1 : 1 - Math.exp(-(q === "foc" ? 4.5 : 1.7) * dt)); temb *= Math.exp(-7 * dt);
    // Telón: en la entrada lo abre el scroll; en la función, los cambios.
    const abre = k < 0.985 && kM < 0.985 ? smooth(0.1, 0.62, k) : cambio?.grande && cambio.t > 0.05 && cambio.t < cambio.fin + ELIGE - 0.1 ? 0 : 1; if (quieto) { telon.x = 1; telon.v = 0; } else muelle(telon, abre, dt, 90, 19); const o = clamp(telon.x, 0, 1.03); for (const m of matsT) { m.uniforms.uO.value = o; m.uniforms.uV.value = clamp(telon.v, -3, 3); }
    U.uTelon.value = 1 - smooth(0.05, 0.55, o); bri += (1 - 0.94 * osc - bri) * Math.min(1, 14 * dt); dest *= Math.exp(-4.2 * dt); T0.j += dt; T0.c += dt; uJ.value = T0.j; uK.value = T0.c; T0.humo.visible = T0.j < 2.2; T0.conf.visible = T0.c < 5.3; U.uBri.value = bri + dest; U.uFoco.value = lerp(0.16, 1, 1 - smooth(0, 0.8, o)) * lerp(1, 0.55, smooth(0.9, 1, k)) * bri * (1 - 0.7 * U.uSob.value) + dest * 0.8; U.uE.value = smooth(0.02, 0.5, o) * (apaga > 0 ? smooth(0.85, 1.05, apaga) : 1); U.uHaz.value = 0.25 + 0.75 * smooth(0.1, 0.7, o);
    if (zMeta !== 1) U.uZA.value = Math.min(zMeta, U.uZA.value + dt * 0.011);
    tinte.lerp(tinteM, Math.min(1, 5 * dt)); U.uC.value.copy(tinte); const A = telas[cara].media, B = telas[cara ^ 1].media, pp = cambio ? smooth(0.3, 0.7, U.uP.value) : 0; luzM.copy(A).lerp(B, pp).multiplyScalar(1.05); luzM.r += 0.07; luzM.g += 0.06; luzM.b += 0.055; luzM.lerp(tinte, fu * 0.55); const ce = U.uTelon.value; luzM.r = lerp(luzM.r, 0.62, ce); luzM.g = lerp(luzM.g, 0.27, ce); luzM.b = lerp(luzM.b, 0.17, ce); luzM.multiplyScalar((0.12 + 0.88 * bri) * (1 - 0.55 * U.uSob.value)); luzM.addScalar(dest * 1.1); if (quieto) U.uLuz.value.copy(luzM); else U.uLuz.value.lerp(luzM, Math.min(1, 9 * dt)); U.uT.value = t;
    for (const f of focos) { const s = f.i % 2 ? 1 : -1, v = fu; f.u.uI.value = (0.035 * smooth(0.5, 1, o) * bri * (1 - U.uSob.value) + v * 0.4) * (0.5 + 0.5 * smooth(0.2, 1, k)); f.m.visible = f.u.uI.value > 0.012; f.m.rotation.set(-0.16 - Math.sin(t * 0.5 + f.i) * 0.04 - v * 0.24, 0, f.x * 0.036 + Math.sin(t * 0.37 + f.i * 2) * 0.05 + s * Math.sin((cambio?.t ?? 0) * 3.4) * v * 0.5); }
    camara(t); pub = true; vuelta = 1 - smooth(0.05, 0.4, k); mG.visible = mB.visible = mO.visible = pub; for (const q of prendas) q.m.visible = pub; if (pub) publico(t); r.render(escena, cam); if (viva && !quieto) raf = requestAnimationFrame(cuadro);
  }
  /** Los brazos: acompañan lo que dice, aprietan el mando o señalan la pantalla. */
  const ora = { x: 0, habla: 0, mira: 0, gesto: "", t: 0 }, GRANDE = celular ? 2.7 : 2.15; let aplaude = 0;
  function brazos(a, habla, dt) {
    ora.t += habla ? dt : 0; const f = quieto ? 1 : 1 - Math.exp(-11 * dt), g = habla ? ora.gesto : "", v = habla ? ora.habla : 0, s1 = Math.sin(t * 5.3 + a.i), s2 = Math.sin(t * 3.7 + 1.4);
    const P = a.q.br && a.m > 0.25 ? a.q.br : null, L = P ? [P[0], 0.15] : g === "levanta" ? [1.2 + s1 * 0.05, 0.1] : g === "abre" ? [0.5 + s1 * 0.1, 0.5] : [v * (0.16 + 0.34 * Math.max(0, s2)), v * 0.4], R = P ? [P[1], 0.15] : g === "levanta" ? [1.2 - s1 * 0.05, 0.1] : g === "clic" ? [0.95, 0.75] : g === "pantalla" ? [1.0 + s1 * 0.06, 0.1] : g === "abre" ? [0.5 - s1 * 0.1, 0.5] : [v * (0.16 + 0.34 * Math.max(0, -s2)), v * 0.4];
    a.l ??= [0, 0]; a.r ??= [0, 0]; for (const i of [0, 1]) { a.l[i] += (L[i] - a.l[i]) * f; a.r[i] += (R[i] - a.r[i]) * f; } a.br[0].rotation.set(a.q.bx, a.l[1], -a.l[0]); a.br[1].rotation.set(a.q.par ? a.q.bx : -a.q.bx, -a.r[1], a.r[0]); const lar = (q) => 1 + Math.min(0.5, q[0] * 0.5); a.br[0].scale.x = lar(a.l); a.br[1].scale.x = lar(a.r);
    a.esc += (1 + (v && !quieto ? Math.abs(Math.sin(t * 8.5)) * 0.022 : 0) - a.esc) * f; a.rz += ((v && a.m < 0.4 ? s2 * 0.035 : 0) - a.rz) * f;
    const q = a.q; a.cu.position.y = q.y; a.cu.rotation.set(q.rx, q.ry, a.rz + q.rz); a.cu.scale.set(q.sx, a.esc * q.sy, q.sx); a.pt[0].rotation.set(-q.p, 0, q.pz); a.pt[1].rotation.set(q.par ? -q.p * 0.4 : q.p, 0, -q.pz);
  }
  /** La entrada del elegido: por un lado, del techo, del foso, de un salto o entre humo. */
  function llega(a, gala) {
    const A = a.A, X = celular ? 7.4 : 11.5, x0 = gala ? 0 : A.x[0] * (celular ? 1 : 1.35), como = gala ? "lado" : A.entra; ora.x = x0; ora.mira = 0; a.ent = false; a.hondo = a.s.v = 0;
    if (como === "salto") { a.v = 13; a.giro = Math.PI * 2; a.s.x = a.x; return; }
    a.z = MARCA; a.e = GRANDE; a.pr = 1; a.x = x0; a.y = a.v = 0;
    if (como === "lado") { a.x = A.desde * X; a.ent = true; a.ry = -A.desde * A.mira; } else if (como === "techo" || como === "rebote") a.y = 14; else if (como === "foso") a.hondo = 4.4; else if (como === "humo") { a.e = 0.05; a.giro = Math.PI * 7; T0.j = 0; }
    a.s.x = a.x;
  }
  /** Un paso hacia `mx` con el andar de cada quien. */
  function camina(a, mx, dt, ent) {
    const A = a.A, an = a.x, d = mx - a.x, lejos = Math.abs(d); if (a.ent && lejos < 0.2) { a.ent = false; if (A.vuelta) a.giro = Math.PI * 2; }
    if (A.resorte) { muelle(a.s, mx, dt, A.resorte[0], A.resorte[1]); a.x = a.s.x; }
    else { const v = (ent < 1 ? 16 : a.ent ? Math.max(A.vel * 1.35, celular ? 2.6 : 3.7) : A.vel) * (A.ritmo && ent === 1 ? A.ritmo(a.paso / a.e, t) : 1); a.x += Math.sign(d) * Math.min(lejos, dt * v * clamp(lejos * 1.5, 0.14, 1)); }
    const va = Math.abs(a.x - an) / Math.max(dt, 1e-3), marcha = lejos > 0.25 || va > 0.5 ? Math.min(1, lejos * 1.4 + va * 0.2) : 0; a.paso += Math.abs(a.x - an); a.dir = Math.sign(a.x - an) || a.dir || 1; a.m += (marcha - a.m) * (1 - Math.exp(-10 * dt));
    if (A.golpe && a.m > 0.4) { const n = Math.floor(((a.paso / a.e) * 2.2) / Math.PI); if (n !== a.n) { a.n = n; temb = Math.max(temb, A.golpe); } } if (A.gira && a.m > 0.3) a.giro += A.gira * 2.2 * dt * a.m;
  }
  /** El elenco sale del foso, se alinea y el elegido se queda de presentador; las tarjetas siguen a la luz. */
  function reparto(dt) {
    const c = cambio?.grande ? cambio : null, ent = quieto ? 1 : smooth(0.72, 0.98, k), sp = celular ? 1.1 : 1.5, T = c ? c.fin + ELIGE : 0, f = quieto ? 1 : 1 - Math.exp(-9 * dt), pub2 = c && c.t < T + 0.15;
    for (const a of elenco) { const yo = a.i === actor, sale = c && c.t > 0.12 + a.i * 0.035 && c.t < T + 0.1 + (yo ? 0 : a.i * 0.02), enFila = !!pub2 && c.t < T - 0.05 && (sale || yo), m = enFila || yo ? 1 : 0; a.pr += (m - a.pr) * f; const luz = c && c.q === a.i;
      const mx = enFila ? (a.i - (NP - 1) / 2) * sp : yo ? lerp(-14, ora.x, ent) : (a.i - (NP - 1) / 2) * sp, mz = enFila ? 5.4 + (luz ? 0.55 : 0) : yo ? MARCA : 5.4, me = enFila ? (celular ? 0.64 : 0.94) * (luz ? 1.12 : 1) : yo ? GRANDE : 0.9; if (a.pr < 0.03 && !yo) { a.x = mx; a.z = mz; a.e = me; } const an = a.x; limpia(a.q); const solo = yo && !enFila && !quieto && (!c || (c.en && (a.A.entra !== "salto" || c.gala))); if (solo) { camina(a, mx, dt, ent); a.A.pose(a.q, a.paso / a.e, a.m, t); } else { a.x += (mx - a.x) * f * 0.75; a.s.x = a.x; a.s.v = 0; a.m = 0; } a.z += (mz - a.z) * f; a.e += (me - a.e) * f;
      a.v -= 30 * dt; a.y = Math.max(0, a.y + a.v * dt); if (!a.y && a.v < 0) { const reb = a.A.entra === "rebote"; if (yo && a.v < -8) { temb = Math.max(temb, reb ? 0.12 : 0.34); a.apl = 1; if (!reb && a.v < -20) T0.j = Math.min(T0.j, 0.25); } a.v = reb && yo && a.v < -5 ? -a.v * 0.6 : 0; } a.apl = (a.apl ?? 0) * Math.exp(-9 * dt); a.hondo = Math.max(0, a.hondo - dt * 2.9); const paso = Math.min(1, Math.abs(a.x - an) / Math.max(dt, 1e-3) / 6), my = enFila ? pxs * 0.3 - a.x * 0.02 : ora.mira > 0.5 && !c ? (a.x > 0 ? -2.35 : 2.35) : solo && a.m > 0.15 ? a.dir * a.A.mira * Math.min(1, a.m * 1.5) + (pxs * 0.25 - a.x * 0.03) * (1 - a.m) : paso > 0.12 && !solo ? Math.sign(a.x - an) * 0.75 : pxs * 0.25 - a.x * 0.03; a.ry += (my - a.ry) * (a.q.seco > 0.3 ? 1 : f); if (!solo && !quieto) { a.paso += Math.abs(a.x - an); a.q.p = Math.sin(a.paso * 4) * 0.5 * Math.min(1, paso * 2) + (enFila && !luz ? Math.sin(t * 3 + a.i * 0.6) * 0.14 : 0); } if (a.apl > 0.01) { a.q.sy *= 1 - 0.34 * a.apl; a.q.sx *= 1 + 0.2 * a.apl; } if (a.y > 0.4 && solo) { a.q.br = [1.15, 1.15]; a.m = Math.max(a.m, 0.3); a.q.p = Math.sin(t * 16) * 0.4; }
      a.g.visible = a.pr > 0.02 && (yo ? ent > 0.01 : true); a.g.position.set(a.x, -2.2 * (1 - a.pr) - a.hondo + a.y + (solo ? 0 : Math.abs(Math.sin(a.paso * 2.2)) * 0.22 * Math.min(1, paso * 2.2)) + (enFila && !luz ? Math.abs(Math.sin(t * 3 + a.i * 0.6)) * 0.08 : 0), a.z); a.giro *= Math.exp(-3.4 * dt); a.g.rotation.set(0, a.ry + a.giro, 0); brazos(a, yo && !enFila, dt); a.g.scale.setScalar(a.e); }
    const p = elenco[actor], lu = c && c.q >= 0 ? elenco[c.q] : p; foco.position.set(p.x, 0.05, p.z); foco.visible = p.pr > 0.5 && ent > 0.6 && (!c || c.t > T); segui.visible = foco.visible; segui.rotation.set(-0.06, 0, Math.atan2(p.x, 16.5)); segui.material.uniforms.uI.value += ((c ? 0.34 : 0.13 + 0.2 * U.uSob.value) * (0.1 + 0.9 * bri) - segui.material.uniforms.uI.value) * Math.min(1, 5 * dt); columna.position.set(lu.x, 0.02, lu.z); columna.material.uniforms.uI.value = c && c.q >= 0 ? fuera2(c, T) * (c.t >= c.fin ? 0.42 : 0.3) : 0; columna.visible = !!c;
    barra.visible = !!c; if (c) { barra.position.set(lerp(-12.5, 12.5, clamp((c.t - BOOM) / (c.fin - BOOM))), 6.6, 6.6); barra.scale.x = c.t < c.fin ? 1 : 0.001; }
    if (c) tarjetas.forEach((q, i) => { const sel = i === c.i && c.t >= c.fin && !c.gala, luz = c.q === i, z = sel ? smooth(T - 0.05, T + 0.62, c.t) : 0, va = smooth(T, T + 0.4, c.t); q.m.visible = true; q.u.uA.value = clamp((c.t - BOOM + 0.05 - ((i * 5) % NP) * 0.028) / 0.38); muelle(q.h, luz ? 1 : c.t >= c.fin ? -0.35 : 0, dt, 240, 16); q.u.uI.value = clamp(q.h.x + (luz ? 0.3 : 0.12)); const e = anT * (1 + 0.2 * q.h.x);
      q.m.position.set(lerp(q.x, 0, z) + (sel ? 0 : va * Math.sign(q.x || 0.4) * 7), lerp(q.y + Math.sin(t * 1.4 + i) * 0.06, PY, z), lerp(q.z + q.h.x * 1.5, 0.24, z) - (sel ? 0 : va * 2)); q.m.rotation.set(0, q.ry * (1 - z), 0); q.m.scale.set(lerp(e, PW, z), lerp((e * 9) / 16, PH, z), 1); q.u.uF.value = sel ? 1 - smooth(T + 0.68, c.dur, c.t) : 1 - va; q.m.renderOrder = sel ? 7 : luz ? 6 : 5; });
  }
  const fuera2 = (c, T) => 1 - smooth(T, T + 0.4, c.t);
  function pide() { if (!raf && (viva || quieto)) raf = requestAnimationFrame(cuadro); }
  publico(0);
  // Todo compilado de antemano: así la primera presentación no da tirones.
  {
    const vis = [], todo = []; escena.traverse((o) => { if (!o.visible) { vis.push(o); o.visible = true; } if (o.isMesh || o.isPoints || o.isLine) todo.push(o); }); await Promise.race([r.compileAsync(escena, cam), new Promise((ok) => setTimeout(ok, 5000))]);
    if (r.getContext().isContextLost()) throw new Error("La gráfica soltó la sala"); // sigue la versión plana
    // La gráfica termina de preparar cada pieza la primera vez que la dibuja: se estrenan aquí, de a pocas y aún fuera de la vista, y no con el telón abriéndose.
    cam.layers.set(31); for (let i = 0; i < todo.length; i += 3) { await respiro(); const g = todo.slice(i, i + 3), f = g.map((o) => o.frustumCulled); for (const o of g) { o.layers.enable(31); o.frustumCulled = false; } r.render(escena, cam); g.forEach((o, k) => { o.layers.disable(31); o.frustumCulled = f[k]; }); }
    cam.layers.set(0); for (const o of vis) o.visible = false; for (const T of telas) { await respiro(); r.initTexture(T.t); }
  }
  return {
    mide, pasa, presenta, apunta, salta, monta, retratos, pide, apura: acaba, get ocupado() { return !!cambio?.grande; }, actua(i) { actor = i; }, plano(o) { Object.assign(tomaM, { ang: 0, cerca: 0, foc: 0 }, o); }, orador(o) { Object.assign(ora, o); pide(); }, aplauso(v = 1.4) { aplaude = v; },
    /** El gran estreno: qué pieza está en el aire, cuánto se oscurece la sala y el apagón antes de la caída. */
    estreno(n, sobrio = 0, im) { if (im) estreno.foto(im); sob = sobrio; apaga = n === 6 && estreno.est.n !== 6 && !quieto ? 1.05 : 0; estreno.va(n); pide(); },
    /** Redibuja lo que ya está en pantalla (la terminal que se escribe, la cuenta atrás). */
    refresca(f) { pinta(telas[cara], f); pide(); },
    acerca(v) { zMeta = v; if (v === 1 && !cambio) U.uZA.value = 1; },
    color(c) { tinteM.copy(crudo(c)); if (quieto) tinte.copy(tinteM); }, entra(v, ya) { kM = v; if (ya) k = v; pide(); }, get k() { return k; },
    puntero(a, b) { px = a; py = b; }, /** Fuera de la vista no dibuja y, a los pocos segundos, suelta la memoria de vídeo del lienzo. */
    activa(v) { viva = v; clearTimeout(suelta); if (v) { if (chico) { chico = false; mide(w, h, rect); } ant = 0; pide(); } else { cancelAnimationFrame(raf); raf = 0; suelta = setTimeout(() => { chico = true; r.setSize(2, 2, false); }, 4000); } },
    prueba: { U, elenco, estreno, ora, get estado() { return { k, pulso, telon: telon.x, dpr, cara, cambio: !!cambio, info: r.info.render }; }, paso: (ms) => { cancelAnimationFrame(raf); raf = 0; const v = viva; viva = false; for (let i = 0; i < ms / 16; i++) { ant = 1; cuadro(17); cancelAnimationFrame(raf); raf = 0; } viva = v; ant = 0; pide(); } },
  };
}
