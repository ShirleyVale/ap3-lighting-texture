/* AP3 · 程序化纹理：木纹位图、地面石板、砖墙法线贴图、立方体环境贴图六面（Canvas 生成，无外链素材） */
(function (global) {
  'use strict';

  function bitmap(size, draw) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    const pixels = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        const [r, g, b] = draw(x, y, size);
        pixels.data[i] = r;
        pixels.data[i + 1] = g;
        pixels.data[i + 2] = b;
        pixels.data[i + 3] = 255;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    return canvas;
  }

  const fract = x => x - Math.floor(x);
  const noise = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
  function smoothNoise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const u = fract(x), v = fract(y);
    const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (noise(ix, iy) * (1 - a) + noise(ix + 1, iy) * a) * (1 - b)
      + (noise(ix, iy + 1) * (1 - a) + noise(ix + 1, iy + 1) * a) * b;
  }

  function makeWoodCanvas() {
    return bitmap(512, (x, y, size) => {
      const u = x / size, v = y / size;
      const slat = Math.floor(v * 5), seam = fract(v * 5);
      const knot = Math.hypot((u - 0.35 - slat * 0.05) * 0.64, (seam - 0.49) * 0.21);
      const grain = Math.sin(460 * v + 10 * smoothNoise(u * 3, v * 13) + 6 * Math.sin(18 * knot));
      const boards = [8, -8, 2, -14, 5];
      const bevel = seam < 0.018 ? -63 : seam < 0.040 ? 24 : seam > 0.982 ? -17 : 0;
      const rivet = Math.hypot(Math.min(Math.abs(u - 0.09), Math.abs(u - 0.91)), (seam - 0.5) / 5);
      if (rivet < 0.007) return [68, 54, 42];
      const shade = grain * 10 + boards[slat] + bevel + 12 * (noise(x, y) - 0.5);
      return [170 + shade, 111 + shade * 0.8, 65 + shade * 0.56];
    });
  }

  function makeCheckerCanvas() {
    return bitmap(256, (x, y, size) => {
      const row = Math.floor(y / (size / 2));
      const u = fract(x / size + row * 0.5), v = fract(y / (size / 2));
      const edge = Math.min(u, 1 - u, v * 0.5, (1 - v) * 0.5);
      const mottling = 20 * (smoothNoise(x / 27, y / 27) - 0.5) + 14 * (noise(x, y) - 0.5);
      const grout = edge < 0.009 ? -44 : edge < 0.017 ? 15 : 0;
      const shade = (row ? -3 : 5) + mottling * Math.min(edge / 0.02, 1) + grout;
      return [148 + shade, 143 + shade, 130 + shade];
    });
  }

  function makeBrickNormalCanvas() {
    function height(u, v) {
      const row = Math.floor(v * 4);
      const x = fract(u * 2 + row * 0.5), y = fract(v * 4);
      const edge = Math.min(x, 1 - x, y / 2, (1 - y) / 2);
      const ramp = Math.max(0, Math.min(1, (edge - 0.015) / 0.055));
      return ramp * ramp * (3 - 2 * ramp);
    }
    return bitmap(256, (x, y, size) => {
      const dx = height((x + 1) / size, y / size) - height((x - 1) / size, y / size);
      const dy = height(x / size, (y + 1) / size) - height(x / size, (y - 1) / size);
      const z = Math.hypot(dx * 5, dy * 5, 1);
      return [127.5 - 637.5 * dx / z, 127.5 + 637.5 * dy / z, 127.5 + 127.5 / z];
    });
  }

  function makeEnvFaces() {
    const faces = [
      (u, v) => [1, -v, -u], (u, v) => [-1, -v, u],
      (u, v) => [u, 1, v], (u, v) => [u, -1, -v],
      (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]
    ];
    return faces.map(face => bitmap(256, (x, y, size) => {
      const direction = face(2 * (x + 0.5) / size - 1, 2 * (y + 0.5) / size - 1);
      const n = Math.hypot(...direction);
      const [dx, dy, dz] = direction.map(value => value / n);
      const sun = Math.max(0, -0.546 * dx + 0.645 * dy + 0.535 * dz);
      const horizon = Math.exp(-Math.abs(dy) * 4.5);
      const sky = Math.max(0, dy);
      const cloud = Math.pow(smoothNoise(dx * 8, dz * 7 + dy * 8), 3) * Math.min(sky * 2.7, 1);
      const glow = 48 * Math.pow(sun, 9) + 145 * Math.pow(sun, 175);
      const low = Math.max(0, -dy);
      return [42 + 121 * horizon + glow + 37 * cloud + 22 * low,
        77 + 67 * horizon + glow * 0.64 + 37 * cloud - 19 * low,
        117 + 22 * horizon + glow * 0.28 + 43 * cloud - 61 * low];
    }));
  }

  global.AP3_TEXTURES = {
    makeWoodCanvas,
    makeCheckerCanvas,
    makeBrickNormalCanvas,
    makeEnvFaces
  };
})(window);
