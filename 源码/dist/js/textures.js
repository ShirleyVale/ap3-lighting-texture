/* AP3 · 程序化纹理：木箱木纹位图 + 立方体环境贴图六面（均由 Canvas 生成，无外链素材） */
(function (global) {
  'use strict';

  function makeWoodCanvas() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');

    // 底色：暖木棕
    ctx.fillStyle = '#b98246';
    ctx.fillRect(0, 0, size, size);

    // 横向木板
    const planks = 4;
    for (let p = 0; p < planks; p++) {
      const y0 = p * size / planks;
      ctx.fillStyle = p % 2 === 0 ? '#c08b4d' : '#a9743b';
      ctx.fillRect(0, y0, size, size / planks);
      // 木纹细线
      ctx.strokeStyle = 'rgba(80, 45, 15, 0.35)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 6; g++) {
        const gy = y0 + (g + 0.5) * size / planks / 6;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        for (let x = 0; x <= size; x += 16) {
          ctx.lineTo(x, gy + Math.sin(x * 0.08 + p) * 2);
        }
        ctx.stroke();
      }
      // 板缝
      ctx.fillStyle = '#5e3a17';
      ctx.fillRect(0, y0, size, 3);
      // 钉点
      ctx.fillStyle = '#4a2c10';
      for (const nx of [24, size - 24]) {
        ctx.beginPath();
        ctx.arc(nx, y0 + size / planks / 2, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return canvas;
  }

  function makeFaceCanvas(panelColor, label) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');

    // 上：天空；下：地面
    const sky = ctx.createLinearGradient(0, 0, 0, size);
    sky.addColorStop(0, '#6fb7f2');
    sky.addColorStop(0.55, '#cfe7f7');
    sky.addColorStop(0.56, '#9a917f');
    sky.addColorStop(1, '#6f675a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, size, size);

    // 该面的彩色参考板（反射球据此映出不同色块）
    ctx.fillStyle = panelColor;
    ctx.fillRect(size * 0.18, size * 0.18, size * 0.64, size * 0.36);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(size * 0.18, size * 0.18, size * 0.64, size * 0.12);

    // 简化标签，便于辨认六面
    ctx.fillStyle = 'rgba(20,20,20,0.55)';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(label, 10, 30);
    return canvas;
  }

  function makeEnvFaces() {
    return [
      makeFaceCanvas('#d83a2e', '+X'),   // 右
      makeFaceCanvas('#2ea84a', '-X'),   // 左
      makeFaceCanvas('#f4f1e6', '+Y'),   // 顶
      makeFaceCanvas('#7a6a4a', '-Y'),   // 底
      makeFaceCanvas('#e8c52e', '+Z'),   // 前
      makeFaceCanvas('#3a6fd8', '-Z')    // 后
    ];
  }

  global.AP3_TEXTURES = { makeWoodCanvas, makeEnvFaces };
})(window);
