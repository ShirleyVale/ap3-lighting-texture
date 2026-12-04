import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const sourceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const sandbox = { console };
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const file of ['dist/Common/MV.js', 'dist/js/config.js', 'dist/js/geometry.js']) {
  const absoluteFile = path.join(sourceRoot, file);
  vm.runInContext(fs.readFileSync(absoluteFile, 'utf8'), sandbox, { filename: absoluteFile });
}

const { MV, AP3_CONFIG, AP3_GEOMETRY } = sandbox;

// 场景：可拾取物体 ≥ 5，含方向光与点光两类光源
assert.ok(AP3_CONFIG.objects.length >= 5, '场景物体数量不少于 5');
assert.ok(AP3_CONFIG.lights.dir && AP3_CONFIG.lights.point, '包含方向光与点光源');

// 每个物体都具备 Phong 三分量材质参数
for (const obj of AP3_CONFIG.objects) {
  assert.ok(Array.isArray(obj.material.ambient) && obj.material.ambient.length === 3);
  assert.ok(Array.isArray(obj.material.diffuse) && obj.material.diffuse.length === 3);
  assert.ok(Array.isArray(obj.material.specular) && obj.material.specular.length === 3);
  assert.ok(obj.material.shininess >= 1);
}

// 至少一个物体使用普通纹理，一个物体使用环境反射
assert.ok(AP3_CONFIG.objects.some(o => o.material.useTexture === 1), '存在位图纹理物体');
assert.ok(AP3_CONFIG.objects.some(o => o.material.reflectivity > 0.5), '存在高反射环境贴图物体');
// 选做扩展：凹凸贴图物体、透明混合物体
assert.ok(AP3_CONFIG.objects.some(o => o.material.useBump === 1), '存在凹凸贴图物体');
assert.ok(AP3_CONFIG.objects.some(o => o.material.alpha < 0.99), '存在透明混合物体');

// 几何体数据完整：位置 / 法线 / UV / 索引
const cube = AP3_GEOMETRY.cube();
assert.equal(cube.positions.length / 3, 24);
assert.equal(cube.normals.length / 3, 24);
assert.equal(cube.uvs.length / 2, 24);
const sphere = AP3_GEOMETRY.sphere(1, 12, 16);
assert.equal(sphere.positions.length / 3, 13 * 17);
const cylinder = AP3_GEOMETRY.cylinder(1, 1, 16);
assert.ok(cylinder.indices.length > 0);

// 模型矩阵：缩放 → 旋转 → 平移，原点平移结果等于物体位置
const M = MV.mult(MV.translate(1, 2, 3),
  MV.mult(MV.rotateY(30), MV.scalem(0.5, 0.5, 0.5)));
assert.ok(Math.abs(M[12] - 1) < 1e-5 && Math.abs(M[13] - 2) < 1e-5 && Math.abs(M[14] - 3) < 1e-5);

console.log('AP3 scene, lights, material and geometry checks: PASS');
