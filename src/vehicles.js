import * as T from "three";

// All distances are metres. Each longitudinal station describes the
// half-width and the bottom, belt and roof heights of a cross section.
const profiles = {
  coupe: [
    [-2.25, 0.79, 0.23, 0.71, 0.82],
    [-2, 0.94, 0.17, 0.74, 0.91],
    [-1.47, 0.98, 0.15, 0.85, 0.99],
    [-1.04, 0.91, 0.15, 0.87, 1.19],
    [-0.4, 0.9, 0.15, 0.88, 1.34],
    [0.23, 0.89, 0.15, 0.86, 1.32],
    [1.06, 0.93, 0.15, 0.8, 0.88],
    [1.55, 0.98, 0.15, 0.76, 0.82],
    [2.12, 0.88, 0.19, 0.56, 0.66],
    [2.25, 0.72, 0.22, 0.48, 0.53],
  ],
  suv: [
    [-2.32, 0.86, 0.3, 1.01, 1.39],
    [-2.15, 0.96, 0.24, 1.07, 1.66],
    [-1.66, 0.99, 0.22, 1.07, 1.76],
    [0.34, 0.98, 0.24, 1.05, 1.76],
    [0.63, 0.97, 0.24, 1.04, 1.7],
    [1.22, 0.99, 0.24, 1.02, 1.18],
    [2.06, 0.95, 0.26, 0.98, 1.08],
    [2.32, 0.84, 0.3, 0.88, 0.96],
  ],
  sedan: [
    [-2.35, 0.75, 0.24, 0.76, 0.87],
    [-2.12, 0.89, 0.17, 0.85, 0.97],
    [-1.56, 0.94, 0.16, 0.89, 1.01],
    [-0.87, 0.91, 0.16, 0.91, 1.43],
    [-0.49, 0.9, 0.16, 0.91, 1.49],
    [0.4, 0.91, 0.16, 0.9, 1.47],
    [1.16, 0.94, 0.16, 0.87, 0.97],
    [1.92, 0.93, 0.16, 0.78, 0.88],
    [2.24, 0.81, 0.2, 0.67, 0.74],
  ],
};
const trim = 0x11151d;
export function modelParts() {
  const mats = new Map(),
    cube = new T.BoxGeometry(),
    tyre = new T.CylinderGeometry(1, 1, 1, 24);
  function material(color, shine = 30) {
    const key = color + "-" + shine;
    if (!mats.has(key))
      mats.set(
        key,
        shine > 50
          ? new T.MeshStandardMaterial({
              color,
              roughness: shine === 95 ? 0.12 : 0.24,
              metalness: shine === 95 ? 0.49 : 0.37,
            })
          : new T.MeshPhongMaterial({
              color,
              shininess: shine,
              specular: shine > 50 ? 0x999999 : 0x232323,
            }),
      );
    return mats.get(key);
  }
  function part(parent, shape, mat, x, y, z, w, h, d) {
    const mesh = new T.Mesh(shape, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  function block(parent, x, y, z, w, h, d, color) {
    return part(
      parent,
      cube,
      typeof color === "number" ? material(color) : color,
      x,
      y,
      z,
      w,
      h,
      d,
    );
  }
  function vehicle(type, color) {
    const body = new T.Group(),
      wheels = [];
    const stations = profiles[type],
      suv = type === "suv",
      coupe = type === "coupe";
    const paint = material(color, 85),
      glass = material(0x112032, 95),
      black = material(trim),
      alloy = material(0xb1b7bf, 65);
    if (coupe && coupeData) return detailedCoupe(paint, glass, black, alloy);
    const pos = [],
      index = [],
      geo = new T.BufferGeometry();
    const steps = 5;
    const curves = stations[0].map(
      (_, axis) =>
        new T.CatmullRomCurve3(
          stations.map((row, i) => new T.Vector3(i, row[axis], 0)),
        ),
    );
    const sections = Array.from(
      { length: steps * (stations.length - 1) + 1 },
      (_, i) =>
        curves.map((c) => c.getPoint(i / (steps * (stations.length - 1))).y),
    );
    for (const [z, w, low, belt, top] of sections) {
      const ring = [
        [0, low],
        [0.88, low],
        [0.995, low + 0.13],
        [1, belt - 0.1],
        [0.95, belt],
        [0.86, belt + 0.04],
        [0.76, top - 0.06],
        [0.65, top - 0.013],
        [0, top],
      ];
      for (const [x, y] of [
        ...ring,
        ...ring
          .slice(1, -1)
          .reverse()
          .map(([x, y]) => [-x, y]),
      ]) {
        const arch = Math.min(Math.abs(z - 1.44), Math.abs(z + 1.47));
        const clearance = suv ? 0.46 : 0.397;
        const cut =
          arch < clearance && Math.abs(x) > 0.86
            ? clearance - 0.04 + Math.sqrt(clearance ** 2 - arch ** 2)
            : low;
        pos.push(x * w, Math.max(cut, y), z);
      }
    }
    const start = (suv ? 0 : 2) * steps,
      end = (suv ? 5 : 6) * steps;
    for (let i = 0; i < sections.length - 1; i++) {
      for (let j = 0; j < 16; j++) {
        const a = i * 16 + j,
          b = i * 16 + ((j + 1) % 16);
        const pane = i >= start && i < end && j >= 5 && j <= 10;
        const roof = j > 5 && j < 10 && i >= start + steps && i < end - steps;
        const mat = j === 0 || j === 15 ? 2 : pane && (!roof || coupe) ? 1 : 0;
        geo.addGroup(index.length, 6, mat);
        index.push(a, b, a + 16, b, b + 16, a + 16);
      }
    }
    for (let j = 1; j < 15; j++) {
      const k = (sections.length - 1) * 16;
      geo.addGroup(index.length, 3, 0);
      index.push(0, j + 1, j);
      geo.addGroup(index.length, 3, 0);
      index.push(k, k + j, k + j + 1);
    }
    // Group faces by finish so each car needs just three body draws.
    const sorted = [[], [], []];
    for (const g of geo.groups)
      sorted[g.materialIndex].push(...index.slice(g.start, g.start + g.count));
    geo.clearGroups();
    let offset = 0;
    sorted.forEach((group, i) => {
      geo.addGroup(offset, group.length, i);
      offset += group.length;
    });
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setIndex(sorted.flat());
    geo.computeVertexNormals();
    body.add(new T.Mesh(geo, [paint, glass, black]));
    const front = stations.at(-1),
      rear = stations[0],
      radius = suv ? 0.42 : 0.357;
    block(body, 0, front[3] - 0.21, front[0], 1.19, 0.17, 0.045, trim);
    block(body, 0, rear[3] - 0.19, rear[0], 0.58, 0.14, 0.06, 0xffcc19);
    const lamps = new T.MeshBasicMaterial({ color: 0xf1fbff }),
      rearLight = new T.MeshBasicMaterial({ color: 0xee260c });
    for (let i = 0; i < 5; i++)
      block(
        body,
        0,
        front[3] - 0.275 + i * 0.035,
        front[0] + 0.025,
        1.13,
        0.009,
        0.015,
        alloy,
      );
    block(body, 0, 0.32, front[0], 1.36, 0.095, 0.05, black);
    block(body, 0, 0.34, rear[0], 1.36, 0.12, 0.055, black);
    for (const side of [-1, 1]) {
      const width = suv ? 0.984 : 0.926;
      block(
        body,
        side * 0.735,
        front[3] - 0.062,
        front[0] + 0.039,
        0.03,
        0.102,
        0.018,
        lamps,
      );
      block(
        body,
        side * 0.58,
        rear[3] - 0.102,
        rear[0] - 0.042,
        0.38,
        0.016,
        0.012,
        rearLight,
      );
      block(
        body,
        side * 0.759,
        rear[3] - 0.075,
        rear[0] - 0.041,
        0.027,
        0.075,
        0.019,
        rearLight,
      );
      block(
        body,
        side * 0.967,
        suv ? 1.06 : 0.878,
        -0.349,
        0.03,
        0.027,
        1.86,
        alloy,
      );
      block(
        body,
        side * 0.97,
        suv ? 1.096 : 0.935,
        0.68,
        0.24,
        0.08,
        0.14,
        black,
      );
      block(body, side * width, 0.26, 0, 0.048, 0.115, 2.04, black);
      for (const z of [-0.95, -0.06])
        block(
          body,
          side * width,
          suv ? 0.932 : 0.79,
          z,
          0.034,
          0.042,
          0.196,
          alloy,
        );
      for (const z of [-0.33, 0.72])
        block(
          body,
          side * width,
          suv ? 0.63 : 0.55,
          z,
          0.014,
          suv ? 0.65 : 0.48,
          0.012,
          black,
        );
      block(
        body,
        side * 0.575,
        rear[3] - 0.055,
        rear[0] - 0.009,
        0.48,
        0.146,
        0.048,
        black,
      );
      block(
        body,
        side * 0.55,
        front[3] - 0.025,
        front[0] + 0.01,
        0.48,
        0.15,
        0.061,
        black,
      );
      block(
        body,
        side * 0.53,
        0.34,
        rear[0] - 0.03,
        0.225,
        0.066,
        0.065,
        alloy,
      );
      block(body, side * 0.53, 0.34, rear[0] - 0.04, 0.18, 0.045, 0.06, black);
      block(
        body,
        side * 0.55,
        front[3] - 0.005,
        front[0] + 0.015,
        0.4,
        0.041,
        0.06,
        lamps,
      );
      block(
        body,
        side * 0.58,
        rear[3] - 0.055,
        rear[0] - 0.015,
        0.38,
        0.046,
        0.06,
        rearLight,
      );
      block(body, side * 0.99, suv ? 1.12 : 0.96, 0.68, 0.24, 0.1, 0.18, paint);
      if (suv) block(body, side * 0.64, 1.8, -0.55, 0.058, 0.076, 2.27, black);
      if (!coupe)
        block(
          body,
          side * 0.76,
          suv ? 1.37 : 1.17,
          -0.23,
          0.065,
          suv ? 0.64 : 0.53,
          0.11,
          black,
        );
      for (const z of [-1.47, 1.44]) {
        const wheel = new T.Group();
        wheel.position.set(side * (suv ? 0.92 : 0.89), radius, z);
        body.add(wheel);
        part(wheel, tyre, black, 0, 0, 0, radius, 0.29, radius).rotation.z =
          Math.PI / 2;
        part(
          wheel,
          tyre,
          alloy,
          side * 0.15,
          0,
          0,
          radius * 0.74,
          0.02,
          radius * 0.74,
        ).rotation.z = Math.PI / 2;
        part(
          wheel,
          tyre,
          black,
          side * 0.165,
          0,
          0,
          radius * 0.62,
          0.02,
          radius * 0.62,
        ).rotation.z = Math.PI / 2;
        for (let i = 0; i < 5; i++)
          block(
            wheel,
            side * 0.18,
            0,
            0,
            0.024,
            radius * 1.26,
            0.035,
            alloy,
          ).rotation.x = (i * Math.PI) / 5;
        part(
          wheel,
          tyre,
          alloy,
          side * 0.19,
          0,
          0,
          0.071,
          0.042,
          0.071,
        ).rotation.z = Math.PI / 2;
        wheels.push(wheel);
      }
    }
    body.userData.motion = { wheels, radius, rearLight };
    return body;
  }
  return { block, vehicle };
}

// Shared quantized geometry. Keep wheel pivots separate so the tyres roll.
let coupeData;
export async function loadCoupe() {
  if (coupeData) return;
  try {
    const response = await fetch("/parkpilot/static/app/coupe.bin");
    if (!response.ok) return;
    const buffer = await response.arrayBuffer(),
      words = new Int16Array(buffer),
      unsigned = new Uint16Array(buffer);
    const parts = [];
    for (let i = 0; i < words.length;) {
      const material = words[i++],
        count = unsigned[i++],
        length = unsigned[i++] * 3;
      const pivot = new T.Vector3(
        words[i++],
        words[i++],
        words[i++],
      ).multiplyScalar(0.0001);
      const positions = new Float32Array(count * 3),
        normals = new Float32Array(count * 3);
      for (let j = 0; j < count * 3; j += 3) {
        for (let k = 0; k < 3; k++)
          positions[j + k] = words[i++] / 10000 - pivot.getComponent(k);
        for (let k = 0; k < 3; k++) normals[j + k] = words[i++] / 32767;
      }
      parts.push({
        material,
        pivot,
        positions,
        normals,
        index: unsigned.subarray(i, i + length),
      });
      i += length;
    }
    coupeData = parts;
  } catch {
    /* Use the procedural body when the model cannot load. */
  }
}
function detailedCoupe(paint, glass, black, alloy) {
  const body = new T.Group(),
    pivots = new Map();
  const rearLight = new T.MeshBasicMaterial({ color: 0xde1009 });
  const finishes = [
    paint,
    glass,
    black,
    new T.MeshBasicMaterial({ color: 0x9cdeff }),
    rearLight,
    alloy,
    new T.MeshPhongMaterial({ color: 0xffad00 }),
    new T.MeshPhongMaterial({ color: 0x101115 }),
  ];
  for (const { material, pivot, positions, normals, index } of coupeData) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(positions, 3));
    geo.setAttribute("normal", new T.BufferAttribute(normals, 3));
    geo.setIndex(new T.BufferAttribute(index, 1));
    const mesh = new T.Mesh(geo, finishes[material]);
    if (pivot.lengthSq()) {
      const key = pivot.toArray().join();
      if (!pivots.has(key)) {
        const group = new T.Group();
        group.position.copy(pivot);
        body.add(group);
        pivots.set(key, group);
      }
      pivots.get(key).add(mesh);
    } else body.add(mesh);
  }
  body.userData.motion = {
    wheels: [...pivots.values()],
    radius: 0.38,
    rearLight,
  };
  return body;
}
