import { dimensions } from "./layout.js";
export { loadCoupe } from "./vehicles.js";
import { modelParts } from "./vehicles.js";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import gsap from "gsap";
export function draw(el, bays, selected, choose, reduced, config) {
  const { columns, pitch, aisle, rows, width, length } = dimensions(
    config,
    bays?.length ?? 25,
  );
  const left = (-(columns - 1) * pitch) / 2;
  const front = (-(rows - 1) * aisle) / 2;
  const entryX = left - 7.6;
  const renderer = new T.WebGLRenderer({ antialias: true }),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(43, el.clientWidth / 330, 0.1, 200);
  renderer.setPixelRatio(
    Math.min(
      navigator.hardwareConcurrency <= 4 ? 1.25 : 2,
      window.devicePixelRatio,
    ),
  );
  renderer.setSize(el.clientWidth, 330);
  el.append(renderer.domElement);
  scene.background = new T.Color(0x181b20);
  camera.position.set(...(bays ? [8, 43, 48] : [6, 6, 9]));
  if (bays) {
    const zoom = Math.max(1, width / 34, length / 47);
    camera.position.multiplyScalar(zoom);
    camera.far = 200 * zoom;
    camera.updateProjectionMatrix();
  }
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = 1.45;
  controls.update();
  const render = () => renderer.render(scene, camera);
  controls.addEventListener("change", render);
  const light = new T.DirectionalLight(0xffffff, 2);
  light.position.set(5, 10, 3);
  const fill = new T.HemisphereLight(0xffffff, 0x777788, 1.8);
  scene.add(light, fill);
  function lighting() {
    const bright = document.documentElement.dataset.theme === "light";
    scene.background.setHex(bright ? 0xbcc3cb : 0x181b20);
    light.intensity = bright ? 2.25 : 1.95;
    fill.intensity = bright ? 2.15 : 1.7;
    render();
  }
  window.addEventListener("park-theme", lighting);
  const resize = new ResizeObserver(() => {
    if (!el.clientWidth) return;
    camera.aspect = el.clientWidth / 330;
    camera.updateProjectionMatrix();
    renderer.setSize(el.clientWidth, 330);
    render();
  });
  resize.observe(el);
  const cube = new T.BoxGeometry(),
    targets = [];
  function box(x, y, z, w, h, l, color, parent = scene) {
    let m = new T.Mesh(cube, new T.MeshStandardMaterial({ color }));
    m.scale.set(w, h, l);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  box(0, -0.2, 0, width, 0.3, length, 0x292d33);
  const { vehicle } = modelParts();
  let tween;
  if (bays) {
    for (let row = 0; row < rows; row++) {
      for (let x = -width / 2 + 2; x <= width / 2 - 2; x += 3)
        box(x, 0, front + aisle * (row + 0.5), 1.3, 0.04, 0.085, 0xe4bd20);
    }
    for (let side of [-1, 1]) {
      box((width / 2 - 0.4) * side, 0.34, 0, 0.5, 0.8, length, 0x555960);
      box((width / 2 - 0.4) * side, 0.55, 0, 0.53, 0.18, length, 0xffcf15);
    }
  }
  for (const [i, b] of (bays || [{ code: "B07" }]).entries()) {
    let x = bays ? (i % columns) * pitch + left : 0,
      z = bays ? Math.floor(i / columns) * aisle + front : 0;
    const ok = b.fits && b.status == "free";
    let m = box(
      x,
      0,
      z,
      2.8,
      0.06,
      5.6,
      !bays || b.id == selected ? 0xffcf15 : ok ? 0x318567 : 0x50565d,
    );
    if (ok) {
      targets.push(m);
      m.userData.id = b.id;
    }
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    let g = c.getContext("2d");
    g.fillStyle = b.id == selected || !bays ? "black" : "white";
    g.font = "bold 88px Arial";
    g.fillText(b.code, 38, 95);
    let label = new T.Mesh(
      new T.PlaneGeometry(2.7, 1.35),
      new T.MeshBasicMaterial({
        map: new T.CanvasTexture(c),
        transparent: true,
      }),
    );
    label.rotation.x = -Math.PI / 2;
    label.position.set(x, 0.05, z + 1.87);
    if (!bays) {
      label.rotation.x = 0;
      label.position.set(0, 2.1, -3.5);
      box(0, 2, -3.64, 2.8, 1.42, 0.1, 0xffcf15);
      box(0, 0.04, 0, 2.56, 0.03, 5.35, 0x35393d);
    }
    scene.add(label);
    if (b.status == "parked") {
      let copy = vehicle(i % 2 ? "sedan" : "suv", i % 3 ? 0x3b5376 : 0xdbdbdb);
      copy.rotation.y = Math.PI;
      copy.position.set(x, 0.04, z - 0.32);
      scene.add(copy);
    }
    if (bays && ok && b.id === selected) {
      const preview = vehicle("coupe", 0xffb700);
      scene.add(preview);
      const straight = x - entryX - 3.6,
        arc = (3.6 * Math.PI) / 2,
        end = straight + arc + 1.1;
      function drive(distance) {
        const a = T.MathUtils.clamp(
          (distance - straight) / 3.6,
          0,
          Math.PI / 2,
        );
        preview.position.set(
          Math.min(distance + entryX, x - 3.6) + 3.6 * Math.sin(a),
          0.05,
          z + 0.65 + 3.6 * Math.cos(a) - Math.max(0, distance - straight - arc),
        );
        preview.rotation.y = Math.PI / 2 + a;
        const motion = preview.userData.motion;
        motion.wheels.forEach((w) => (w.rotation.x = distance / motion.radius));
        render();
      }
      drive(reduced ? end : 0);
      if (!reduced)
        tween = gsap.to(
          { distance: 0 },
          {
            distance: end,
            duration: 3.2,
            ease: "power1.inOut",
            onUpdate() {
              drive(this.targets()[0].distance);
            },
          },
        );
    }
    if (bays && (b.id === selected || b.status === "parked")) {
      label.position.z = z + 2.27;
      label.scale.setScalar(0.76);
      label.renderOrder = 1;
    }
  }
  if (!bays) {
    const car = vehicle("coupe", 0xffb700);
    car.rotation.y = Math.PI;
    car.position.y = 0.06;
    scene.add(car);
    box(0, 1.8, -4, 34, 4, 0.45, 0x555960);
    box(0, 1, -3.75, 34, 0.24, 0.04, 0xffcf15);
    for (let i = -4; i <= 4; i++) {
      const x = i * 3.2;
      if (i) {
        box(x, 0, -2.77, 2.85, 0.045, 0.1, 0xdddddd);
        for (let side of [-1, 1])
          box(x + 1.38 * side, 0, 0, 0.1, 0.045, 5.6, 0xdddddd);
      }
      box(x, 0.12, -2.45, 1.65, 0.23, 0.28, 0x101010);
      for (let side of [-1, 1])
        box(x + side * 0.48, 0.13, -2.45, 0.42, 0.24, 0.29, 0xffcf15);
      if (i % 2) {
        box(x, 3.35, -3.68, 4, 0.1, 0.16, 0xffffff).material.emissive.setHex(
          0xffffff,
        );
        const lamp = new T.PointLight(0xe5eefc, 16, 8);
        lamp.position.set(x, 3, -2.5);
        scene.add(lamp);
        box(x, 0, 5, 0.95, 0.04, 0.11, 0xffcf15);
      } else {
        box(x + 1.62, 1.88, -2.3, 0.44, 3.8, 0.55, 0x87898d);
        for (let y of [0.35, 0.8, 1.25])
          box(x + 1.62, y, -2.3, 0.45, 0.2, 0.58, 0xffcf15);
      }
    }
    if (!reduced) car.position.set(-10, 0, 8);

    if (!reduced)
      tween = gsap.to(
        { s: 0 },
        {
          s: 8 + Math.PI * 2.5,
          duration: 4,
          ease: "power1.inOut",
          onUpdate() {
            let s = this.targets()[0].s,
              a = T.MathUtils.clamp((s - 5) / 5, 0, Math.PI / 2);
            car.position.set(
              s < 5 ? s - 10 : -5 + 5 * Math.sin(a),
              0,
              3 + 5 * Math.cos(a) - Math.max(0, s - 5 - Math.PI * 2.5),
            );
            car.rotation.y = a + Math.PI / 2;
            car.position.y = 0.06;
            const motion = car.userData.motion;
            motion.wheels.forEach((w) => (w.rotation.x = s / motion.radius));
            controls.target.copy(car.position);
            camera.position.copy(car.position).add(new T.Vector3(6, 6, 9));
            controls.update();
          },
        },
      );
  }
  renderer.domElement.onclick = (e) => {
    let ray = new T.Raycaster();
    ray.setFromCamera(
      { x: (e.offsetX / el.clientWidth) * 2 - 1, y: 1 - (e.offsetY / 330) * 2 },
      camera,
    );
    let hit = ray.intersectObjects(targets)[0];
    if (hit) choose(hit.object.userData.id);
  };
  lighting();
  return () => {
    resize.disconnect();
    window.removeEventListener("park-theme", lighting);
    tween?.kill();
    controls.dispose();
    scene.traverse((m) => {
      m.geometry?.dispose();
      if (m.material)
        for (const mat of [m.material].flat()) {
          mat.map?.dispose();
          mat.dispose();
        }
    });
    renderer.dispose();
    renderer.domElement.remove();
  };
}
