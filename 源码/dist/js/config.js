/* AP3 · 光照与纹理场景 —— 场景、灯光与材质集中配置 */
(function (global) {
  'use strict';

  global.AP3_CONFIG = {
    camera: {
      fovy: 45,
      near: 0.1,
      far: 60,
      radius: 8.4,
      target: [0, 0.55, 0]
    },

    ambient: {
      intensity: 0.5
    },

    lights: {
      // 方向光（阴影光源）
      dir: {
        direction: [-3.5, 6.0, 2.5], // 指向场景的光线反方向：光从该位置照向原点
        color: [1.0, 1.0, 1.0],
        intensity: 1.15
      },
      // 点光源（暖色调，无阴影）
      point: {
        position: [2.6, 2.4, -1.8],
        color: [1.0, 0.82, 0.55],
        intensity: 0.75
      }
    },

    shadow: {
      enabled: true,
      resolution: 1024,
      bias: 0.0022,
      orthoSize: 5.6,
      near: 0.5,
      far: 18.0
    },

    // 场景物体；ground 单独在 app 中声明，不可拾取
    objects: [
      {
        id: 1,
        name: '木纹木箱（普通纹理）',
        geometry: 'cube',
        position: [-1.7, 0.5, 0.6],
        scale: [1.0, 1.0, 1.0],
        rotation: [0, 24, 0],
        material: {
          ambient: [0.35, 0.28, 0.18],
          diffuse: [0.72, 0.52, 0.30],
          specular: [0.25, 0.22, 0.18],
          shininess: 18,
          useTexture: 1,
          reflectivity: 0.0
        }
      },
      {
        id: 2,
        name: '反射球（立方体环境贴图）',
        geometry: 'sphere',
        position: [1.55, 0.62, 0.5],
        scale: [0.62, 0.62, 0.62],
        rotation: [0, 0, 0],
        material: {
          ambient: [0.12, 0.12, 0.12],
          diffuse: [0.18, 0.18, 0.20],
          specular: [0.9, 0.9, 0.9],
          shininess: 80,
          useTexture: 0,
          reflectivity: 0.92
        }
      },
      {
        id: 3,
        name: '哑光红球',
        geometry: 'sphere',
        position: [-0.1, 0.5, -1.35],
        scale: [0.5, 0.5, 0.5],
        rotation: [0, 0, 0],
        material: {
          ambient: [0.30, 0.08, 0.06],
          diffuse: [0.78, 0.18, 0.14],
          specular: [0.3, 0.3, 0.3],
          shininess: 24,
          useTexture: 0,
          reflectivity: 0.0
        }
      },
      {
        id: 4,
        name: '蓝色立方体',
        geometry: 'cube',
        position: [-0.85, 0.5, -1.55],
        scale: [0.82, 0.82, 0.82],
        rotation: [0, -18, 0],
        material: {
          ambient: [0.08, 0.12, 0.28],
          diffuse: [0.18, 0.32, 0.78],
          specular: [0.35, 0.35, 0.4],
          shininess: 32,
          useTexture: 0,
          reflectivity: 0.0
        }
      },
      {
        id: 5,
        name: '绿色圆柱',
        geometry: 'cylinder',
        position: [1.95, 0.55, -1.25],
        scale: [0.5, 1.1, 0.5],
        rotation: [0, 0, 0],
        material: {
          ambient: [0.06, 0.22, 0.10],
          diffuse: [0.16, 0.62, 0.28],
          specular: [0.3, 0.35, 0.3],
          shininess: 28,
          useTexture: 0,
          reflectivity: 0.0
        }
      },
      {
        id: 6,
        name: '黄色小球',
        geometry: 'sphere',
        position: [-2.25, 0.38, 0.25],
        scale: [0.38, 0.38, 0.38],
        rotation: [0, 0, 0],
        material: {
          ambient: [0.32, 0.28, 0.06],
          diffuse: [0.85, 0.72, 0.16],
          specular: [0.4, 0.38, 0.2],
          shininess: 40,
          useTexture: 0,
          reflectivity: 0.0
        }
      }
    ],

    ground: {
      name: '地面',
      geometry: 'plane',
      size: 12,
      material: {
        ambient: [0.20, 0.20, 0.22],
        diffuse: [0.45, 0.45, 0.48],
        specular: [0.1, 0.1, 0.12],
        shininess: 8,
        useTexture: 0,
        reflectivity: 0.0
      }
    }
  };
})(window);
