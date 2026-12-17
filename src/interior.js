import * as T from "three";
export function interior(scene, block, glow, yellow, wall) {
  const shell = new T.Group();
  scene.add(shell);
  const concrete = 0x434850,
    steel = 0x202832;
  block(shell, 0, 4.44, 0, 30, 0.25, 23, concrete);
  block(shell, 0, 2.13, 10.28, 28, 4.28, 0.24, wall);
  block(shell, 0, 3.82, -10.15, 28, 0.86, 0.4, concrete);
  block(shell, 0, 1.1, 10.12, 28, 0.32, 0.09, yellow);
  for (const side of [-1, 1]) {
    block(shell, side * 23, 1.9, 0, 0.2, 3.8, 6.4, steel);
    for (let j = 0; j < 26; j++)
      block(
        shell,
        side * 22.85,
        0.08 + j * 0.14,
        0,
        0.12,
        0.115,
        6.2,
        j === 9 ? yellow : concrete,
      );
    for (const z of [-2.88, 2.88])
      block(shell, side * 22.7, 1.42, z, 0.23, 2.88, 0.19, yellow);
    for (const z of [-6.9, 6.9]) {
      block(shell, side * 14, 2.1, z, 0.28, 4.3, 7.6, wall);
      block(shell, side * 13.83, 1.07, z, 0.06, 0.32, 7.6, yellow);
    }
    block(shell, side * 19, -0.13, 0, 10, 0.24, 6.4, 0x292d35);
    for (const z of [-3.13, 3.13])
      block(shell, side * 19, 1.9, z, 10, 3.8, 0.2, steel);
    block(shell, side * 19, 3.78, 0, 10, 0.2, 6.4, concrete);
    for (let i = 0; i < 4; i++)
      block(shell, side * (14 + i * 2.4), 3.52, 0, 0.12, 0.06, 5, glow);
    for (const x of [-12, -8, -4, 0, 4, 8, 12]) {
      block(shell, x, 3.9, side * 5.25, 0.43, 0.68, 10.5, steel);
      block(shell, x + 1.8, 3.77, side * 5.5, 0.22, 0.12, 6, steel);
      block(shell, x + 1.8, 3.68, side * 5.5, 0.15, 0.04, 5.9, glow);
      block(shell, x, 2.3, side * 9.94, 0.046, 4, 0.04, steel);
    }
  }
  for (let i = 0; i < 3; i++)
    block(
      shell,
      0,
      3.55,
      -1.9 + i * 0.26,
      28,
      0.13,
      0.15,
      i === 0 ? 0x942517 : 0x676973,
    );
  for (const x of [-10, -5, 0, 5, 10])
    block(shell, x, 3.39, 0, 3.5, 0.045, 0.17, glow);
  for (const x of [-11.42, -4.8, 4.8, 11.42]) {
    block(shell, x, 2, 9.2, 0.55, 4, 0.55, concrete);
    for (let j = 0; j < 4; j++)
      block(
        shell,
        x,
        0.3 + j * 0.27,
        9.2,
        0.58,
        0.22,
        0.58,
        j % 2 ? yellow : steel,
      );
    block(shell, x, 3.75, -8.9, 0.55, 0.56, 0.55, concrete);
  }
  // Drainage channels, steel covers, and conduits along the service wall.
  for (const z of [-3, 3]) {
    block(scene, 0, 0.012, z, 27, 0.02, 0.135, steel);
    for (let i = 0; i < 3; i++)
      block(scene, 0, 0.027, z - 0.05 + i * 0.05, 27, 0.009, 0.008, 0x858a90);
  }
  for (let i = 0; i < 3; i++)
    block(
      scene,
      0,
      3.04 + i * 0.1,
      -9.83,
      27,
      0.058,
      0.072,
      i ? steel : 0xb63925,
    );
  return shell;
}
