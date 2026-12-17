export { loadCoupe } from "./vehicles.js";
import { finish } from "../motion/finish.js";
import { interior } from "./interior.js";
import gsap from "gsap";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { modelParts } from "./vehicles.js";

function texture(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
const gold = 0xffce13;
export function tour(host, reduced) {
  const stage = host.querySelector(".tour-stage");
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(43, 1, 0.1, 130);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = true;
  controls.screenSpacePanning = false;
  controls.zoomSpeed = 1.15;
  controls.panSpeed = 0.83;
  controls.zoomToCursor = true;
  controls.maxTargetRadius = 18;
  controls.minDistance = 1.1;
  controls.maxDistance = 52;
  controls.maxPolarAngle = Math.PI * 0.498;
  controls.minPolarAngle = 0.01;
  controls.enableZoom = true;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  stage.append(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-label", "Virtual garage. Drag to rotate the view.");
  const { block, vehicle } = modelParts();
  const studio = finish(scene, renderer);
  scene.environmentIntensity = 0.51;
  const concrete = texture(1024, 256, (g, w, h) => {
    g.fillStyle = "#444b55";
    g.fillRect(0, 0, w, h);
    for (let j = 0; j < 38000; j++) {
      g.fillStyle = j % 2 ? "#0a101b23" : "#ffffff0d";
      g.fillRect(Math.random() * w, Math.random() * h, Math.random() * 4, 1);
    }
    for (let x = 0; x < w; x += 128) {
      g.fillStyle = "#13171f88";
      g.fillRect(x, 0, 1, h);
      g.fillStyle = "#ffffff2a";
      g.fillRect(x + 1, 0, 1, h);
      for (const y of [30, 120, 218])
        for (const offset of [12, 116]) {
          g.fillStyle = "#12171a80";
          g.beginPath();
          g.arc(x + offset, y, 1.6, 0, 7);
          g.fill();
        }
    }
    const fade = g.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, "#0006");
    fade.addColorStop(0.18, "#ccdfff19");
    fade.addColorStop(0.7, "#070d131c");
    fade.addColorStop(1, "#000b");
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  });
  const wall = new T.MeshBasicMaterial({ map: concrete });
  const glow = new T.MeshBasicMaterial({ color: 0xf5fbff });
  const yellow = new T.MeshBasicMaterial({ color: gold });
  const shell = interior(scene, block, glow, yellow, wall);
  const floor = texture(2048, 1536, (g, w, h) => {
    g.fillStyle = "#30353c";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90000; i++) {
      g.fillStyle = i % 2 ? "#0001" : "#fff1";
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    for (let x = 0; x < w; x += 68) {
      const gradient = g.createLinearGradient(x, 0, x + 68, 0);
      gradient.addColorStop(0, "#131a2230");
      gradient.addColorStop(0.5, "#59636a16");
      gradient.addColorStop(1, "#1a1c2308");
      g.fillStyle = gradient;
      g.fillRect(x, 0, 68, h);
    }
    g.translate(w / 2, h / 2);
    g.scale(w / 28, h / 21);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold .55px Arial";
    for (const side of [-1, 1]) {
      for (let i = -3; i <= 3; i++) {
        const x = i * 3.2;
        g.save();
        g.translate(x, side * 6.34);
        g.lineWidth = 0.07;
        g.strokeStyle = "#ccd0cf";
        g.strokeRect(-1.55, -2.8, 3.1, 5.6);
        g.fillStyle = "#f4f4ef";
        g.fillText((side === 1 ? "A" : "B") + "0" + (i + 4), 0, -side * 2.36);
        g.restore();
      }
      g.fillStyle = "#ecb516";
      g.fillRect(-14, side * 3.17, 28, 0.075);
    }
    for (let i = -12; i <= 12; i += 2) {
      g.fillStyle = "#dadcde";
      g.fillRect(i, -0.04, 0.92, 0.08);
    }
    for (let i = -10; i <= 10; i += 5) {
      g.save();
      g.translate(i, 1.5);
      g.fillStyle = "#ffce13";
      g.fill(new Path2D("M-1 -.1 H.4 V-.36 L1 0 .4 .36 V.1 H-1 Z"));
      g.restore();
    }
    for (let x = -12; x <= 12; x += 4) {
      g.fillStyle = "#10151d";
      g.fillRect(x, -10, 0.018, 20);
      const light = g.createRadialGradient(x, 0, 0.2, x, 0, 6);
      light.addColorStop(0, "#ffffff1a");
      light.addColorStop(1, "#ffffff00");
      g.fillStyle = light;
      g.fillRect(x - 6, -7, 12, 14);
      for (const sign of [-1, 1]) {
        g.save();
        g.translate(x + 1.8, sign * 5.5);
        g.scale(1, 3.4);
        const pool = g.createRadialGradient(0, 0, 0.04, 0, 0, 1.9);
        pool.addColorStop(0, "#bcdafe30");
        pool.addColorStop(0.3, "#bed6ea19");
        pool.addColorStop(1, "#ffffff00");
        g.fillStyle = pool;
        g.fillRect(-2, -2, 4, 4);
        g.restore();
      }
    }
    for (const side of [-1, 1]) {
      const edge = g.createLinearGradient(0, 6.9 * side, 0, 10.5 * side);
      edge.addColorStop(0, "#0000");
      edge.addColorStop(1, "#01040de0");
      g.fillStyle = edge;
      g.fillRect(-14, 6.9 * side, 28, 3.6 * side);
    }
  });
  function plane(parent, x, y, z, w, h, map, flat = false) {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    mesh.position.set(x, y, z);
    if (flat) mesh.rotation.x = -Math.PI / 2;
    parent.add(mesh);
    return mesh;
  }
  block(scene, 0, -0.34, 0, 28, 0.64, 21, 0x191e25);
  plane(scene, 0, 0, 0, 28, 21, floor, true).renderOrder = -4;
  const back = new T.Group();
  scene.add(back);
  block(back, 0, 1.7, -10.15, 28, 3.4, 0.4, wall);
  block(back, 0, 1.08, -9.91, 28, 0.31, 0.05, yellow);
  block(scene, 0, 0.1, 10.1, 28, 0.3, 0.32, wall);
  for (const x of [-13.8, 13.8])
    for (const z of [-6.8, 6.8]) block(scene, x, 0.38, z, 0.36, 0.8, 7, wall);
  const sign = texture(1024, 132, (g, w, h) => {
    g.fillStyle = "#11151a";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffda20";
    g.font = "bold 84px Arial";
    g.fillText("P", 33, 96);
    g.fillStyle = "white";
    g.font = "bold 58px Arial";
    g.fillText("PARKPILOT    /    LEVEL  B", 151, 87);
  });
  plane(back, 0, 2.34, -9.89, 7.2, 0.93, sign);
  for (const x of [-11.42, -4.8, 4.8, 11.42]) {
    block(scene, x, 1.77, -8.9, 0.55, 3.54, 0.55, 0x788089);
    for (let i = 0; i < 4; i++)
      block(
        scene,
        x,
        0.3 + i * 0.27,
        -8.9,
        0.59,
        0.23,
        0.59,
        i % 2 ? yellow : 0x13181c,
      );
    block(scene, x, 3.25, -8.56, 1.9, 0.074, 0.12, glow);
  }
  for (const x of [-9.6, -6.4, -3.2, 0, 3.2, 6.4, 9.6]) {
    for (const side of [-1, 1]) {
      block(scene, x, 0.08, side * 8.67, 1.72, 0.16, 0.23, 0x0e1015);
      for (let i of [-1, 1])
        block(scene, x + i * 0.5, 0.09, side * 8.67, 0.36, 0.17, 0.24, yellow);
    }
  }
  for (let i = 0; i < 5; i++)
    block(
      scene,
      12.4,
      0.1 + i * 0.19,
      -7 - i * 0.45,
      1.84,
      0.2 + i * 0.38,
      0.46,
      0x939aa4,
    );
  for (const x of [-10, 10])
    block(back, x, 3.28, -9.73, 4.9, 0.065, 0.07, glow);
  const shadow = texture(128, 256, (g, w, h) => {
    const pixels = g.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const distance = Math.pow(
          ((2 * x) / w - 1) ** 4 + ((2 * y) / h - 1) ** 4,
          0.25,
        );
        pixels.data[4 * (y * w + x) + 3] =
          219 * (1 - T.MathUtils.smoothstep(distance, 0.44, 0.96));
      }
    g.putImageData(pixels, 0, 0);
  });
  const beam = texture(128, 256, (g, w, h) => {
    const l = g.createLinearGradient(0, 0, 0, h);
    l.addColorStop(0, "#e4f4ff90");
    l.addColorStop(1, "#ffffff00");
    g.fillStyle = l;
    g.beginPath();
    g.moveTo(48, 0);
    g.lineTo(80, 0);
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.fill();
  });
  const cars = [];
  function car(type, col, x, z) {
    const obj = vehicle(type, col);
    if (type !== "coupe") {
      const plate = texture(256, 64, (g, w, h) => {
        g.fillStyle = "#ffca29";
        g.fillRect(0, 0, w, h);
        g.fillStyle = "#11171e";
        g.font = "bold 49px Arial";
        g.textAlign = "center";
        g.fillText("PP  20" + (11 + cars.length), 128, 49);
      });
      const number = plane(
        obj,
        0,
        type === "suv" ? 0.82 : 0.57,
        type === "suv" ? -2.356 : -2.386,
        0.58,
        0.14,
        plate,
      );
      number.rotation.y = Math.PI;
    }
    obj.position.set(x, 0.025, z);
    const shade = plane(obj, 0, 0.011, 0, 3.12, 5.8, shadow, true);
    shade.renderOrder = -2;
    scene.add(obj);
    cars.push(obj);
    return obj;
  }
  for (const [i, x, z] of [
    [0, -9.6, -6.5],
    [1, 9.6, -6.5],
    [2, 6.4, 6.5],
    [3, -6.4, 6.5],
  ]) {
    const parked = car(
      ["suv", "coupe", "sedan", "coupe"][i],
      [0x445367, 0xbec6ca, 0x26394e, 0x00573f][i],
      x,
      z,
    );
    parked.rotation.y = z < 0 ? 0 : Math.PI;
  }
  const fleet = [
    ["coupe", 0xffb700, 3.2, -1, "B05"],
    ["suv", 0xeeeae1, 0, 1, "A04"],
    ["sedan", 0x205486, -3.2, -1, "B03"],
  ].map(([type, col, x, side, name], i) => {
    const object = car(type, col, -17, 0);
    const beams = [-0.58, 0.58].map((k) =>
      plane(object, k, 0.018, 3.65, 1.25, 2.9, beam, true),
    );
    const marker = new T.LineLoop(
      new T.BufferGeometry().setFromPoints(
        [
          [-1.49, -2.73],
          [1.49, -2.73],
          [1.49, 2.73],
          [-1.49, 2.73],
        ].map(([a, b]) => new T.Vector3(x + a, 0.03, side * 6.34 + b)),
      ),
      new T.LineBasicMaterial({ color: gold }),
    );
    scene.add(marker);
    return { object, beams, x, side, name, marker, start: i * 2.65 };
  });
  const sun = new T.DirectionalLight(0xfff9e8, 2.2);
  sun.position.set(4, 12, 4);
  scene.add(sun);
  const fill = new T.HemisphereLight(0xe9f4ff, 0x828da4, 1.8);
  scene.add(fill);
  const rim = new T.DirectionalLight(0xaccaff, 1.6);
  rim.position.set(-4, 2, -4);
  scene.add(rim);
  // Roll forward, turn through a quarter circle, and brake inside the bay.
  const radius = 4.15,
    duration = 6.6,
    total = fleet.at(-1).start + duration;
  let t = reduced ? total : 0,
    playing = !reduced,
    visible = false,
    frame = 0,
    last = 0,
    view = "orbit",
    active = 0;
  const action = host.querySelector("[data-camera=play]"),
    status = host.querySelector(".tour-status");
  const render = () => {
    back.visible = camera.position.z > -9.83;
    shell.visible =
      camera.position.y < 3.32 &&
      Math.abs(camera.position.z) < 10.1 &&
      Math.abs(camera.position.x) < 14.2;
    renderer.render(scene, camera);
  };
  let inspection = -1;
  let transition;
  const origin = new T.Vector3(),
    aim = new T.Vector3(),
    destination = new T.Vector3(),
    target = new T.Vector3();
  const blend = { amount: 1 };
  function smooth() {
    if (reduced) return;
    transition?.kill();
    origin.copy(camera.position);
    aim.copy(controls.target);
    blend.amount = 0;
    transition = gsap.to(blend, {
      amount: 1,
      duration: 0.85,
      ease: "power2.inOut",
      onUpdate: () => {
        if (!playing || !visible) updateCamera();
      },
    });
  }
  function updateCamera() {
    if (view === "manual") return;
    if (view === "aisle") {
      target.set(2, 1.15, -3.3);
      destination.set(-9.3, 1.57, 1.88);
    } else if (view === "inspect") {
      const car = cars[inspection];
      target.copy(car.position);
      target.y = 0.8;
      const side =
        inspection === 5 || inspection === 2 || inspection === 3 ? -1 : 1;
      destination.set(
        car.position.x + ([0, 3, 6].includes(inspection) ? 2.7 : -2.7),
        1.64,
        car.position.z + side * 5.95,
      );
      if (camera.aspect < 1.5)
        destination.sub(target).multiplyScalar(1.18).add(target);
    } else if (view === "follow") {
      const car = fleet[active].object;
      target.copy(car.position);
      target.y = 0.7;
      destination
        .set(-2.25, 2.18, -6.25)
        .applyQuaternion(car.quaternion)
        .add(car.position);
    } else {
      target.set(0, 0, 0);
      destination
        .set(...(view === "top" ? [0, 29, 0.4] : [6, 14, 19]))
        .multiplyScalar(Math.max(1, 1.72 / camera.aspect));
    }
    controls.target.lerpVectors(aim, target, blend.amount);
    camera.position.lerpVectors(origin, destination, blend.amount);
    if (
      blend.amount < 1 &&
      origin.y < 4 &&
      destination.y < 4 &&
      origin.distanceTo(destination) > 7
    )
      camera.position.y += Math.sin(Math.PI * blend.amount) * 1.12;
    controls.update();
    render();
  }
  function position() {
    const previous = active;
    active = 0;
    fleet.forEach(({ object, x, side, beams, marker, start }, i) => {
      const u = T.MathUtils.clamp((t - start) / duration, 0, 1),
        straight = x + 16 - radius;
      const travel =
        (straight + (radius * Math.PI) / 2 + 6.34 - radius) *
        (u < 0.7 ? u / 0.85 : 1 - (1 - u) ** 2 / 0.51);
      const a = T.MathUtils.clamp((travel - straight) / radius, 0, Math.PI / 2);
      object.visible = u > 0;
      object.position.x =
        Math.min(x - radius, -16 + travel) + radius * Math.sin(a);
      object.position.z =
        side *
        (radius * (1 - Math.cos(a)) +
          Math.max(0, travel - straight - (radius * Math.PI) / 2));
      object.rotation.y = Math.PI / 2 - side * a;
      const m = object.userData.motion;
      m.wheels.forEach((w) => (w.rotation.x = travel / m.radius));
      m.rearLight.color.setHex(u > 0.75 ? 0xff2908 : 0x961006);
      beams.forEach((b) => {
        b.visible = u < 0.89;
      });
      marker.visible = u > 0 && u < 1;
      if (u > 0.02 && t > fleet[active].start + duration - 0.05) active = i;
    });
    const focus = fleet[active];
    const label =
      t >= total
        ? "All three cars parked"
        : focus.name + " · " + ["Sport coupe", "SUV", "Sedan"][active];
    if (status.textContent !== label) status.textContent = label;
    if (view === "inspect" && !cars[inspection].visible) {
      view = "orbit";
      smooth();
    }
    if (previous !== active && view === "follow") smooth();
    if (view === "manual") render();
    else updateCamera();
    host.style.setProperty("--played", (t / total) * 100 + "%");
  }
  function setView(mode) {
    view = mode;
    host
      .querySelectorAll("[data-camera]:not([data-camera=play])")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.camera === mode)),
      );
    position();
  }
  const drag = () => {
    transition?.kill();
    blend.amount = 1;
    view = "manual";
    host
      .querySelectorAll("[aria-pressed]")
      .forEach((b) => b.setAttribute("aria-pressed", "false"));
  };
  controls.addEventListener("start", drag);
  controls.addEventListener("change", () => {
    if (view === "manual") {
      controls.target.y = T.MathUtils.clamp(controls.target.y, 0, 1.9);
      camera.position.y = Math.max(0.25, camera.position.y);
      render();
    }
  });
  function tick(now) {
    if (last) t = Math.min(total, t + Math.min(0.12, (now - last) / 1000));
    last = now;
    position();
    if (t >= total) {
      playing = false;
      action.textContent = "Replay";
      return;
    }
    frame = requestAnimationFrame(tick);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    last = 0;
    action.textContent = t >= total ? "Replay" : playing ? "Pause" : "Play";
    if (visible && playing && !document.hidden)
      frame = requestAnimationFrame(tick);
  }
  function inspect(index) {
    inspection = index;
    smooth();
    setView("inspect");
  }
  let start;
  canvas.onpointerdown = (e) => {
    start = [e.clientX, e.clientY];
  };
  canvas.onclick = (e) => {
    if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5)
      return;
    const rect = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      {
        x: (2 * (e.clientX - rect.left)) / rect.width - 1,
        y: 1 - (2 * (e.clientY - rect.top)) / rect.height,
      },
      camera,
    );
    const hit = ray.intersectObjects(cars.filter((c) => c.visible))[0];
    if (hit) {
      let obj = hit.object;
      while (obj.parent !== scene) obj = obj.parent;
      inspect(cars.indexOf(obj));
    }
  };
  const collapse = () => {
    host.classList.remove("expanded");
    host
      .querySelector("[data-lens=expand]")
      .setAttribute("aria-label", "Expand garage");
  };
  function escape(e) {
    if (e.key === "Escape" && host.classList.contains("expanded")) {
      e.preventDefault();
      collapse();
    }
  }
  document.addEventListener("keydown", escape);
  const click = (e) => {
    const tool = e.target.closest("[data-lens]")?.dataset.lens;
    if (tool === "expand") {
      if (host.classList.contains("expanded")) collapse();
      else {
        host.classList.add("expanded");
        e.target.setAttribute("aria-label", "Restore garage");
      }
      return;
    }
    if (tool === "next") {
      let i = inspection;
      do {
        i = (i + 1) % cars.length;
      } while (!cars[i].visible);
      inspect(i);
      return;
    }
    if (tool === "in" || tool === "out") {
      drag();
      camera.position
        .sub(controls.target)
        .multiplyScalar(tool === "in" ? 0.78 : 1.28)
        .add(controls.target);
      controls.update();
      return;
    }
    const name = e.target.closest("[data-camera]")?.dataset.camera;
    if (!name) return;
    if (name === "play") {
      if (t >= total) t = 0;
      playing = !playing;
      schedule();
    } else {
      smooth();
      setView(name);
    }
  };
  host.addEventListener("click", click);
  const observer = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    },
    { threshold: 0.08 },
  );
  observer.observe(stage);
  function resize() {
    if (!stage.clientWidth) return;
    camera.aspect = stage.clientWidth / stage.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    if (view === "manual") render();
    else setView(view);
  }
  const sizes = new ResizeObserver(resize);
  sizes.observe(stage);
  function light() {
    const bright = document.documentElement.dataset.theme === "light";
    scene.background = new T.Color(bright ? 0xdfe4e9 : 0x101319);
    fill.intensity = bright ? 1.96 : 1.56;
    render();
  }
  window.addEventListener("park-theme", light);
  document.addEventListener("visibilitychange", schedule);
  resize();
  light();
  schedule();
  return () => {
    transition?.kill();
    observer.disconnect();
    sizes.disconnect();
    cancelAnimationFrame(frame);
    document.removeEventListener("keydown", escape);
    controls.dispose();
    scene.environment.dispose();
    Object.values(studio).forEach((m) => m.dispose());
    window.removeEventListener("park-theme", light);
    document.removeEventListener("visibilitychange", schedule);
    host.removeEventListener("click", click);
    const resources = new Set();
    scene.traverse((o) => {
      if (o.geometry) resources.add(o.geometry);
      if (o.material)
        for (const m of [o.material].flat()) {
          resources.add(m);
          if (m.map) resources.add(m.map);
        }
    });
    resources.forEach((item) => item.dispose());
    renderer.dispose();
    canvas.remove();
  };
}
