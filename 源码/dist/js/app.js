/* AP3 · 光照与纹理场景 —— 主程序：Phong/Blinn-Phong、纹理、凹凸贴图、环境贴图、阴影贴图、颜色编码拾取、透明混合 */
(function (global) {
  'use strict';

  // ---------------------------------------------------------------- 着色器

  const { PHONG_VS, PHONG_FS, PICK_VS, PICK_FS, DEPTH_VS, DEPTH_FS, SKY_VS, SKY_FS } = global.AP3_SHADERS;

  // ---------------------------------------------------------------- 工具

  function cloneMaterial(mat) {
    return {
      ambient: mat.ambient.slice(),
      diffuse: mat.diffuse.slice(),
      specular: mat.specular.slice(),
      shininess: mat.shininess,
      specularStrength: 1,
      useTexture: mat.useTexture,
      textureKind: mat.textureKind || 'none',
      useBump: mat.useBump,
      reflectivity: mat.reflectivity,
      alpha: mat.alpha
    };
  }

  function modelMatrix(obj) {
    let M = MV.scalem(obj.scale[0], obj.scale[1], obj.scale[2]);
    M = MV.mult(MV.rotateZ(obj.rotation[2]), M);
    M = MV.mult(MV.rotateY(obj.rotation[1]), M);
    M = MV.mult(MV.rotateX(obj.rotation[0]), M);
    M = MV.mult(MV.translate(obj.position[0], obj.position[1], obj.position[2]), M);
    return M;
  }

  // ---------------------------------------------------------------- 主程序

  const config = global.AP3_CONFIG;
  const canvas = document.getElementById('gl-canvas');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });

  if (!gl) {
    document.body.innerHTML = '<p style="color:#c33">当前浏览器不支持 WebGL 2.0。</p>';
    return;
  }

  const state = {
    useAmbient: true,
    useDiffuse: true,
    useSpecular: true,
    useBlinn: false,
    compare: false,
    ambientIntensity: config.ambient.intensity,
    dirIntensity: config.lights.dir.intensity,
    pointIntensity: config.lights.point.intensity,
    shadow: { ...config.shadow },
    selectedId: null,
    objects: config.objects.map(o => ({ ...o, material: cloneMaterial(o.material) })),
    ground: { ...config.ground, position: [0, 0, 0], scale: [1, 1, 1], rotation: [0, 0, 0], material: cloneMaterial(config.ground.material) }
  };

  const walls = config.courtyard.map(wall => ({
    ...wall, geometry: wall.geometry || "box", rotation: [0, 0, 0],
    material: cloneMaterial({ ...config.wallMaterial, diffuse: config.finishes[wall.finish] })
  }));
  const renderables = [state.ground, ...walls, ...state.objects];

  // 截图模式：通过 URL 参数固定开关与视角，供 README 对比图使用
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) {
    document.body.classList.add('shot');
    state.useAmbient = shot === 'ambient' || shot === 'all';
    state.useDiffuse = shot === 'diffuse' || shot === 'all';
    state.useSpecular = shot === 'specular' || shot === 'all';
  }
  if (params.get('blinn') === '1') state.useBlinn = true;
  state.compare = params.get('compare') === '1';
  if (params.has('shadow')) state.shadow.enabled = params.get('shadow') !== '0';

  // ---------------------------------------------------------------- 着色器程序

  function makeProgram(vs, fs) {
    const prog = initShaders(gl, vs, fs);
    const uniforms = {};
    const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(prog, i);
      uniforms[info.name] = gl.getUniformLocation(prog, info.name);
    }
    return { prog, uniforms };
  }

  const phong = makeProgram(PHONG_VS, PHONG_FS);
  const pick = makeProgram(PICK_VS, PICK_FS);
  const depth = makeProgram(DEPTH_VS, DEPTH_FS);
  const sky = makeProgram(SKY_VS, SKY_FS);

  // ---------------------------------------------------------------- 几何体 VAO

  const GEOM = {
    plane: AP3_GEOMETRY.plane(config.ground.size),
    cube: AP3_GEOMETRY.cube(0.046),
    box: AP3_GEOMETRY.cube(),
    sphere: AP3_GEOMETRY.sphere(1, 24, 32),
    cylinder: AP3_GEOMETRY.cylinder(1, 1, 32)
  };

  function makeVAO(geom) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);

    const pos = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, pos);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geom.positions), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    const nrm = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, nrm);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geom.normals), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

    const uv = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uv);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geom.uvs), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);

    const idx = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(geom.indices), gl.STATIC_DRAW);

    gl.bindVertexArray(null);
    return { vao, count: geom.indices.length };
  }

  const vao = {};
  for (const key of Object.keys(GEOM)) vao[key] = makeVAO(GEOM[key]);

  // ---------------------------------------------------------------- 纹理

  function uploadCanvasTexture(canvas, flipY) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipY);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }

  const woodTexture = uploadCanvasTexture(AP3_TEXTURES.makeWoodCanvas(), true);
  const checkerTexture = uploadCanvasTexture(AP3_TEXTURES.makeCheckerCanvas(), true);
  const bumpTexture = uploadCanvasTexture(AP3_TEXTURES.makeBrickNormalCanvas(), true);

  function loadEnvironmentCubemap() {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex);
    const faces = AP3_TEXTURES.makeEnvFaces();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    for (let i = 0; i < 6; i++) {
      gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, faces[i]);
    }
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
    return tex;
  }

  const envCubemap = loadEnvironmentCubemap();

  function textureFor(kind) {
    if (kind === 'wood') return woodTexture;
    if (kind === 'checker') return checkerTexture;
    return null;
  }

  // ---------------------------------------------------------------- 阴影贴图 FBO

  function createShadowFBO(resolution) {
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    const depthTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, depthTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, resolution, resolution, 0,
      gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('阴影帧缓冲不完整');
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo, depthTex, resolution };
  }

  const shadowFBO = createShadowFBO(state.shadow.resolution);

  // ---------------------------------------------------------------- 拾取 FBO

  let pickFBO = null;
  function createPickFBO(width, height) {
    if (pickFBO) {
      gl.deleteFramebuffer(pickFBO.fbo);
      gl.deleteTexture(pickFBO.tex);
      gl.deleteRenderbuffer(pickFBO.depth);
    }
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('拾取帧缓冲不完整');
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    pickFBO = { fbo, tex, depth, width, height };
  }

  // ---------------------------------------------------------------- 相机

  const trackball = new VirtualTrackball(canvas);
  const closeups = {
    stone: { target: [-0.78, 0.37, 2.45], direction: [0.22, 0.44, 1], radius: 3.25 },
    glass: { target: [-2.76, 0.72, -1.69], direction: [-0.36, 0.35, 1], radius: 3.35 }
  };
  const camera = { ...config.camera, ...closeups[params.get("focus")] };
  let radius = camera.radius;

  function eyePosition() {
    const base = MV.normalize(camera.direction);
    const dir = trackball.apply(base);
    const t = camera.target;
    return [t[0] + dir[0] * radius, t[1] + dir[1] * radius, t[2] + dir[2] * radius];
  }

  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    radius = Math.max(3.5, Math.min(14, radius + event.deltaY * 0.01));
  }, { passive: false });

  // ---------------------------------------------------------------- 阴影矩阵

  function lightMatrices() {
    const lightPos = MV.normalize(config.lights.dir.direction);
    const eye = [lightPos[0] * 8, lightPos[1] * 8, lightPos[2] * 8];
    const view = MV.lookAt(eye, [0, 0, 0], [0, 1, 0]);
    const s = state.shadow.orthoSize;
    const near = state.shadow.near;
    const proj = MV.ortho(-s, s, -s, s, near, Math.max(near + 0.1, state.shadow.far));
    return { eye, lightMVP: MV.mult(proj, view) };
  }

  // ---------------------------------------------------------------- 渲染

  function drawObject(progSet, obj, view, proj, extra) {
    const M = modelMatrix(obj);
    gl.uniformMatrix4fv(progSet.uniforms.uModel, false, M);
    if (progSet.uniforms.uView) gl.uniformMatrix4fv(progSet.uniforms.uView, false, view);
    if (progSet.uniforms.uProjection) gl.uniformMatrix4fv(progSet.uniforms.uProjection, false, proj);
    if (progSet.uniforms.uNormalMatrix) {
      gl.uniformMatrix3fv(progSet.uniforms.uNormalMatrix, false, MV.normalMatrix(M));
    }
    if (extra && extra.pickColor) {
      gl.uniform3fv(progSet.uniforms.uPickColor, extra.pickColor);
    }
    const geometry = obj.geometry;
    gl.bindVertexArray(vao[geometry].vao);
    gl.drawElements(gl.TRIANGLES, vao[geometry].count, gl.UNSIGNED_SHORT, 0);
    gl.bindVertexArray(null);
  }

  function renderShadowPass(lightMVP) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFBO.fbo);
    gl.viewport(0, 0, shadowFBO.resolution, shadowFBO.resolution);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(depth.prog);
    gl.uniformMatrix4fv(depth.uniforms.uLightMVP, false, lightMVP);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.25, 1);
    for (const obj of renderables) {
      if (obj.castShadow !== false) drawObject(depth, obj, null, null);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function applyMaterial(phongSet, obj, view) {
    const m = obj.material;
    const U = phongSet.uniforms;
    const selected = obj.id != null && obj.id === state.selectedId;
    gl.uniform3fv(U.uAmbient, m.ambient);
    gl.uniform3fv(U.uDiffuse, m.diffuse);
    gl.uniform3fv(U.uSpecular, m.specular);
    gl.uniform1f(U.uShininess, m.shininess);
    gl.uniform1f(U.uSpecularStrength, m.specularStrength);
    gl.uniform1f(U.uUseTexture, m.useTexture);
    gl.uniform1f(U.uUseBump, m.useBump);
    gl.uniform1f(U.uReflectivity, m.reflectivity);
    gl.uniform1f(U.uAlpha, m.alpha);
    gl.uniform3fv(U.uEmissive, selected ? [0.54, 0.34, 0.09] : [0, 0, 0]);

    gl.activeTexture(gl.TEXTURE0);
    const tex = textureFor(m.textureKind);
    gl.bindTexture(gl.TEXTURE_2D, tex || woodTexture);
    gl.uniform1i(U.uTexture, 0);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, bumpTexture);
    gl.uniform1i(U.uBumpMap, 3);
    gl.activeTexture(gl.TEXTURE0);
  }

  function renderMain(view, proj, eye, blinn) {
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(sky.prog);
    gl.uniformMatrix4fv(sky.uniforms.uView, false, view);
    gl.uniform2f(sky.uniforms.uProjectionScale, proj[0], proj[5]);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, envCubemap);
    gl.uniform1i(sky.uniforms.uSky, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);

    gl.useProgram(phong.prog);
    const U = phong.uniforms;

    gl.uniformMatrix4fv(U.uView, false, view);
    gl.uniformMatrix4fv(U.uProjection, false, proj);
    gl.uniform3fv(U.uCamPos, eye);

    gl.uniform3fv(U.uDirDir, MV.normalize(config.lights.dir.direction));
    gl.uniform3fv(U.uDirColor, config.lights.dir.color);
    gl.uniform1f(U.uDirIntensity, state.dirIntensity);
    gl.uniform3fv(U.uPointPos, config.lights.point.position);
    gl.uniform3fv(U.uPointColor, config.lights.point.color);
    gl.uniform1f(U.uPointIntensity, state.pointIntensity);

    gl.uniform1f(U.uUseAmbient, state.useAmbient ? 1 : 0);
    gl.uniform1f(U.uUseDiffuse, state.useDiffuse ? 1 : 0);
    gl.uniform1f(U.uUseSpecular, state.useSpecular ? 1 : 0);
    gl.uniform1f(U.uUseBlinn, blinn ? 1 : 0);
    gl.uniform1f(U.uAmbientIntensity, state.ambientIntensity);

    const { lightMVP } = lightMatrices();
    gl.uniformMatrix4fv(U.uLightMVP, false, lightMVP);
    gl.uniform1f(U.uBias, state.shadow.bias);
    gl.uniform1f(U.uShadowEnabled, state.shadow.enabled ? 1 : 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, envCubemap);
    gl.uniform1i(U.uEnvMap, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, shadowFBO.depthTex);
    gl.uniform1i(U.uShadowMap, 2);
    gl.activeTexture(gl.TEXTURE0);

    const opaque = [];
    const transparent = [];
    for (const obj of renderables) {
      if (obj.material.alpha < 0.99) transparent.push(obj);
      else opaque.push(obj);
    }

    // 不透明物体：关闭混合，写深度
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    for (const obj of opaque) {
      applyMaterial(phong, obj, view);
      drawObject(phong, obj, view, proj);
    }

    // 透明物体：按距相机由远到近排序，开启混合，关闭深度写入
    transparent.sort((a, b) => {
      const da = (a.position[0] - eye[0]) ** 2 + (a.position[1] - eye[1]) ** 2 + (a.position[2] - eye[2]) ** 2;
      const db = (b.position[0] - eye[0]) ** 2 + (b.position[1] - eye[1]) ** 2 + (b.position[2] - eye[2]) ** 2;
      return db - da;
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    for (const obj of transparent) {
      applyMaterial(phong, obj, view);
      drawObject(phong, obj, view, proj);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  function sceneProjection(width) {
    const aspect = width / canvas.height;
    const halfAngle = Math.tan(config.camera.fovy * Math.PI / 360);
    const fovy = 360 / Math.PI * Math.atan(halfAngle / Math.min(aspect, 1));
    return MV.perspective(fovy, aspect, config.camera.near, config.camera.far);
  }

  let shadowKey = null;
  function frame() {
    WebGLUtils.resizeCanvasToDisplaySize(canvas);
    const eye = eyePosition();
    const view = MV.lookAt(eye, camera.target, [0, 1, 0]);
    gl.enable(gl.DEPTH_TEST);
    const key = [state.shadow.orthoSize, state.shadow.near, state.shadow.far].join(",");
    if (state.shadow.enabled && key !== shadowKey) {
      renderShadowPass(lightMatrices().lightMVP);
      shadowKey = key;
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0.10, 0.12, 0.16, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const left = state.compare ? Math.floor(canvas.width / 2) : canvas.width;
    gl.viewport(0, 0, left, canvas.height);
    renderMain(view, sceneProjection(left), eye, !state.compare && state.useBlinn);
    if (state.compare) {
      const right = canvas.width - left;
      gl.viewport(left, 0, right, canvas.height);
      renderMain(view, sceneProjection(right), eye, true);
    }
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- 拾取

  function pickAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((clientX - rect.left) * canvas.width / rect.width);
    const y = canvas.height - 1 - Math.floor((clientY - rect.top) * canvas.height / rect.height);
    if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) return 0;
    const split = Math.floor(canvas.width / 2);
    const offset = state.compare && x >= split ? split : 0;
    const width = !state.compare ? canvas.width : offset ? canvas.width - split : split;

    if (!pickFBO || pickFBO.width !== canvas.width || pickFBO.height !== canvas.height) {
      createPickFBO(canvas.width, canvas.height);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, pickFBO.fbo);
    gl.viewport(offset, 0, width, canvas.height);
    gl.disable(gl.DITHER);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);

    const eye = eyePosition();
    const view = MV.lookAt(eye, camera.target, [0, 1, 0]);
    const proj = sceneProjection(width);

    gl.useProgram(pick.prog);
    gl.uniformMatrix4fv(pick.uniforms.uView, false, view);
    gl.uniformMatrix4fv(pick.uniforms.uProjection, false, proj);

    for (const obj of renderables) {
      drawObject(pick, obj, view, proj, { pickColor: [(obj.id || 0) / 255, 0, 0] });
    }

    const px = new Uint8Array(4);
    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.DITHER);
    return px[0];
  }

  let downPos = null;
  canvas.addEventListener('pointerdown', event => {
    downPos = [event.clientX, event.clientY];
  });
  canvas.addEventListener('pointerup', event => {
    if (!downPos) return;
    const dx = event.clientX - downPos[0];
    const dy = event.clientY - downPos[1];
    downPos = null;
    if (Math.hypot(dx, dy) > 5) return; // 拖拽视角，不触发拾取
    const id = pickAt(event.clientX, event.clientY);
    state.selectedId = id > 0 ? id : null;
    refreshPanel();
  });

  // ---------------------------------------------------------------- UI 面板

  const refreshPanel = global.initAP3Panel(state, () => {
    trackball.reset();
    radius = camera.radius;
  });
  frame();

  // 暴露给自动化检查 / 截图脚本
  global.AP3 = { state, gl, config, camera };
})(window);
