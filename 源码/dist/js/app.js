/* AP3 · 光照与纹理场景 —— 主程序：Phong/Blinn-Phong、纹理、凹凸贴图、环境贴图、阴影贴图、颜色编码拾取、透明混合 */
(function (global) {
  'use strict';

  // ---------------------------------------------------------------- 着色器

  const PHONG_VS = `#version 300 es
  layout(location=0) in vec3 aPosition;
  layout(location=1) in vec3 aNormal;
  layout(location=2) in vec2 aTexCoord;
  uniform mat4 uModel;
  uniform mat4 uView;
  uniform mat4 uProjection;
  uniform mat3 uNormalMatrix;
  out vec3 vWorldPos;
  out vec3 vNormal;
  out vec2 vTexCoord;
  void main() {
    vec4 world = uModel * vec4(aPosition, 1.0);
    vWorldPos = world.xyz;
    vNormal = normalize(uNormalMatrix * aNormal);
    vTexCoord = aTexCoord;
    gl_Position = uProjection * uView * world;
  }`;

  const PHONG_FS = `#version 300 es
  precision highp float;
  in vec3 vWorldPos;
  in vec3 vNormal;
  in vec2 vTexCoord;

  uniform vec3 uCamPos;
  uniform vec3 uDirDir;
  uniform vec3 uDirColor;
  uniform float uDirIntensity;
  uniform vec3 uPointPos;
  uniform vec3 uPointColor;
  uniform float uPointIntensity;

  uniform vec3 uAmbient;
  uniform vec3 uDiffuse;
  uniform vec3 uSpecular;
  uniform float uShininess;
  uniform sampler2D uTexture;
  uniform float uUseTexture;
  uniform sampler2D uBumpMap;
  uniform float uUseBump;
  uniform float uReflectivity;
  uniform samplerCube uEnvMap;
  uniform vec3 uEmissive;
  uniform float uAlpha;
  uniform float uUseBlinn;

  uniform float uUseAmbient;
  uniform float uUseDiffuse;
  uniform float uUseSpecular;
  uniform float uAmbientIntensity;

  uniform sampler2D uShadowMap;
  uniform mat4 uLightMVP;
  uniform float uBias;
  uniform float uShadowEnabled;

  out vec4 outColor;

  float shadowFactor(vec3 worldPos) {
    if (uShadowEnabled < 0.5) return 1.0;
    vec4 lp = uLightMVP * vec4(worldPos, 1.0);
    vec3 proj = lp.xyz / lp.w;
    proj = proj * 0.5 + 0.5;
    if (proj.x < 0.0 || proj.x > 1.0 || proj.y < 0.0 || proj.y > 1.0 || proj.z > 1.0) return 1.0;
    float bias = uBias;
    float shadow = 0.0;
    vec2 texel = 1.0 / vec2(textureSize(uShadowMap, 0));
    for (int x = -1; x <= 1; x++) {
      for (int y = -1; y <= 1; y++) {
        float closest = texture(uShadowMap, proj.xy + vec2(x, y) * texel).r;
        shadow += proj.z - bias > closest ? 0.0 : 1.0;
      }
    }
    return shadow / 9.0;
  }

  vec3 perturbNormal(vec3 N) {
    if (uUseBump < 0.5) return N;
    vec3 map = texture(uBumpMap, vTexCoord).rgb * 2.0 - 1.0;
    map.xy *= 0.4;
    vec3 T = cross(N, vec3(0.0, 1.0, 0.0));
    if (length(T) < 1e-4) T = cross(N, vec3(1.0, 0.0, 0.0));
    T = normalize(T);
    vec3 B = normalize(cross(N, T));
    return normalize(T * map.x + B * map.y + N * map.z);
  }

  vec3 shadeOneLight(vec3 L, vec3 lightColor, float intensity,
                     vec3 N, vec3 V, vec3 albedo, float shadow) {
    vec3 diff = vec3(0.0);
    vec3 spec = vec3(0.0);
    float ndl = max(dot(N, L), 0.0);
    if (uUseDiffuse > 0.5) diff = albedo * ndl * lightColor * intensity;
    if (uUseSpecular > 0.5) {
      float specPow;
      if (uUseBlinn > 0.5) {
        vec3 H = normalize(L + V);
        specPow = pow(max(dot(N, H), 0.0), uShininess);
      } else {
        vec3 R = reflect(-L, N);
        specPow = pow(max(dot(R, V), 0.0), uShininess);
      }
      spec = uSpecular * specPow * lightColor * intensity;
    }
    return (diff + spec) * shadow;
  }

  void main() {
    vec3 N = normalize(vNormal);
    N = perturbNormal(N);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 texColor = texture(uTexture, vTexCoord).rgb;
    vec3 albedo = mix(uDiffuse, texColor, uUseTexture);

    vec3 ambient = vec3(0.0);
    if (uUseAmbient > 0.5) ambient = uAmbient * albedo * uAmbientIntensity;

    vec3 Ld = normalize(uDirDir);
    vec3 dirContrib = shadeOneLight(Ld, uDirColor, uDirIntensity, N, V, albedo, shadowFactor(vWorldPos));

    vec3 toPoint = uPointPos - vWorldPos;
    float dist = length(toPoint);
    vec3 Lp = toPoint / max(dist, 1e-4);
    float atten = 1.0 / (1.0 + 0.08 * dist * dist);
    vec3 pointContrib = shadeOneLight(Lp, uPointColor, uPointIntensity * atten, N, V, albedo, 1.0);

    vec3 envColor = texture(uEnvMap, reflect(-V, N)).rgb;
    vec3 lit = ambient + dirContrib + pointContrib;
    vec3 color = mix(lit, envColor, uReflectivity) + uEmissive;
    outColor = vec4(color, uAlpha);
  }`;

  const PICK_VS = `#version 300 es
  layout(location=0) in vec3 aPosition;
  uniform mat4 uModel;
  uniform mat4 uView;
  uniform mat4 uProjection;
  void main() {
    gl_Position = uProjection * uView * uModel * vec4(aPosition, 1.0);
  }`;

  const PICK_FS = `#version 300 es
  precision highp float;
  uniform vec3 uPickColor;
  out vec4 outColor;
  void main() { outColor = vec4(uPickColor, 1.0); }`;

  const DEPTH_VS = `#version 300 es
  layout(location=0) in vec3 aPosition;
  uniform mat4 uLightMVP;
  void main() { gl_Position = uLightMVP * vec4(aPosition, 1.0); }`;

  const DEPTH_FS = `#version 300 es
  precision highp float;
  void main() {}`;

  // ---------------------------------------------------------------- 工具

  function cloneMaterial(mat) {
    return {
      ambient: mat.ambient.slice(),
      diffuse: mat.diffuse.slice(),
      specular: mat.specular.slice(),
      shininess: mat.shininess,
      useTexture: mat.useTexture,
      textureKind: mat.textureKind || 'none',
      useBump: mat.useBump,
      reflectivity: mat.reflectivity,
      alpha: mat.alpha
    };
  }

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function rgbToHex(rgb) {
    const c = v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0');
    return '#' + c(rgb[0]) + c(rgb[1]) + c(rgb[2]);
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
    ambientIntensity: config.ambient.intensity,
    dirIntensity: config.lights.dir.intensity,
    pointIntensity: config.lights.point.intensity,
    shadow: { ...config.shadow },
    selectedId: null,
    objects: config.objects.map(o => ({ ...o, material: cloneMaterial(o.material) })),
    ground: { ...config.ground, position: [0, 0, 0], scale: [1, 1, 1], rotation: [0, 0, 0], material: cloneMaterial(config.ground.material) }
  };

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

  // ---------------------------------------------------------------- 几何体 VAO

  const GEOM = {
    plane: AP3_GEOMETRY.plane(config.ground.size),
    cube: AP3_GEOMETRY.cube(),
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
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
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
  let radius = config.camera.radius;

  function eyePosition() {
    const base = MV.normalize([0, 0.30, 1]);
    const dir = trackball.apply(base);
    const t = config.camera.target;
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
    const proj = MV.ortho(-s, s, -s, s, state.shadow.near, state.shadow.far);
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
    const renderables = [state.ground, ...state.objects];
    for (const obj of renderables) drawObject(depth, obj, null, null);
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
    gl.uniform1f(U.uUseTexture, m.useTexture);
    gl.uniform1f(U.uUseBump, m.useBump);
    gl.uniform1f(U.uReflectivity, m.reflectivity);
    gl.uniform1f(U.uAlpha, m.alpha);
    gl.uniform3fv(U.uEmissive, selected ? [0.85, 0.72, 0.12] : [0, 0, 0]);

    gl.activeTexture(gl.TEXTURE0);
    const tex = textureFor(m.textureKind);
    gl.bindTexture(gl.TEXTURE_2D, tex || woodTexture);
    gl.uniform1i(U.uTexture, 0);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, bumpTexture);
    gl.uniform1i(U.uBumpMap, 3);
    gl.activeTexture(gl.TEXTURE0);
  }

  function renderMain(view, proj, eye) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    WebGLUtils.resizeCanvasToDisplaySize(canvas);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.10, 0.12, 0.16, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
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
    gl.uniform1f(U.uUseBlinn, state.useBlinn ? 1 : 0);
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

    const renderables = [state.ground, ...state.objects];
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

  function frame() {
    WebGLUtils.resizeCanvasToDisplaySize(canvas);
    const eye = eyePosition();
    const view = MV.lookAt(eye, config.camera.target, [0, 1, 0]);
    const proj = MV.perspective(config.camera.fovy, canvas.width / canvas.height,
      config.camera.near, config.camera.far);

    if (state.shadow.enabled) {
      renderShadowPass(lightMatrices().lightMVP);
    }
    renderMain(view, proj, eye);
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- 拾取

  function pickAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(clientX - rect.left);
    const y = Math.floor(rect.height - (clientY - rect.top));

    if (!pickFBO || pickFBO.width !== canvas.width || pickFBO.height !== canvas.height) {
      createPickFBO(canvas.width, canvas.height);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, pickFBO.fbo);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);

    const eye = eyePosition();
    const view = MV.lookAt(eye, config.camera.target, [0, 1, 0]);
    const proj = MV.perspective(config.camera.fovy, canvas.width / canvas.height,
      config.camera.near, config.camera.far);

    gl.useProgram(pick.prog);
    gl.uniformMatrix4fv(pick.uniforms.uView, false, view);
    gl.uniformMatrix4fv(pick.uniforms.uProjection, false, proj);

    drawObject(pick, state.ground, view, proj, { pickColor: [0, 0, 0] });
    for (const obj of state.objects) {
      drawObject(pick, obj, view, proj, { pickColor: [obj.id / 255, 0, 0] });
    }

    const px = new Uint8Array(4);
    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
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

  const $ = id => document.getElementById(id);

  function selectedObject() {
    return state.objects.find(o => o.id === state.selectedId) || null;
  }

  function bindRange(id, setter, fmt) {
    const el = $(id);
    el.addEventListener('input', () => {
      setter(Number(el.value));
      if (fmt) $(id + '-value').textContent = fmt(Number(el.value));
    });
  }

  function initPanel() {
    $('ambient-toggle').checked = state.useAmbient;
    $('diffuse-toggle').checked = state.useDiffuse;
    $('specular-toggle').checked = state.useSpecular;
    $('blinn-toggle').checked = state.useBlinn;

    $('ambient-toggle').addEventListener('change', e => { state.useAmbient = e.target.checked; });
    $('diffuse-toggle').addEventListener('change', e => { state.useDiffuse = e.target.checked; });
    $('specular-toggle').addEventListener('change', e => { state.useSpecular = e.target.checked; });
    $('blinn-toggle').addEventListener('change', e => { state.useBlinn = e.target.checked; });

    $('ambient-intensity').value = state.ambientIntensity;
    $('ambient-intensity-value').textContent = state.ambientIntensity.toFixed(2);
    bindRange('ambient-intensity', v => { state.ambientIntensity = v; }, v => v.toFixed(2));

    $('dir-intensity').value = state.dirIntensity;
    $('dir-intensity-value').textContent = state.dirIntensity.toFixed(2);
    bindRange('dir-intensity', v => { state.dirIntensity = v; }, v => v.toFixed(2));

    $('point-intensity').value = state.pointIntensity;
    $('point-intensity-value').textContent = state.pointIntensity.toFixed(2);
    bindRange('point-intensity', v => { state.pointIntensity = v; }, v => v.toFixed(2));

    $('shadow-enable').checked = state.shadow.enabled;
    $('shadow-enable').addEventListener('change', e => { state.shadow.enabled = e.target.checked; });

    $('shadow-bias').value = state.shadow.bias;
    $('shadow-bias-value').textContent = state.shadow.bias.toFixed(4);
    bindRange('shadow-bias', v => { state.shadow.bias = v; }, v => v.toFixed(4));

    $('shadow-size').value = state.shadow.orthoSize;
    $('shadow-size-value').textContent = state.shadow.orthoSize.toFixed(1);
    bindRange('shadow-size', v => { state.shadow.orthoSize = v; }, v => v.toFixed(1));

    $('shadow-near').value = state.shadow.near;
    $('shadow-near-value').textContent = state.shadow.near.toFixed(1);
    bindRange('shadow-near', v => { state.shadow.near = v; }, v => v.toFixed(1));

    $('shadow-far').value = state.shadow.far;
    $('shadow-far-value').textContent = state.shadow.far.toFixed(1);
    bindRange('shadow-far', v => { state.shadow.far = v; }, v => v.toFixed(1));

    $('reset-camera').addEventListener('click', () => {
      trackball.reset();
      radius = config.camera.radius;
    });

    $('mat-ambient').addEventListener('input', e => {
      const o = selectedObject(); if (o) o.material.ambient = hexToRgb(e.target.value);
    });
    $('mat-diffuse').addEventListener('input', e => {
      const o = selectedObject(); if (o) o.material.diffuse = hexToRgb(e.target.value);
    });
    $('mat-specular').addEventListener('input', e => {
      const o = selectedObject(); if (o) o.material.specular = hexToRgb(e.target.value);
    });
    $('mat-shininess').addEventListener('input', e => {
      const o = selectedObject();
      if (o) {
        o.material.shininess = Number(e.target.value);
        $('mat-shininess-value').textContent = e.target.value;
      }
    });
    $('mat-reflectivity').addEventListener('input', e => {
      const o = selectedObject();
      if (o) {
        o.material.reflectivity = Number(e.target.value);
        $('mat-reflectivity-value').textContent = Number(e.target.value).toFixed(2);
      }
    });
    $('mat-alpha').addEventListener('input', e => {
      const o = selectedObject();
      if (o) {
        o.material.alpha = Number(e.target.value);
        $('mat-alpha-value').textContent = Number(e.target.value).toFixed(2);
      }
    });
  }

  function refreshPanel() {
    const o = selectedObject();
    const box = $('material-panel');
    if (!o) {
      box.classList.add('disabled');
      $('selected-name').textContent = '未选中（点击场景中的物体）';
      return;
    }
    box.classList.remove('disabled');
    $('selected-name').textContent = o.name;
    $('mat-ambient').value = rgbToHex(o.material.ambient);
    $('mat-diffuse').value = rgbToHex(o.material.diffuse);
    $('mat-specular').value = rgbToHex(o.material.specular);
    $('mat-shininess').value = o.material.shininess;
    $('mat-shininess-value').textContent = o.material.shininess;
    $('mat-reflectivity').value = o.material.reflectivity;
    $('mat-reflectivity-value').textContent = o.material.reflectivity.toFixed(2);
    $('mat-alpha').value = o.material.alpha;
    $('mat-alpha-value').textContent = o.material.alpha.toFixed(2);
    $('mat-reflectivity-row').style.display = o.material.reflectivity > 0 || o.geometry === 'sphere' ? '' : 'none';
    $('mat-alpha-row').style.display = o.material.alpha < 0.99 ? '' : 'none';
  }

  initPanel();
  refreshPanel();
  frame();

  // 暴露给自动化检查 / 截图脚本
  global.AP3 = { state, gl, config };
})(window);
