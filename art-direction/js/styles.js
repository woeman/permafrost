// The four looks. A style is: a palette, how light behaves, and one finishing pass over the whole picture.
import { THREE } from './kit.js';

const base = { black: '#14110f', eye: '#1a120e', ink: '#4a3a30', skin: '#e0a98a', cheek: '#d98873', lip: '#b5645a', eyewhite: '#f3ece0', leather: '#4b3226', rope: '#b79a6b', antler: '#8a6f55', sack: '#8b7355' };

export const STYLES = [
  {
    id: 'gilded', name: 'Gilded Frost', flat: true, lod: 'lo',
    pal: { ...base, snow: '#ccd3e8', snowD: '#8a96c4', ice: '#7fa9d9', iceD: '#30507f', rock: '#4a5674', pine: '#1f4a50', wood: '#6e4a38', wood2: '#8a5c40', wall: '#6e4c44', roof: '#3d4568', stone: '#69748f', iron: '#2c3246', steel: '#8d9ab8', gold: '#e0a53c',
      red: '#a81f30', redD: '#6d1526', furw: '#e9ecf7', fur: '#c9b79d', beard: '#eef0f8', coat: '#2f6d74', coat2: '#c4763a', cloth: '#3a3f58', glove: '#3d2a26', huskyD: '#46506e', huskyL: '#e6ebf6', deer: '#7d5a48', deerL: '#cdb7a2', worker: '#4c526b', workerD: '#343a50', gift: '#2b7a6b', paper: '#efe3c4', leaf: '#3f8a5a',
      cloud: '#b9c5ea', cloudS: '#5c69a8', statue: '#c99a45', marble: '#8088b4', shed: '#3a4158', glass: '#7fd0c4', lamp: ['#ffb648', 7], window: ['#ffab3d', 3.4], campwin: ['#ff9a3c', 3], furnace: ['#ff5a1e', 5] },
    sky: { top: '#080b22', mid: '#151d49', hor: '#3a4a86', sun: '#ffd9a0', sunSize: 0, stars: 1, aurora: 1, cirrus: 0 },
    light: { sun: '#a9bdf5', sunI: 1.5, dir: [-.6, .7, -.05], sky: '#5568b0', ground: '#2b2c55', hemi: 1.15, warm: 60, fog: [60, 330] },
    clouds: { hor: '#5a5796', mid: '#20235c' }, inside: { sunI: .35, hemi: .55 },
  },
  {
    id: 'postcard', name: 'Tinted Postcard', flat: false, lod: 'hi',
    pal: { ...base, snow: '#fdf6f2', snowD: '#cfd0e2', ice: '#a9dde0', iceD: '#4d9fae', rock: '#a99a92', pine: '#5f8a72', wood: '#a06c4a', wood2: '#b98055', wall: '#cfd8c6', roof: '#5fa39c', stone: '#d8c7b0', iron: '#6b5a50', steel: '#b8b0a4', gold: '#e2a93b',
      red: '#cf3b35', redD: '#9c2a2c', furw: '#fffaf0', fur: '#e3cda8', beard: '#fffdf6', coat: '#4f97a3', coat2: '#e08a4a', cloth: '#7a6c66', glove: '#7a5138', huskyD: '#7f736e', huskyL: '#fff8ee', deer: '#b17a52', deerL: '#f0dcc0', worker: '#8f8a85', workerD: '#6f6a66', sack: '#a8a29b', gift: '#e6a0a0', paper: '#fff4d8', leaf: '#7fae6a',
      cloud: '#fff8f2', cloudS: '#e9b9b4', statue: '#e8c36a', marble: '#fbeedd', shed: '#8c8783', glass: '#bfe6dc', lamp: ['#ffd58a', 2.2], window: ['#ffcf85', 1.25], campwin: ['#d9d2c8', .9], furnace: ['#ff8a4a', 1.6] },
    sky: { top: '#4a92a8', mid: '#9cc6c6', hor: '#f0ded0', sun: '#fff0dc', sunSize: 1, stars: 0, aurora: 0, cirrus: 1 },
    light: { sun: '#fff3e2', sunI: 2.3, dir: [-.72, .55, -.1], sky: '#a9cdea', ground: '#dcbccb', hemi: .85, warm: 6, fog: [90, 480] },
    clouds: { hor: '#e6e0dc' }, inside: { sunI: 1.5, hemi: 1.0 },
  },
  {
    id: 'woodcut', name: 'Three-Block Print', flat: false, lod: 'hi',
    pal: { ...base, snow: '#ffffff', snowD: '#c9c9c9', ice: '#d8d8d8', iceD: '#4a4a4a', rock: '#6a6a6a', pine: '#2c2c2c', wood: '#5a5a5a', wood2: '#8a8a8a', wall: '#b0b0b0', roof: '#3c3c3c', stone: '#a0a0a0', iron: '#1c1c1c', steel: '#b0b0b0', gold: '#e8e8e8', skin: '#f2f2f2', cheek: '#c4c4c4', lip: '#777777', leather: '#222222', rope: '#aaaaaa', antler: '#3a3a3a', sack: '#6c6c6c', ink: '#222222', eye: '#000000',
      red: '#ff0000', redD: '#a00000', furw: '#ffffff', fur: '#d0d0d0', beard: '#ffffff', coat: '#4c4c4c', coat2: '#8a8a8a', cloth: '#333333', glove: '#1a1a1a', huskyD: '#333333', huskyL: '#ffffff', deer: '#606060', deerL: '#e8e8e8', worker: '#2a2a2a', workerD: '#151515', gift: '#9a9a9a', paper: '#ffffff', leaf: '#7a7a7a',
      cloud: '#ffffff', cloudS: '#9c9c9c', statue: '#d8d8d8', marble: '#c4c4c4', shed: '#2a2a2a', glass: '#dddddd', lamp: ['#ffffff', 1.6], window: ['#ffffff', 1.3], campwin: ['#ffffff', 1.3], furnace: ['#ff2000', 1.6] },
    sky: { top: '#3a3a3a', mid: '#8a8a8a', hor: '#efefef', sun: '#ffffff', sunSize: 1, stars: 0, aurora: 0, cirrus: 0 },
    light: { sun: '#ffffff', sunI: 2.9, dir: [-.85, .5, .05], sky: '#c8c8c8', ground: '#5a5a5a', hemi: .75, warm: 0, fog: [90, 420] },
    clouds: {}, inside: { sunI: 2.2, hemi: .6 },
  },
  {
    id: 'tin', name: 'Wind-Up Tin', flat: false, lod: 'hi', keys: true,
    pal: { ...base, snow: '#f4fafc', snowD: '#a4d3e2', ice: '#5fc3cf', iceD: '#136a86', rock: '#5d7f92', pine: '#0f7a55', wood: '#b5672c', wood2: '#e09a3a', wall: '#f6c23e', roof: '#c8232b', stone: '#7fb6bd', iron: '#1d3557', steel: '#cfd8dc', gold: '#f2b32c', skin: '#f6b592', cheek: '#ec7f74', lip: '#cc3a3a',
      red: '#d81e28', redD: '#9c1220', furw: '#fdfdf8', fur: '#f3d9a2', beard: '#fcfdfb', coat: '#1a66b8', coat2: '#f08a1d', cloth: '#16345c', glove: '#2f1d18', huskyD: '#2f5d86', huskyL: '#fbfcf8', deer: '#b0602c', deerL: '#f8deb0', worker: '#6d7f86', workerD: '#46565d', sack: '#8f8468', gift: '#1fa38c', paper: '#fdf1cc', leaf: '#45b04a',
      cloud: '#fafdfe', cloudS: '#9fd3e6', statue: '#f0b53a', marble: '#fbf0d8', shed: '#5a6b72', glass: '#a8ece4', lamp: ['#ffe08a', 3], window: ['#ffd35e', 1.7], campwin: ['#ffd35e', 1.6], furnace: ['#ff6a2a', 2.6] },
    sky: { top: '#0d4a8c', mid: '#2585c0', hor: '#8fd0dc', sun: '#ffd24a', sunSize: 2, stars: 2, aurora: 0, cirrus: 0 },
    light: { sun: '#fff0d6', sunI: 2.7, dir: [-.6, .75, -.1], sky: '#bfe4f6', ground: '#6fb0c4', hemi: .8, warm: 8, fog: [90, 520] },
    clouds: { hor: '#a8dbe0' }, inside: { sunI: 1.9, hemi: .7 },
  },
];

// Three-Block Print after dark and in a storm: the same models, less light, and a different job for the slate block
const print = STYLES.find(s => s.id === 'woodcut');
export const MOODS = {
  night: { ...print, name: 'Night', mood: [1, 0], sky: { ...print.sky, top: '#000000', mid: '#000000', hor: '#000000', sunSize: 0, stars: 1 }, light: { ...print.light, sunI: .34, hemi: .10, warm: 26, fog: [400, 900] }, inside: { sunI: .3, hemi: .12 } },
  storm: { ...print, name: 'Storm', mood: [0, 1], sky: { ...print.sky, sunSize: 0 }, light: { ...print.light, sunI: .42, hemi: .16, warm: 16, fog: [400, 900] }, inside: { sunI: .3, hemi: .12 } },
};

let env; // a photographer's softbox room, for the tin to reflect
export function setup(renderer) {
  const s = new THREE.Scene(), q = (c, i, w, h, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color('#5d7f92'); q('#ffffff', 6, 5, 2.4, [-4, 5, 3]); q('#ffe2b0', 4, 1.4, 6, [6, 2, 1]); q('#cfeaff', 3, 7, 1, [0, 3, -7]); q('#eef6fa', .9, 16, 16, [0, -6, 0]);
  const p = new THREE.PMREMGenerator(renderer); env = p.fromScene(s, .03).texture; p.dispose();
}

let grain;
function bump() { // wind-carved snow
  if (grain) return grain;
  const n = 256, d = new Uint8Array(n * n * 4), r = (x, y, s) => { const a = x / n * Math.PI * 2, b = y / n * Math.PI * 2; return Math.sin(a * s + Math.sin(b * 2 + s) * 1.7) * Math.sin(b * s * 2 + Math.sin(a * 3 + s) * 1.3); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 128 + 44 * r(x, y, 2) + 34 * r(x + 40, y, 5) + 22 * r(x, y + 90, 9) + (Math.random() - .5) * 26; d.set([v, v, v, 255], (y * n + x) * 4); }
  grain = new THREE.DataTexture(d, n, n); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.magFilter = THREE.LinearFilter; grain.minFilter = THREE.LinearMipmapLinearFilter; grain.generateMipmaps = true; grain.needsUpdate = true; return grain;
}

for (const s of [...STYLES, ...Object.values(MOODS)]) {
  const cols = {}, mats = {};
  s.colour = k => cols[k] ||= (() => { const v = s.pal[k] ?? (console.warn('no colour for', k), '#ff00ff'); return Array.isArray(v) ? new THREE.Color(v[0]).multiplyScalar(v[1]) : new THREE.Color(v); })();
  s.material = cls => mats[cls] ||= (() => {
    const o = { vertexColors: true, side: THREE.DoubleSide };
    if (cls === 'glow' || cls === 'camp') return new THREE.MeshBasicMaterial({ ...o, fog: false });
    if (cls === 'glass') return new THREE.MeshStandardMaterial({ ...o, transparent: true, opacity: .32, roughness: .12, metalness: 0, depthWrite: false });
    const ground = cls === 'ground', snow = cls === 'snow' || ground;
    if (s.id === 'gilded') return cls === 'metal' ? new THREE.MeshPhongMaterial({ ...o, flatShading: true, shininess: 40, specular: '#7a6a58' }) : cls === 'ice' ? new THREE.MeshPhongMaterial({ ...o, flatShading: true, shininess: 60, specular: '#5878b8' }) : new THREE.MeshLambertMaterial({ ...o, flatShading: true });
    if (s.id === 'woodcut') return new THREE.MeshLambertMaterial(o);
    if (s.id === 'postcard') return new THREE.MeshStandardMaterial({ ...o, roughness: cls === 'metal' ? .45 : cls === 'ice' ? .35 : .92, metalness: cls === 'metal' ? .25 : 0, ...(ground && { bumpMap: bump(), bumpScale: 1.6 }) });
    const t = { ...o, envMap: env, envMapIntensity: snow ? .22 : .75, roughness: snow ? .5 : .3, metalness: cls === 'metal' ? .85 : 0, clearcoat: snow ? .25 : .9, clearcoatRoughness: .12 };
    return new THREE.MeshPhysicalMaterial(t);
  })();
}

// ---------- the finishing pass ----------
const COMMON = /* glsl */`
varying vec2 vUv; uniform sampler2D tC, tB, tE; uniform vec2 res; uniform float time, inside; uniform vec3 sunUv; uniform vec2 mood; uniform float lines;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 film(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c)); }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
`;
const FINISH = {
  gilded: /* glsl */`void main(){
    vec3 c=texture2D(tC,vUv).rgb, b=texture2D(tB,vUv).rgb;
    c+=max(b-.42,0.)*vec3(1.05,.8,.5)*.85;
    float L=lum(c); c=mix(c,c*vec3(.86,.95,1.18),smoothstep(.35,.0,L)); c=film(c*1.05);
    c=mix(vec3(lum(c)),c,1.04); vec2 q=vUv-.5; c*=1.-dot(q,q)*1.0;
    c=srgb(c); c+=(h21(vUv*res+time)-.5)*.02; gl_FragColor=vec4(c,1.);
  }`,
  postcard: /* glsl */`void main(){
    vec2 px=1./res; vec3 s=texture2D(tC,vUv).rgb, halo=texture2D(tB,vUv).rgb;
    float L=lum(film(s*.72+max(halo-.8,0.)*.3));                       // the photograph: sharp, and only light and dark
    vec3 w=texture2D(tB,vUv+vec2(.0045,-.0035)).rgb*.62+texture2D(tC,vUv+vec2(.0045,-.0035)).rgb*.38; // the paint: soft, and slipped off its lines
    vec3 tint=w/max(lum(w),.02); tint=mix(vec3(1.),tint,1.2); tint=clamp(tint,.25,2.3);
    L=srgb(vec3(L)).r; L=smoothstep(.02,1.0,L)*.97+.02;
    vec3 ramp=mix(mix(vec3(.15,.11,.11),vec3(.58,.52,.50),smoothstep(0.,.55,L)),vec3(1.,.985,.945),smoothstep(.42,1.,L));
    vec3 c=ramp*mix(vec3(1.),tint,.92);
    float f=vn(vUv*res*vec2(.55,.13))*.5+vn(vUv*res*vec2(.12,.6))*.5; c*=.955+f*.075;
    c+=(h21(floor(vUv*res/1.5)+floor(time*8.))-.5)*.05;
    vec2 q=abs(vUv-.5); c=mix(c,vec3(.98,.93,.82),smoothstep(.30,.75,length(q*vec2(.95,1.05)))*.5);
    float sc=step(.9965,vn(vec2(vUv.x*res.x*.5,floor(time*5.)*7.+vUv.y*2.))); c=mix(c,vec3(1.,.97,.9),sc*.35);
    vec2 e=min(vUv,1.-vUv)*res; float m=min(res.x,res.y)*.028, d=min(e.x,e.y)+(vn(vUv*res*.07)-.5)*m*.35; c=mix(vec3(.985,.95,.87)*(.97+f*.04),c,smoothstep(m-1.,m+1.,d));
    gl_FragColor=vec4(c,1.);
  }`,
  woodcut: /* glsl */`
    uniform float wake, frost, breakFlash, goldAmt; uniform vec2 frostGap;
    float D(vec2 u){ return texture2D(tE,u).b; } vec2 N(vec2 u){ return texture2D(tE,u).rg*2.-1.; } float A(vec2 u){ return texture2D(tE,u).a; }
    void main(){
      float S=res.y/520.; vec2 p=vUv*res/max(S,.62), px=max(S,.62)*.95/res; vec4 e=texture2D(tE,vUv);
      vec3 raw=texture2D(tC,vUv).rgb, c=film(raw*.9); float dim=min(mood.x+mood.y,1.);
      float red=mix(smoothstep(.16,.42,c.r-max(c.g,c.b)),smoothstep(.45,.7,1.-max(raw.g,raw.b)/max(raw.r,.004))*step(.004,raw.r),dim); float L=srgb(vec3(red>.5?c.r*.72:lum(c))).r;
      float wob=(vn(p*.035)-.5)*6.+(vn(p*.2)-.5)*.6, line, sp=6.4, far=e.a*smoothstep(5.5,6.7,e.b*9.5); // far: 0 up to about 45 m, 1 past 100 m
      if(e.a<.5){ vec2 q=(vUv-sunUv.xy)*vec2(res.x/res.y,1.); float r=length(q), a=atan(q.y,q.x);
        if(sunUv.z>.5){ float n=72.; line=abs(fract(a/6.28318*n+wob*.03)-.5)*2.; L=mix(1.,.36,smoothstep(.12,1.05,r)); if(r<.105) L=1.; }
        else { line=abs(fract((p.y+wob)/sp)-.5)*2.; }
      } else { vec2 n=e.rg*2.-1.; float w=n.y*26.+n.x*13.; line=abs(fract((p.y+p.x*.34*sign(n.x+.02)+w+wob*.6)/sp)-.5)*2.; }
      float hi=e.a<.5?.80:mix(.56,.27,dim); // carved lines stay in the shadows; light tones print clean
      float ink=1.-smoothstep(-.13,.13,line-(1.-smoothstep(.10,hi,L))*1.05);
      ink*=lines; ink=max(ink,1.-smoothstep(mix(.13,.09,dim),mix(.18,.14,dim),L)); ink*=1.-smoothstep(hi-.07,hi,L); ink*=1.-far;
      float d0=D(vUv), g=0.,k=0.; vec2 n0=N(vUv);
      for(int i=0;i<4;i++){ vec2 o=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1); vec2 u=vUv+o*px; g=max(g,abs(D(u)-d0)); k=max(k,length(N(u)-n0)); g=max(g,abs(A(u)-e.a)*.5); }
      float edge=max(smoothstep(.012,.022,g),smoothstep(.95,1.3,k)*(1.-far)); 
      vec2 slip=vec2(2.2,-1.6)*S/res; vec3 c2=film(texture2D(tC,vUv+slip).rgb*.9); float r2=smoothstep(.16,.42,c2.r-max(c2.g,c2.b)), L2=srgb(vec3(lum(c2))).r, a2=A(vUv+slip);
      vec3 paperBase=vec3(.945,.905,.815), slateMul=vec3(.55,.70,.74), farMul=vec3(.34,.47,.52), redInk=vec3(.76,.145,.10);
      if(wake>.001){
        paperBase=mix(paperBase,vec3(.985,.980,.955),wake);
        slateMul=mix(slateMul,vec3(.190,.508,.622),wake);
        farMul=mix(farMul,vec3(.115,.340,.445),wake);
        redInk=mix(redInk,vec3(.867,.165,.110),wake);
      }
      vec3 paper=paperBase*(.965+.05*vn(vUv*res*.4)); float grainy=smoothstep(.16,.34,vn(p*vec2(.05,.55))+.28*vn(p*.9));
      float blue=(a2<.5?smoothstep(.95,.35,L):smoothstep(.66,.58,L2))*(1.-r2)*(.80+.2*grainy);
      vec3 o=mix(paper,paper*slateMul,blue); o=mix(o,redInk*(.94+.1*grainy),r2*(.9+.1*grainy));
      // distance: two flat slates and a soft outline, no lines at all
      o=mix(o,paper*farMul,far*(1.-red)*(1.-smoothstep(.24,.30,L)));
      float carve=edge*step(L,.2)*(1.-red)*(1.-far); ink=max(ink*(1.-carve),edge*(1.-carve)); ink*=.86+.14*grainy;
      o=mix(o,mix(vec3(.075,.065,.07),vec3(.20,.29,.33),far),ink);
      if(dim>0.) { // night and storm: the slate block covers the whole sheet, and only lamplight is bare paper
        float z=exp2(e.b*9.5)-1., lamp=smoothstep(.50,.66,L)*(1.-red), dark=1.-smoothstep(.15,.24,L);
        vec3 nBase=mix(vec3(.37,.50,.55),vec3(.70,.79,.80),mood.y), nDeep=mix(vec3(.15,.22,.26),vec3(.40,.52,.56),mood.y);
        if(wake>.001){
          nBase=mix(nBase,mix(vec3(.17,.42,.54),vec3(.46,.67,.75),mood.y),wake);
          nDeep=mix(nDeep,mix(vec3(.07,.19,.28),vec3(.22,.40,.50),mood.y),wake);
        }
        vec3 base=paper*nBase, deep=paper*nDeep, black=vec3(.075,.065,.07);
        float fade=e.a*mix(smoothstep(45.,100.,z),smoothstep(14.,44.,z),mood.y), gone=mood.y*max(1.-e.a,smoothstep(42.,95.,z));
        vec3 q=mix(base,mix(black,deep,fade),dark); q=mix(q,mix(black,deep,fade),max(ink*(1.-dark),edge*(1.-dark))*(1.-lamp*.85)); q=mix(q,base,edge*dark*(1.-fade));
        q=mix(q,mix(vec3(.60,.10,.075),redInk,smoothstep(.1,.4,L)),red*(1.-edge*.9)); q=mix(q,base,gone); q=mix(q,paper,lamp);
        if(e.a<.5&&mood.x>.5) q=mix(black,paper,smoothstep(.45,.7,L));
        float gust=smoothstep(.70,.78,vn(mat2(.94,.34,-.34,.94)*p*vec2(.011,.30)+vec2(-time*2.2,time*.7))); q=mix(q,paper,gust*mood.y*.8*(1.-inside*step(z,12.)*e.a));
        o=q*(.95+.05*grainy);
      }
      if(goldAmt>.001){
        vec3 goldInk=vec3(.890,.675,.227)*(.94+.08*grainy);
        float zDist=exp2(e.b*9.5)-1.;
        float goldTag=smoothstep(.14,.32,min(c.r,c.g)-c.b)*(1.-red)*step(20.,zDist);
        if(goldTag>.01) o=mix(o,goldInk,goldTag*goldAmt*(1.-edge*.85));
        if(dim<.5){
          if(e.a<.5&&sunUv.z>.5){
            vec2 q=(vUv-sunUv.xy)*vec2(res.x/res.y,1.); float rS=length(q), aS=atan(q.y,q.x);
            float ray=step(.62,fract(aS/6.28318*20.+(vn(p*.02)-.5)*.08));
            float rayBand=ray*smoothstep(.112,.128,rS)*smoothstep(.92,.24,rS);
            float sunRim=smoothstep(.092,.106,rS)*smoothstep(.126,.108,rS);
            o=mix(o,goldInk,clamp(rayBand*.90+sunRim,0.,1.)*goldAmt);
          } else if(e.a>.5&&zDist>26.&&L>.83&&L2>.80&&red<.2){
            // Crisp flat gold leaf strictly along upper sunward cloud edges (>26m away & bright cloud on both sides — never chains/people/sleigh!)
            vec2 nu=e.rg*2.-1.;
            float topRim=step(.36,nu.y)*step(.18,edge);
            float crestBand=step(.62,nu.y)*(1.-step(.80,nu.y));
            o=mix(o,goldInk,clamp(max(topRim,crestBand*.92),0.,1.)*goldAmt);
          }
        } else if(e.a<.5&&mood.x>.5){
          // Night above the clouds: carved folded gold-leaf aurora curtains (flat ink, zero gradient!)
          vec2 av=vec2(vUv.x*2.6,vUv.y);
          float fold1=.56+.11*sin(av.x*2.4+time*.18)+.06*sin(av.x*5.2-time*.11);
          float fold2=.70+.09*sin(av.x*3.1-time*.14+1.6)+.05*cos(av.x*6.4+time*.09);
          float rib=abs(fract(av.x*11.+sin(av.y*6.)*.35)-.5)*2.;
          float cur1=step(fold1,av.y)*(1.-step(fold1+.155,av.y))*step(.22,rib);
          float cur2=step(fold2,av.y)*(1.-step(fold2+.125,av.y))*step(.28,rib);
          float cEdge=(step(fold1-.008,av.y)*(1.-step(fold1+.008,av.y)))
                     +(step(fold2-.008,av.y)*(1.-step(fold2+.008,av.y)));
          float au=clamp(max(cur1,cur2),0.,1.)*goldAmt;
          o=mix(o,goldInk,au);
          o=mix(o,vec3(.075,.065,.07),clamp(cEdge,0.,1.)*goldAmt);
        }
      }
      if(frost>.001){
        // Organic hard-edged Nordic woodblock ice ferns growing INWARD from the 4 corners & edges (zero blur/gradients!)
        vec2 cUv=vUv-frostGap; vec2 asp=vec2(res.x/res.y,1.);
        vec2 fp=cUv*asp;
        // Domain-warped organic fern coordinates anchored toward the 4 corners
        vec2 corner=abs(vUv-.5)*2.; // 0 at center, (1,1) at the four corners
        float cornerBias=length(corner*vec2(.92,.96))*.78+max(corner.x,corner.y)*.42;
        // Warp angle gently so ferns curl organically like real window frost instead of symmetric spokes
        float w1=(vn(fp*3.8+vec2(1.7,3.1))-.5)*.95+(vn(fp*9.5)-.5)*.35;
        float w2=(vn(fp*6.2+vec2(5.2,1.4))-.5)*.6;
        float aF=atan(fp.y,fp.x)+w1*.38;
        float rF=length(fp);
        // Jagged branching fern fronds creeping inward from corners (leaves generous clear center!)
        float branch1=sin(aF*4.+w2*1.4)*.11+sin(aF*9.-1.1+w1)*.075+sin(aF*19.+w2*2.)*.038;
        float frondTip=abs(fract(aF/6.28318*11.+w1*.22)-.5)*2.;
        float feather=sin(rF*28.-frondTip*7.5+w2*3.)*.032*(1.-frondTip);
        // Aperture: at frost=0.65 (Beat 3) leaves wide open ~64% center; at frost=1.0 (Silence) closes to tight ~44% window!
        float thresh=mix(1.48,.68,frost);
        float reach=cornerBias+branch1*(.45+.55*frost)+feather*frost;
        // Strictly HARD woodcut step edges (only ~1.5 px anti-alias, zero soft wash!)
        float pxW=3.2/min(res.x,res.y);
        float fMask=smoothstep(thresh-pxW,thresh+pxW,reach);
        float rimInk=smoothstep(thresh-pxW*3.2,thresh-pxW,reach)*(1.-smoothstep(thresh+pxW,thresh+pxW*3.2,reach));
        // Inside the frost: flat bare paper + crisp carved glacier-slate fern veins & fine black ice spines
        float subVein=step(.58,abs(fract(rF*18.-frondTip*4.2+w2*1.5)-.5)*2.)*step(.18,1.-frondTip);
        float majorSpine=step(.92,1.-frondTip)*smoothstep(thresh+.02,thresh+.18,reach);
        float outerSlate=step(thresh+.14,reach+w2*.06);
        vec3 fSlate=paper*slateMul, fInk=vec3(.075,.065,.07);
        vec3 fCol=mix(paper,fSlate,clamp(subVein*.85+outerSlate*.35,0.,1.));
        fCol=mix(fCol,fInk,clamp(majorSpine*.85,0.,1.));
        o=mix(o,fCol,fMask);
        o=mix(o,fInk,rimInk*.95*smoothstep(.04,.20,frost));
      }
      if(breakFlash>.001){
        o=mix(o,paper,clamp(breakFlash*.52,0.,1.));
      }
      vec2 b=min(vUv,1.-vUv)*res; float m=min(res.x,res.y)*.03,d=min(b.x,b.y)+(vn(vUv*res*.05)-.5)*m*.3; o=mix(paper,o,smoothstep(m-1.,m+.5,d));
      gl_FragColor=vec4(o,1.);
    }`,
  tin: /* glsl */`void main(){
    vec3 s=texture2D(tC,vUv).rgb,b=texture2D(tB,vUv).rgb; float f=smoothstep(vUv.y<.44?.26:.2,.52,abs(vUv.y-.44))*(1.-inside*.65);
    vec3 c=mix(s,b,f*.92); c+=max(b-.95,0.)*.35; c=film(c*1.02); c=mix(vec3(lum(c)),c,1.22); c=srgb(c); c=mix(c,smoothstep(0.,1.,c),.35);
    vec2 g=vUv*res; float a=.26; g=mat2(cos(a),-sin(a),sin(a),cos(a))*g/3.2; float dot_=length(fract(g)-.5); c-=(1.-smoothstep(.25,.45,dot_))*.028*(1.-f); // printer's dots
    vec2 q=vUv-.5; c*=vec3(1.)-dot(q,q)*vec3(.2,.28,.36); gl_FragColor=vec4(c,1.);
  }`,
};

const quadV = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.Camera();
const blurM = new THREE.ShaderMaterial({ vertexShader: quadV, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, fragmentShader: 'varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=min(texture2D(t,vUv).rgb,vec3(12.))*.227; c+=min((texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316,vec3(12.)); c+=min((texture2D(t,vUv+d*3.23).rgb+texture2D(t,vUv-d*3.23).rgb)*.0703,vec3(12.)); gl_FragColor=vec4(c,1.); }' });
const edgeM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: `varying vec3 vN; varying float vZ; #include <common>
  void main(){ #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  vN=normalize(transformedNormal); #include <begin_vertex>
  #include <project_vertex>
  vZ=-mvPosition.z; }`.replace(/(#include <\w+>)/g, '\n$1\n'), fragmentShader: 'varying vec3 vN; varying float vZ; void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; gl_FragColor=vec4(n.xy*.5+.5,log2(vZ+1.)/9.5,1.); }' });

export class Painter {
  constructor(renderer, type = THREE.HalfFloatType) { this.r = renderer; this.type = type; this.sets = {}; this.fin = {}; }
  targets(w, h) {
    if (this.w === w && this.h === h) return this.t;
    for (const k in this.t || {}) this.t[k].dispose();
    const mk = (a, b, o) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: this.type, ...o });
    this.w = w; this.h = h; return this.t = { c: mk(w, h, { samples: 4 }), e: mk(w, h), a: mk(w / 4, h / 4, { depthBuffer: false }), b: mk(w / 4, h / 4, { depthBuffer: false }) };
  }
  pass(mat, target) { quad.material = mat; this.r.setRenderTarget(target); this.r.render(qs, qc); }
  // draws one world in one style into a box on the canvas (device pixels, y up)
  draw(world, style, box, t) {
    const r = this.r, [x, y, w, h] = box, T = this.targets(w, h), cam = world.camera;
    cam.aspect = w / h; cam.updateProjectionMatrix(); cam.layers.enableAll();
    r.setRenderTarget(T.c); r.clear(); r.render(world.scene, cam);
    if (style.id === 'woodcut') { const s = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; cam.layers.set(0); world.scene.overrideMaterial = edgeM; const a = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(T.e); r.clear(); r.render(world.scene, cam); world.scene.overrideMaterial = null; r.setClearColor(0, a); r.shadowMap.autoUpdate = s; cam.layers.enableAll(); }
    else {
      const d = blurM.uniforms, k = style.id === 'postcard' ? 1.1 : 1.35;
      d.t.value = T.c.texture; d.d.value.set(1.6 / w, 0); this.pass(blurM, T.a);
      const n = style.id === 'gilded' ? 3 : 2;
      for (let i = 0; i < n; i++) { d.t.value = T.a.texture; d.d.value.set(0, k * (1 + i) * 4 / h * (h / 900 + .45)); this.pass(blurM, T.b); d.t.value = T.b.texture; d.d.value.set(k * (1 + i) * 4 / w * (h / 900 + .45), 0); this.pass(blurM, T.a); }
    }
    const f = this.fin[style.id] ||= new THREE.ShaderMaterial({ vertexShader: quadV, fragmentShader: COMMON + FINISH[style.id], depthTest: false, depthWrite: false, uniforms: { tC: { value: null }, tB: { value: null }, tE: { value: null }, res: { value: new THREE.Vector2() }, time: { value: 0 }, inside: { value: 0 }, sunUv: { value: new THREE.Vector3() }, mood: { value: new THREE.Vector2() }, lines: { value: 1 }, wake: { value: 0 }, frost: { value: 0 }, breakFlash: { value: 0 }, goldAmt: { value: 0 }, frostGap: { value: new THREE.Vector2(0.5, 0.52) } } });
    f.uniforms.tC.value = T.c.texture; f.uniforms.tB.value = T.a.texture; f.uniforms.tE.value = T.e.texture; f.uniforms.res.value.set(w, h); f.uniforms.time.value = t % 60; f.uniforms.inside.value = world.inside ? 1 : 0; f.uniforms.lines.value = this.lines ?? 1; f.uniforms.mood.value.set(...(style.mood || [0, 0]));
    const fu = world.finishUniforms;
    f.uniforms.wake.value = fu?.wake ?? 0;
    f.uniforms.frost.value = fu?.frost ?? 0;
    f.uniforms.breakFlash.value = fu?.breakFlash ?? 0;
    f.uniforms.goldAmt.value = fu?.goldAmt ?? 0;
    if (fu?.frostGap) f.uniforms.frostGap.value.set(fu.frostGap[0], fu.frostGap[1]);
    else f.uniforms.frostGap.value.set(0.5, 0.52);
    const s = world.sunDir.clone().multiplyScalar(500).add(cam.position).project(cam); f.uniforms.sunUv.value.set(s.x * .5 + .5, s.y * .5 + .5, s.z < 1 && !style.mood ? 1 : 0);
    quad.material = f; r.setRenderTarget(null); const pr = r.getPixelRatio();
    r.setViewport(x / pr, y / pr, w / pr, h / pr); r.setScissor(x / pr, y / pr, w / pr, h / pr); r.setScissorTest(true); r.render(qs, qc); r.setScissorTest(false);
  }
}

// ---------- sky ----------
export function sky(style, sceneId) {
  const o = { ...style.sky, ...(sceneId === 'clouds' ? style.clouds : {}) }, c = k => ({ value: new THREE.Color(o[k]) });
  const dir = new THREE.Vector3(...[.13, style.id === 'tin' ? .33 : .27, .95]).normalize();
  const m = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: c('top'), mid: c('mid'), hor: c('hor'), sun: c('sun'), dir: { value: dir }, k: { value: new THREE.Vector4(o.sunSize, o.stars, o.aurora, o.cirrus) }, time: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`varying vec3 d; uniform vec3 top,mid,hor,sun,dir; uniform vec4 k; uniform float time;
      float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(hor,mid,smoothstep(0.,.17,y)); c=mix(c,top,smoothstep(.12,.55,y)); if(v.y<0.) c=hor;
        vec2 w2=normalize(v.xz+1e-5)+3.; float a=atan(v.x,v.z), sd=max(dot(v,dir),0.);
        if(k.x>.5&&k.x<1.5){ c+=sun*(pow(sd,900.)*2.5+pow(sd,60.)*.3+pow(sd,9.)*.1); }
        if(k.x>1.5){ float an=acos(min(sd,1.)); vec3 e=normalize(v-dir*dot(v,dir)); float ra=atan(e.x,e.y); float ray=step(.5,fract(ra/6.28318*16.+time*.01)); c=mix(c,sun,smoothstep(.092,.088,an)); c=mix(c,mix(c,sun,.42),ray*smoothstep(.11,.115,an)*smoothstep(.34,.33,an)); }
        if(k.y>.5&&k.y<1.5){ vec2 g=vec2(a*70.,v.y*90.); vec2 i=floor(g); float r=h(i); vec2 o=fract(g)-.5-(vec2(h(i+3.),h(i+7.))-.5)*.6; c+=vec3(.9,.95,1.)*step(.93,r)*smoothstep(.12,.0,length(o))*(.5+.5*sin(time*2.+r*90.))*smoothstep(.03,.25,v.y)*1.3; }
        if(k.y>1.5){ vec2 g=vec2(a*9.+floor(v.y*11.)*.5,v.y*11.); vec2 i=floor(g),o=fract(g)-.5; float an=atan(o.x,o.y),r=length(o),st=.13*(1.+.45*cos(an*5.)); if(h(i)>.55&&v.y>.2) c=mix(c,vec3(1.,.86,.42),smoothstep(st,st-.02,r)*.9); }
        if(k.z>.5){ for(int i=0;i<3;i++){ float f=float(i), q=.17+f*.12+.07*sin(a*(2.+f)+time*.05+f*2.)+.05*n(w2*3.+vec2(f*9.,time*.08)); float e=v.y-q; float w=(e<0.?exp(e*46.):exp(-e*(5.+f*1.5))); w*=.45+.75*n(w2*13.+vec2(time*.25+f*5.,f)); w*=.35+.9*n(w2*2.2+vec2(f*4.-time*.04,f*3.)); c+=mix(vec3(.12,.95,.62),vec3(.62,.28,.95),smoothstep(0.,.3,e))*w*(.62-f*.14); } }
        if(k.w>.5){ float s=n(vec2(a*2.6+time*.004,v.y*17.))*.6+n(vec2(a*8.,v.y*46.+3.))*.4; c=mix(c,vec3(1.,.965,.9),smoothstep(.5,.82,s)*smoothstep(.03,.16,v.y)*smoothstep(.8,.3,v.y)*.75); }
        gl_FragColor=vec4(c,1.); }`,
  }));
  m.renderOrder = -10; m.layers.set(1); m.userData.dir = dir; m.userData.hor = new THREE.Color(o.hor); return m;
}

// soft round specks: snow spray, smoke, breath
export function specks(n, colour, additive) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n * 2);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 2));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { col: { value: colour }, H: { value: 600 } },
    vertexShader: 'attribute vec2 s; varying float a; uniform float H; void main(){ vec4 v=modelViewMatrix*vec4(position,1.); a=s.y*smoothstep(1.2,4.,-v.z); gl_PointSize=clamp(s.x*H/max(-v.z,.2),0.,H*.5); gl_Position=projectionMatrix*v; }',
    fragmentShader: 'uniform vec3 col; varying float a; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(col,a*smoothstep(1.,.25,r)); }' }));
  m.frustumCulled = false; m.layers.set(1); m.onBeforeRender = (r, sc, cam) => { m.material.uniforms.H.value = (r.getRenderTarget()?.height || 600) * cam.projectionMatrix.elements[5]; };
  m.fill = f => { for (let i = 0; i < n; i++) { const q = f(i, n); p[i * 3] = q[0]; p[i * 3 + 1] = q[1]; p[i * 3 + 2] = q[2]; s[i * 2] = q[3]; s[i * 2 + 1] = q[4]; } g.attributes.position.needsUpdate = g.attributes.s.needsUpdate = true; };
  return m;
}
