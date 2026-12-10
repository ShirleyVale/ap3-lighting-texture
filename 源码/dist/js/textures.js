/* AP3 · 程序化纹理：木纹位图、地面石板、砖墙法线贴图、立方体环境贴图六面（Canvas 生成，无外链素材） */
(function (global) {
  'use strict';

  function makeWoodCanvas() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#b98246';
    ctx.fillRect(0, 0, size, size);

    const planks = 4;
    for (let p = 0; p < planks; p++) {
      const y0 = p * size / planks;
      ctx.fillStyle = p % 2 === 0 ? '#c08b4d' : '#a9743b';
      ctx.fillRect(0, y0, size, size / planks);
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
      ctx.fillStyle = '#5e3a17';
      ctx.fillRect(0, y0, size, 3);
      ctx.fillStyle = '#4a2c10';
      for (const nx of [24, size - 24]) {
        ctx.beginPath();
        ctx.arc(nx, y0 + size / planks / 2, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return canvas;
  }

  function makeCheckerCanvas() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const cells = 4;
    const cell = size / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#8d8d93' : '#76767d';
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }
    ctx.strokeStyle = 'rgba(40,40,46,0.6)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= cells; i++) {
      ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(size, i * cell); ctx.stroke();
    }
    return canvas;
  }

  // 砖墙切线空间法线贴图：基色 (128,128,255) 对应法线 +z；灰缝处扰动 R/G
  function makeBrickNormalCanvas() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = 'rgb(128,128,255)';
    ctx.fillRect(0, 0, size, size);

    const rows = 4;
    const rowH = size / rows;
    const brickW = size / 2;
    const mortar = 5;

    for (let r = 0; r < rows; r++) {
      const y0 = r * rowH;
      const offset = r % 2 === 0 ? 0 : brickW / 2;
      for (let c = -1; c < 3; c++) {
        const x0 = c * brickW + offset;
        // 砖面：轻微随机扰动法线
        const gx = 128 + Math.round(Math.sin(r * 7 + c * 13) * 10);
        const gy = 128 + Math.round(Math.cos(r * 5 + c * 11) * 10);
        ctx.fillStyle = `rgb(${gx},${gy},255)`;
        const left = x0 + mortar / 2;
        const top = y0 + mortar / 2;
        const width = brickW - mortar;
        const height = rowH - mortar;
        ctx.fillRect(left, top, width, height);
        // 四条砖边分别朝向灰缝，增强受光侧与背光侧的区别。
        ctx.fillStyle = 'rgb(82,128,246)';
        ctx.fillRect(left, top + 3, 3, height - 6);
        ctx.fillStyle = 'rgb(174,128,246)';
        ctx.fillRect(left + width - 3, top + 3, 3, height - 6);
        ctx.fillStyle = 'rgb(128,174,246)';
        ctx.fillRect(left, top, width, 3);
        ctx.fillStyle = 'rgb(128,82,246)';
        ctx.fillRect(left, top + height - 3, width, 3);
      }
      // 水平灰缝
      ctx.fillStyle = 'rgb(110,110,255)';
      ctx.fillRect(0, y0, size, mortar);
    }
    return canvas;
  }

  function makeFaceCanvas(panelColor, label) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');

    const sky = ctx.createLinearGradient(0, 0, 0, size);
    sky.addColorStop(0, '#6fb7f2');
    sky.addColorStop(0.55, '#cfe7f7');
    sky.addColorStop(0.56, '#9a917f');
    sky.addColorStop(1, '#6f675a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = panelColor;
    ctx.fillRect(size * 0.18, size * 0.18, size * 0.64, size * 0.36);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(size * 0.18, size * 0.18, size * 0.64, size * 0.12);

    ctx.fillStyle = 'rgba(20,20,20,0.55)';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(label, 10, 30);
    return canvas;
  }

  function makeEnvFaces() {
    return [
      makeFaceCanvas('#d83a2e', '+X'),
      makeFaceCanvas('#2ea84a', '-X'),
      makeFaceCanvas('#f4f1e6', '+Y'),
      makeFaceCanvas('#7a6a4a', '-Y'),
      makeFaceCanvas('#e8c52e', '+Z'),
      makeFaceCanvas('#3a6fd8', '-Z')
    ];
  }

  global.AP3_TEXTURES = {
    makeWoodCanvas,
    makeCheckerCanvas,
    makeBrickNormalCanvas,
    makeEnvFaces
  };
})(window);
