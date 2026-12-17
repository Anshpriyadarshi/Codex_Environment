import { finish } from "./finish.js";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(1600, 800);
const world = new T.Scene(),
  cam = new T.PerspectiveCamera(33, 2, 0.1, 90);
world.background = new T.Color(0x111620);
world.fog = new T.FogExp2(0x0c1016, 0.052);
const { sin, cos, PI } = Math;
const smooth = (a, b, t) => T.MathUtils.smoothstep(t, a, b);
function surface(w, h, fn) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  fn(c.getContext("2d"), w, h);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
let seed = 42;
const rand = () =>
  ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const concrete = surface(512, 512, (c, w, h) => {
  c.fillStyle = "#7e8186";
  c.fillRect(0, 0, w, h);
  for (let j = 0; j < 6; j++) {
    let s = 1.58 ** j;
    for (let i = 0; i < 200000 / s; i++) {
      c.fillStyle = rand() > 0.5 ? "#fff1" : "#0002";
      c.fillRect(rand() * w, rand() * h, s, s * 0.28);
    }
  }
});
concrete.wrapS = concrete.wrapT = T.RepeatWrapping;
const cube = new T.BoxGeometry();
function box(x, y, z, w, h, l, col, texture) {
  let m = new T.Mesh(
    cube,
    new T.MeshBasicMaterial({ color: col, map: texture || null }),
  );
  m.scale.set(w, h, l);
  m.position.set(x, y, z);
  world.add(m);
  return m;
}
const bloom = surface(256, 256, (c) => {
  let g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (let [x, v] of [
    [0, "#fff"],
    [0.06, "#ffffffab"],
    [0.25, "#ffffff37"],
    [1, "#ffffff00"],
  ])
    g.addColorStop(x, v);
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
});
function glow(parent, x, y, z, w, h, opacity, color = 0xd8eaff) {
  let m = new T.Sprite(
    new T.SpriteMaterial({
      map: bloom,
      blending: T.AdditiveBlending,
      opacity,
      color,
      depthWrite: false,
    }),
  );
  m.scale.set(w, h, 1);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const sign = surface(512, 1024, (c, w, h) => {
  c.fillStyle = "#ffce08";
  c.fillRect(0, 0, w, h);
  c.fillStyle = "#141519";
  c.textAlign = "center";
  c.font = "900 234px sans-serif";
  c.fillText("B07", 256, 375, 449);
  for (let y = 530; y < 1400; y += 150) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(512, y - 255);
    c.lineTo(512, y - 175);
    c.lineTo(0, y + 80);
    c.fill();
  }
  for (let i = 0; i < 50000; i++) {
    c.fillStyle = "#15161b38";
    c.fillRect(rand() * w, rand() * h, 2, 1);
  }
});
for (let j = 0; j < 10; j++) {
  let z = 4 - j * 5;
  box(0, 3.7, z, 44, 0.25, 5, 0x181a1c, concrete);
  box(0, 3.42, z - 1.6, 44, 0.36, 0.48, 0x26272a, concrete);
  for (let x = -15; x <= 15; x += 6) {
    if (j == 0) continue;
    box(x, 1.73, z, 0.74, 3.46, 0.76, 0x4a4c50, concrete);
    box(x, 1.5, z + 0.39, 0.73, 2.98, 0.02, 0x21232a, concrete);
    box(x, 1.22, z + 0.41, 0.73, 0.19, 0.02, 0xc89706);
    box(x, 1.22, z, 0.78, 0.19, 0.8, 0xa37d0a);
    box(x, 3.1, z - 1, 3.1, 0.09, 0.17, 0x090a0b);
    box(x, 3.04, z - 1, 2.94, 0.04, 0.15, 0xe7f3ff);
    glow(world, x, 3, z - 1, 4, 1, 0.38);
  }
  for (let x of [-1.6, 1.6]) {
    box(x, 3.48, z, 0.23, 0.12, 4.9, 0x09090c);
    box(x, 3.39, z, 0.13, 0.055, 4.1, 0xf1faff);
    glow(world, x, 3.31, z, 3, 2, 0.26);
    box(x, 0.006, z, 0.065, 0.01, 4.94, 0xfdbf02);
  }
  for (let x of [-9, -6, -3, 3, 6, 9])
    box(x, 0.005, z - 2.5, 2.88, 0.01, 0.05, 0xa0a1a2);
}
for (let j = 0; j < 9; j++) {
  for (const side of [-1, 1]) {
    box(5 * side, 2.8, 2 - j * 5, 0.17, 0.05, 4.7, 0xb8c4d4);
    box(3 * side, 2.95, 2 - j * 5, 0.07, 0.07, 4.92, 0x121416);
    glow(world, 5 * side, 2.77, 2 - j * 5, 3, 1.2, 0.24);
  }
}
box(-3, 1.33, -0.58, 0.76, 2.66, 0.02, 0xf2daac, sign);
box(-2.61, 1.33, -1, 0.04, 2.66, 0.8, 0x503e06);
box(0, 0.005, 2.85, 3.26, 0.01, 0.07, 0xffc300);
const floor = new Reflector(new T.PlaneGeometry(76, 95), {
  textureWidth: 1000,
  textureHeight: 500,
  color: 0x242426,
});
floor.position.z = -20;
floor.rotation.x = -PI / 2;
world.add(floor);
let mat = floor.material;
mat.uniforms.grit = { value: concrete };
mat.uniforms.cz = { value: 0 };
mat.fragmentShader =
  "uniform sampler2D grit; uniform float cz; varying vec3 wp;\n" +
  mat.fragmentShader
    .replace(
      "vec4 base = texture2DProj( tDiffuse, vUv );",
      `
vec2 p=wp.xz;
vec3 g=texture2D(grit,p*.3).rgb;
float n=g.r;
vec4 uv=vUv;
uv.y+=(n-.18)*.16*uv.w;
uv.x+=(n-.18)*.014*uv.w;
vec3 ref=texture2DProj(tDiffuse,uv).rgb;
float shade=smoothstep(.7,1.25,length((p-vec2(0.,cz))/vec2(1.34,2.64)));
float lights=exp(-pow((p.y-cz-3.2)*.54,2.))*exp(-p.x*p.x*.7);
vec3 rgb=vec3(.022,.024,.029)*(.28+3.*n)+ref*ref*(.08+n*1.35)+lights*vec3(.045,.138,.32)*(.4+3.*n);
float contact=length((abs(p-vec2(0.,cz))-vec2(.97,1.49))/vec2(.34,.48));
vec4 base=vec4(rgb*mix(.06,1.,shade)*mix(.035,1.,smoothstep(.15,1.1,contact)),1.);
`,
    )
    .replace("vec4( blendOverlay( base.rgb, color ), 1.0 )", "base");
mat.vertexShader =
  "varying vec3 wp;\n" +
  mat.vertexShader.replace(
    "#include <logdepthbuf_vertex>",
    "wp=(modelMatrix*vec4(position,1.)).xyz;\n#include <logdepthbuf_vertex>",
  );
const car = new T.Group();
world.add(car);
let wheels = [];
const { paint, glass, rubber, alloy, headlights, tail } = finish(world, r);
const grain = concrete.clone();
grain.colorSpace = T.NoColorSpace;
grain.repeat.set(4, 4);
if (window.paintHex) paint.color.setHex(window.paintHex);
paint.roughnessMap = grain;
window.ready = new GLTFLoader()
  .loadAsync("/car.glb")
  .then(({ scene, parser }) => {
    car.add(scene);
    scene.position.y = -0.02;
    scene.traverse((o) => {
      if (/^Wheel(Front|Rear)[LR]$/.test(o.name)) wheels.push(o);
      if (!o.isMesh) return;
      const id = parser.associations.get(o.material)?.materials;
      if (o.name === "BodyRoofPanel") {
        o.material = glass;
        return;
      }
      if (/Interior|License|Emblem/.test(o.name)) {
        o.material = new T.MeshBasicMaterial({ color: 0x040506 });
        return;
      }
      if (
        id === 11 ||
        /BodyHood$|BodyPillars|Color1|BodyRoofPanel/.test(o.name)
      )
        o.material = paint;
      else if (id === 1 || /Window|Windshield/.test(o.name)) {
        o.material = glass;
      } else if (id === 14) o.material = headlights;
      else if (id === 13) o.material = tail;
      else if (id === 18) o.material = rubber;
      else if (id === 20) o.material = alloy;
      else if (id === 16)
        o.material = new T.MeshBasicMaterial({ color: 0xffc400 });
      else {
        o.material = new T.MeshPhongMaterial({
          color: id === 20 ? 0xaaaaaa : id === 17 ? 0x434343 : 0x101113,
          specular: 0x121212,
          shininess: 42,
        });
      }
    });
    console.log(wheels.length);
  });
world.add(new T.HemisphereLight(0xffffff, 0x222532, 0.49));
const key = new T.DirectionalLight(0xfafaff, 2.2);
key.position.set(6, 7, 2);
world.add(key);
const lamps = [];
for (let x of [-0.68, 0.68]) {
  lamps.push(glow(car, x, 0.655, 2.27, 1.28, 1, 0.8, 0x389fff));
  lamps.push(glow(car, x, 0.655, 2.27, 3.1, 0.065, 0.68, 0x52baff));
}
window.frame = (t) => {
  let turn = smooth(0.34, 1, t),
    dist = 19 * (1 - t) ** 1.73;
  const pulse =
    Math.exp(-(((t - 0.3) / 0.047) ** 2)) +
    0.85 * Math.exp(-(((t - 0.835) / 0.055) ** 2));
  headlights.emissiveIntensity = 1.45 + pulse;
  lamps.forEach((lamp, i) => {
    ((lamp.material.depthTest = false),
      (lamp.material.opacity =
        (i < 2 ? 1 - smooth(0.51, 0.73, t) : 1) *
        (1.15 + pulse * 1.6 + 0.68 * (1 - turn))));
  });
  car.position.z = -dist;
  key.intensity = 0.86 + 0.14 * cos(dist * 1.25);
  mat.uniforms.cz.value = -dist;
  for (let w of wheels) w.rotation.set(dist / 0.36, 0, 0);
  cam.position.set(5.42 * turn, 0.46 + 0.93 * turn, 7.6 - 2.5 * turn);
  cam.lookAt(0, 0.79 + 0.06 * turn, 0);
  cam.setViewOffset(1600, 800, -354 * turn, 0, 1600, 800);
  r.render(world, cam);
  return r.domElement.toDataURL("image/jpeg", 0.97);
};
