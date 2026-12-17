import * as T from "three";

// Linear, high dynamic range studio lighting. The ceiling strips line up with
// the garage lanes. The floor is darker than the ceiling and the side panels.
export function finish(scene, renderer) {
  const w = 1024,
    h = 512,
    buffer = new Float32Array(w * h * 4);
  for (let j = 0; j < h; j++) {
    const latitude = Math.PI * (j / h - 0.5),
      y = Math.sin(latitude),
      radius = Math.cos(latitude);
    for (let i = 0; i < w; i++) {
      const angle = 2 * Math.PI * (i / w - 0.5),
        x = Math.cos(angle) * radius,
        z = Math.sin(angle) * radius;
      const strip = (d, width) => Math.exp(-((d / width) ** 2));
      const ceiling =
        y > 0
          ? 18 * strip(Math.abs(x / y) - 0.6, 0.047) +
            11 * strip(Math.abs(z / y) - 1.36, 0.055)
          : 0;
      const panel =
        6 * strip(y - 0.22, 0.044) * Math.abs(x) ** 3 +
        3.5 * strip(y - 0.47, 0.14) * Math.abs(z) ** 4;
      const l = 0.016 + 0.14 * Math.max(0, y) + ceiling + panel;
      buffer.set([l * 0.94, l * 0.98, l * 1.06, 1], (j * w + i) * 4);
    }
  }
  const hdr = new T.DataTexture(buffer, w, h, T.RGBAFormat, T.FloatType);
  hdr.mapping = T.EquirectangularReflectionMapping;
  hdr.needsUpdate = true;
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(hdr).texture;
  hdr.dispose();
  pmrem.dispose();
  scene.environmentIntensity = 0.62;
  const paint = new T.MeshPhysicalMaterial({
    color: 0x006141,
    metalness: 0.42,
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.07,
    iridescence: 0.05,
    iridescenceIOR: 1.32,
    iridescenceThicknessMinimum: 280,
    iridescenceThicknessMaximum: 365,
    envMapIntensity: 0.38,
  });
  const glass = new T.MeshPhysicalMaterial({
    color: 0x08101b,
    metalness: 0.12,
    roughness: 0.09,
    ior: 1.5,
    clearcoat: 1,
    clearcoatRoughness: 0.045,
    transparent: true,
    opacity: 0.89,
    envMapIntensity: 0.19,
  });
  const rubber = new T.MeshStandardMaterial({
    color: 0x17191e,
    roughness: 0.83,
  });
  const alloy = new T.MeshStandardMaterial({
    color: 0xc5cbd0,
    metalness: 0.94,
    roughness: 0.25,
  });
  const lamp = (color, power) =>
    new T.MeshPhysicalMaterial({
      color,
      emissive: color,
      emissiveIntensity: power,
      clearcoat: 1,
      roughness: 0.1,
      ior: 1.54,
    });
  const headlights = lamp(0x78ceff, 1.55),
    tail = lamp(0xc11b08, 0.55);
  for (const material of [paint, glass, alloy])
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        "outgoingLight = vec3(1.) - exp(-outgoingLight * 1.36);\n#include <opaque_fragment>",
      );
    };
  return { paint, glass, rubber, alloy, headlights, tail };
}
