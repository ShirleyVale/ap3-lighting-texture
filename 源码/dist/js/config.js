/* AP3 · 光照与纹理场景 —— 场景、灯光与材质集中配置 */
(function (global) {
  'use strict';

  global.AP3_CONFIG = {
    camera: {
      fovy: 45,
      near: 0.1,
      far: 60,
      radius: 8.6,
      target: [0, 0.55, 0]
    },

    ambient: {
      intensity: 0.55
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
      resolution: 2048,
      bias: 0.0016,
      orthoSize: 6.2,
      near: 0.5,
      far: 18.0
    },

    courtyard: [
      { position: [0, 0.65, -4.4], scale: [9.6, 1.3, 0.28] },
      { position: [0, 1.34, -4.4], scale: [9.8, 0.12, 0.40] },
      { position: [-4.7, 0.44, -3.05], scale: [0.28, 0.88, 2.6] },
      { position: [4.7, 0.44, -3.05], scale: [0.28, 0.88, 2.6] }
    ],
    wallMaterial: {
      ambient: [0.28, 0.27, 0.25],
      diffuse: [0.39, 0.42, 0.46],
      specular: [0.04, 0.04, 0.04],
      shininess: 12, useTexture: 0, useBump: 0, reflectivity: 0, alpha: 1
    },

    // 可交互的展品
    objects: [
      {
        id: 1,
        name: '木纹木箱（位图纹理）',
        geometry: 'cube',
        position: [-2.5, 0.5, 0.9],
        scale: [1.0, 1.0, 1.0],
        rotation: [0, 24, 0],
        material: {
          ambient: [0.35, 0.28, 0.18],
          diffuse: [0.72, 0.52, 0.30],
          specular: [0.25, 0.22, 0.18],
          shininess: 18,
          useTexture: 1,
          textureKind: 'wood',
          useBump: 0,
          reflectivity: 0.0,
          alpha: 1.0
        }
      },
      {
        id: 2,
        name: '反射球（立方体环境贴图）',
        geometry: 'sphere',
        position: [2.3, 0.62, 1.1],
        scale: [0.62, 0.62, 0.62],
        rotation: [0, 0, 0],
        material: {
          ambient: [0.12, 0.12, 0.12],
          diffuse: [0.18, 0.18, 0.20],
          specular: [0.9, 0.9, 0.9],
          shininess: 80,
          useTexture: 0,
          useBump: 0,
          reflectivity: 0.92,
          alpha: 1.0
        }
      },
      {
        id: 3,
        name: '哑光红球',
        geometry: 'sphere',
        position: [-0.7, 0.5, -0.8],
        scale: [0.5, 0.5, 0.5],
        rotation: [0, 0, 0],
        material: {
          ambient: [0.30, 0.08, 0.06],
          diffuse: [0.78, 0.18, 0.14],
          specular: [0.3, 0.3, 0.3],
          shininess: 24,
          useTexture: 0,
          useBump: 0,
          reflectivity: 0.0,
          alpha: 1.0
        }
      },
      {
        id: 4,
        name: '蓝色立方体',
        geometry: 'cube',
        position: [0.8, 0.5, -1.2],
        scale: [0.82, 0.82, 0.82],
        rotation: [0, -18, 0],
        material: {
          ambient: [0.08, 0.12, 0.28],
          diffuse: [0.18, 0.32, 0.78],
          specular: [0.35, 0.35, 0.4],
          shininess: 32,
          useTexture: 0,
          useBump: 0,
          reflectivity: 0.0,
          alpha: 1.0
        }
      },
      {
        id: 5,
        name: '绿色圆柱',
        geometry: 'cylinder',
        position: [2.4, 0.55, -0.6],
        scale: [0.5, 1.1, 0.5],
        rotation: [0, 0, 0],
        material: {
          ambient: [0.06, 0.22, 0.10],
          diffuse: [0.16, 0.62, 0.28],
          specular: [0.3, 0.35, 0.3],
          shininess: 28,
          useTexture: 0,
          useBump: 0,
          reflectivity: 0.0,
          alpha: 1.0
        }
      },
      {
        id: 6,
        name: '玻璃球（透明混合）',
        geometry: 'sphere',
        position: [-1.9, 0.55, -1.7],
        scale: [0.48, 0.48, 0.48],
        rotation: [0, 0, 0],
        material: {
          ambient: [0.10, 0.12, 0.14],
          diffuse: [0.30, 0.38, 0.42],
          specular: [0.8, 0.85, 0.9],
          shininess: 60,
          useTexture: 0,
          useBump: 0,
          reflectivity: 0.45,
          alpha: 0.32
        }
      },
      {
        id: 7,
        name: '平滑小方块（凹凸对照）',
        geometry: 'cube',
        position: [-1.7, 0.28, 2.3],
        scale: [0.56, 0.56, 0.56],
        rotation: [0, 12, 0],
        material: {
          ambient: [0.22, 0.20, 0.18],
          diffuse: [0.62, 0.55, 0.45],
          specular: [0.2, 0.2, 0.2],
          shininess: 16,
          useTexture: 0,
          useBump: 0,
          reflectivity: 0.0,
          alpha: 1.0
        }
      },
      {
        id: 8,
        name: '砖墙凹凸小方块（凹凸贴图）',
        geometry: 'cube',
        position: [-0.75, 0.28, 2.3],
        scale: [0.56, 0.56, 0.56],
        rotation: [0, 12, 0],
        material: {
          ambient: [0.22, 0.20, 0.18],
          diffuse: [0.62, 0.55, 0.45],
          specular: [0.2, 0.2, 0.2],
          shininess: 16,
          useTexture: 0,
          useBump: 1,
          reflectivity: 0.0,
          alpha: 1.0
        }
      }
    ],

    ground: {
      name: '地面',
      geometry: 'plane',
      size: 14,
      material: {
        ambient: [0.28, 0.28, 0.30],
        diffuse: [0.45, 0.45, 0.48],
        specular: [0.1, 0.1, 0.12],
        shininess: 8,
        useTexture: 1,
        textureKind: 'checker',
        useBump: 0,
        reflectivity: 0.0,
        alpha: 1.0
      }
    }
  };
})(window);
