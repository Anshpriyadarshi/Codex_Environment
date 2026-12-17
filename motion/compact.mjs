// Bake transforms and retain only visible exterior surfaces for the real-time coupe.
import { readFileSync, writeFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptSimplifier as opt } from "three/examples/jsm/libs/meshopt_simplifier.module.js";
import { Vector3 } from "three";
const bytes = readFileSync("/tmp/car.glb"),
  end = 20 + bytes.readUInt32LE(12);
const doc = JSON.parse(bytes.subarray(20, end));
doc.materials = doc.materials.map((_, i) => ({ name: "m" + i }));
delete doc.extensions;
doc.buffers[0].uri =
  "data:application/octet-stream;base64," +
  bytes.subarray(end + 8).toString("base64");
globalThis.ProgressEvent = class {};
globalThis.self = globalThis;
await opt.ready;
const { scene, parser } = await new GLTFLoader().parseAsync(
  JSON.stringify(doc),
  "",
);
scene.updateMatrixWorld();
const batches = new Map();
scene.traverse((o) => {
  if (!o.isMesh || /Interior|License|Emblem|Engine/.test(o.name)) return;
  const id = parser.associations.get(o.material)?.materials;
  const mat =
    /Window|Windshield$|RoofPanel/.test(o.name) || id === 1
      ? 1
      : id === 11 || /Hood$|Pillars|Color1/.test(o.name)
        ? 0
        : ({ 14: 3, 13: 4, 20: 5, 16: 6, 18: 7 }[id] ?? 2);
  let root = o;
  while (root.parent && !/^Wheel(Front|Rear)[LR]$/.test(root.name))
    root = root.parent;
  const center = root.getWorldPosition(new Vector3());
  const key = root.name + "-" + mat;
  if (!batches.has(key))
    batches.set(key, { center, mat, vertices: [], indices: [] });
  const b = batches.get(key);
  const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
  const { position: p, normal: n } = g.attributes;
  const [idx] = opt.simplify(
    new Uint32Array(g.index.array),
    p.array,
    3,
    3 * Math.floor(g.index.count * 0.055),
    0.009,
    ["Permissive"],
  );
  const map = new Map();
  for (const i of idx) {
    if (!map.has(i)) {
      map.set(i, b.vertices.length / 6);
      b.vertices.push(
        ...[p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 10000)),
        ...[n.getX(i), n.getY(i), n.getZ(i)].map((v) => Math.round(v * 32767)),
      );
    }
    b.indices.push(map.get(i));
  }
});
const output = [];
for (const { center, mat, vertices, indices } of batches.values()) {
  if (vertices.length / 6 > 65535) throw Error("too many vertices");
  output.push(
    Buffer.from(
      new Uint16Array([
        mat,
        vertices.length / 6,
        indices.length / 3,
        ...center.toArray().map((v) => Math.round(v * 10000)),
      ]).buffer,
    ),
    Buffer.from(new Int16Array(vertices).buffer),
    Buffer.from(new Uint16Array(indices).buffer),
  );
}
writeFileSync("parkpilot/static/app/coupe.bin", Buffer.concat(output));
