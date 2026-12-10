/* AP3 · 光照与纹理场景 —— 场景、灯光与材质集中配置 */
(function (global) {
  'use strict';

  global.AP3_CONFIG = {
    camera: {
      fovy: 45,
      near: 0.1,
      far: 60,
      radius: 9.6,
      direction: [0.17, 0.36, 1],
      target: [0, 0.66, -0.15]
    },

    ambient: {
      intensity: 0.64
    },

    lights: {
      // 方向光（阴影光源）
      dir: {
        direction: [-4.4, 5.2, 3.3], // 指向场景的光线反方向：光从该位置照向原点
        color: [1.0, 0.89, 0.72],
        intensity: 1.12
      },
      // 点光源（暖色调，无阴影）
      point: {
        position: [2.8, 2.6, 0.8],
        color: [0.66, 0.81, 1.0],
        intensity: 0.93
      }
    },

    shadow: {
      enabled: true,
      resolution: 2048,
      bias: 0.0014,
      orthoSize: 6.2,
      near: 0.5,
      far: 18.0
    },

    courtyard: [
      { position: [0, 0.43, -4.30], scale: [11, 0.86, 0.34], finish: "plaster" },
      { position: [0, 0.90, -4.30], scale: [11.14, 0.12, 0.46], finish: "cap" },
      { position: [-5.3, 0.40, -2.4], scale: [0.30, 0.8, 3.6], finish: "plaster" },
      { position: [5.3, 0.40, -2.4], scale: [0.30, 0.8, 3.6], finish: "plaster" },
      { position: [0, 2.95, -4.25], scale: [10.95, 0.20, 0.58], finish: "cap" },
      ...[-5.28, -3.52, -1.76, 0, 1.76, 3.52, 5.28].map(x => ({
        position: [x, 1.86, -4.26], scale: [0.22, 2.05, 0.27], finish: "plaster"
      })),
      { position: [-2.44, 0.11, 0.62], scale: [1.66, 0.22, 1.48], finish: "plinth" },
      { position: [2.17, 0.15, 1.07], scale: [1.68, 0.30, 1.58], finish: "plinth" },
      { position: [-0.78, 0.09, 2.50], scale: [2.02, 0.18, 0.96], finish: "plinth" },
      { position: [-0.33, 0.12, -1.23], scale: [3.15, 0.24, 1.68], finish: "plinth" },
      { position: [-2.95, 0.10, -2.10], scale: [1.43, 0.20, 1.43], finish: "plinth" },
      { position: [-2.95, 0.225, -2.10], scale: [0.26, 0.05, 0.26], finish: "brass", geometry: "cylinder" }
    ],
    finishes: {
      plaster: [0.58, 0.53, 0.44], cap: [0.36, 0.25, 0.15], plinth: [0.20, 0.26, 0.25], brass: [0.63, 0.37, 0.14]
    },
    wallMaterial: {
      ambient: [0.33, 0.33, 0.35], specular: [0.035, 0.035, 0.035],
      shininess: 12, useTexture: 0, useBump: 0, reflectivity: 0, alpha: 1
    },

    // 可交互的展品
    objects: [
      {
        id: 1,
        name: '胡桃木箱',
        geometry: 'cube',
        position: [-2.44, 0.72, 0.62],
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
        name: '抛光金属球',
        geometry: 'sphere',
        position: [2.17, 0.92, 1.07],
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
        name: '陶土球',
        geometry: 'sphere',
        position: [-0.94, 0.74, -1.12],
        scale: [0.5, 0.5, 0.5],
        rotation: [0, 0, 0],
        material: {
          ambient: [0.30, 0.08, 0.06],
          diffuse: [0.68, 0.21, 0.12],
          specular: [0.35, 0.31, 0.26],
          shininess: 36,
          useTexture: 0,
          useBump: 0,
          reflectivity: 0.0,
          alpha: 1.0
        }
      },
      {
        id: 4,
        name: '钴蓝陶瓷',
        geometry: 'cube',
        position: [0.71, 0.65, -1.31],
        scale: [0.82, 0.82, 0.82],
        rotation: [0, -18, 0],
        material: {
          ambient: [0.08, 0.12, 0.28],
          diffuse: [0.12, 0.26, 0.47],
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
        name: '青釉圆柱',
        geometry: 'cylinder',
        position: [2.67, 0.72, -1.73],
        scale: [0.47, 1.44, 0.47],
        rotation: [0, 0, 0],
        material: {
          ambient: [0.06, 0.22, 0.10],
          diffuse: [0.12, 0.36, 0.29],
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
        name: '烟蓝玻璃球',
        castShadow: false,
        geometry: 'sphere',
        position: [-2.95, 0.79, -2.10],
        scale: [0.54, 0.54, 0.54],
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
        name: '平滑石样',
        geometry: 'cube',
        position: [-1.26, 0.46, 2.50],
        scale: [0.56, 0.56, 0.56],
        rotation: [0, 12, 0],
        material: {
          ambient: [0.22, 0.20, 0.18],
          diffuse: [0.64, 0.53, 0.40],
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
        name: '砖纹石样',
        geometry: 'cube',
        position: [-0.30, 0.46, 2.50],
        scale: [0.56, 0.56, 0.56],
        rotation: [0, 12, 0],
        material: {
          ambient: [0.22, 0.20, 0.18],
          diffuse: [0.64, 0.53, 0.40],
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
        diffuse: [0.67, 0.65, 0.59],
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
