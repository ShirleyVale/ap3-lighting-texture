/* AP3 · 基础几何体生成：平面、立方体、球体、圆柱（位置 / 法线 / UV / 索引） */
(function (global) {
  'use strict';

  function plane(size) {
    const s = size / 2;
    const positions = [
      -s, 0, -s,  s, 0, -s,  s, 0, s,  -s, 0, s
    ];
    const normals = [
      0, 1, 0,  0, 1, 0,  0, 1, 0,  0, 1, 0
    ];
    const uvs = [
      0, 0,  size, 0,  size, size,  0, size
    ];
    const indices = [0, 1, 2, 0, 2, 3];
    return { positions, normals, uvs, indices };
  }

  function cube(bevel = 0) {
    // 单位立方体，中心在原点；每个面独立法线与 0..1 UV
    const h = 0.5;
    const faces = [
      // +z
      { n: [0, 0, 1],  v: [[-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h]] },
      // -z
      { n: [0, 0, -1], v: [[h, -h, -h], [-h, -h, -h], [-h, h, -h], [h, h, -h]] },
      // +x
      { n: [1, 0, 0],  v: [[h, -h, h], [h, -h, -h], [h, h, -h], [h, h, h]] },
      // -x
      { n: [-1, 0, 0], v: [[-h, -h, -h], [-h, -h, h], [-h, h, h], [-h, h, -h]] },
      // +y
      { n: [0, 1, 0],  v: [[-h, h, h], [h, h, h], [h, h, -h], [-h, h, -h]] },
      // -y
      { n: [0, -1, 0], v: [[-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h]] }
    ];
    const positions = [], normals = [], uvs = [], indices = [];
    if (bevel > 0) {
      const inset = h - bevel;
      const steps = [0, bevel * 0.28, bevel, 1 - bevel, 1 - bevel * 0.28, 1];
      for (const { v } of faces) {
        const start = positions.length / 3;
        for (const t of steps) {
          for (const s of steps) {
            const p = v[0].map((o, i) => o + (v[1][i] - o) * s + (v[3][i] - o) * t);
            const core = p.map(n => Math.max(-inset, Math.min(inset, n)));
            const delta = p.map((n, i) => n - core[i]);
            const len = Math.hypot(...delta);
            const n = delta.map(value => value / len);
            positions.push(...core.map((value, i) => value + n[i] * bevel));
            normals.push(...n);
            uvs.push(s, t);
          }
        }
        const stride = steps.length;
        for (let y = 0; y < stride - 1; y++) {
          for (let x = 0; x < stride - 1; x++) {
            const i = start + y * stride + x;
            indices.push(i, i + 1, i + stride + 1, i, i + stride + 1, i + stride);
          }
        }
      }
      return { positions, normals, uvs, indices };
    }
    let base = 0;
    const faceUV = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const f of faces) {
      for (let i = 0; i < 4; i++) {
        positions.push(...f.v[i]);
        normals.push(...f.n);
        uvs.push(...faceUV[i]);
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      base += 4;
    }
    return { positions, normals, uvs, indices };
  }

  function sphere(radius, latBands, lonBands) {
    const positions = [], normals = [], uvs = [], indices = [];
    for (let lat = 0; lat <= latBands; lat++) {
      const theta = lat * Math.PI / latBands;
      const sinT = Math.sin(theta), cosT = Math.cos(theta);
      for (let lon = 0; lon <= lonBands; lon++) {
        const phi = lon * 2 * Math.PI / lonBands;
        const sinP = Math.sin(phi), cosP = Math.cos(phi);
        const nx = cosP * sinT, ny = cosT, nz = sinP * sinT;
        positions.push(radius * nx, radius * ny, radius * nz);
        normals.push(nx, ny, nz);
        uvs.push(lon / lonBands, 1 - lat / latBands);
      }
    }
    for (let lat = 0; lat < latBands; lat++) {
      for (let lon = 0; lon < lonBands; lon++) {
        const a = lat * (lonBands + 1) + lon;
        const b = a + lonBands + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return { positions, normals, uvs, indices };
  }

  function cylinder(radius, height, segments) {
    const positions = [], normals = [], uvs = [], indices = [];
    const half = height / 2;

    // 侧面
    for (let i = 0; i <= segments; i++) {
      const a = i * 2 * Math.PI / segments;
      const x = Math.cos(a), z = Math.sin(a);
      positions.push(radius * x, -half, radius * z);
      normals.push(x, 0, z);
      uvs.push(i / segments, 0);
      positions.push(radius * x, half, radius * z);
      normals.push(x, 0, z);
      uvs.push(i / segments, 1);
    }
    for (let i = 0; i < segments; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, c, b, c, d, b);
    }

    // 顶盖
    const topCenter = positions.length / 3;
    positions.push(0, half, 0); normals.push(0, 1, 0); uvs.push(0.5, 0.5);
    const topStart = positions.length / 3;
    for (let i = 0; i <= segments; i++) {
      const a = i * 2 * Math.PI / segments;
      const x = Math.cos(a), z = Math.sin(a);
      positions.push(radius * x, half, radius * z);
      normals.push(0, 1, 0);
      uvs.push(0.5 + 0.5 * x, 0.5 + 0.5 * z);
    }
    for (let i = 0; i < segments; i++) indices.push(topCenter, topStart + i + 1, topStart + i);

    // 底盖
    const botCenter = positions.length / 3;
    positions.push(0, -half, 0); normals.push(0, -1, 0); uvs.push(0.5, 0.5);
    const botStart = positions.length / 3;
    for (let i = 0; i <= segments; i++) {
      const a = i * 2 * Math.PI / segments;
      const x = Math.cos(a), z = Math.sin(a);
      positions.push(radius * x, -half, radius * z);
      normals.push(0, -1, 0);
      uvs.push(0.5 + 0.5 * x, 0.5 + 0.5 * z);
    }
    for (let i = 0; i < segments; i++) indices.push(botCenter, botStart + i, botStart + i + 1);

    return { positions, normals, uvs, indices };
  }

  global.AP3_GEOMETRY = { plane, cube, sphere, cylinder };
})(window);
