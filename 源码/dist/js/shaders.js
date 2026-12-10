/* 顶点、片元、深度和拾取着色器 */
(function (global) {
  'use strict';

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
  uniform float uSpecularStrength;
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
    if (proj.x < 0.0 || proj.x > 1.0 || proj.y < 0.0 || proj.y > 1.0 || proj.z < 0.0 || proj.z > 1.0) return 1.0;
    float bias = uBias;
    float shadow = 0.0;
    vec2 texel = 1.0 / vec2(textureSize(uShadowMap, 0));
    for (int x = -1; x <= 1; x++) {
      for (int y = -1; y <= 1; y++) {
        float closest = texture(uShadowMap, proj.xy + vec2(x, y) * texel * 1.45).r;
        shadow += proj.z - bias > closest ? 0.0 : 1.0;
      }
    }
    return shadow / 9.0;
  }

  vec3 perturbNormal(vec3 N) {
    if (uUseBump < 0.5) return N;
    vec3 map = texture(uBumpMap, vTexCoord).rgb * 2.0 - 1.0;
    map.xy *= 0.85;
    vec3 dx = dFdx(vWorldPos), dy = dFdy(vWorldPos);
    vec2 duvX = dFdx(vTexCoord), duvY = dFdy(vTexCoord);
    float det = duvX.x * duvY.y - duvX.y * duvY.x;
    if (abs(det) < 1e-10) return N;
    vec3 T = normalize((dx * duvY.y - dy * duvX.y) / det);
    vec3 B = normalize((dy * duvX.x - dx * duvY.x) / det);
    return normalize(T * map.x + B * map.y + N * map.z);
  }

  vec3 shadeOneLight(vec3 L, vec3 lightColor, float intensity,
                     vec3 N, vec3 V, vec3 albedo, float shadow) {
    vec3 diff = vec3(0.0);
    vec3 spec = vec3(0.0);
    float ndl = max(dot(N, L), 0.0);
    if (uUseDiffuse > 0.5) diff = albedo * ndl * lightColor * intensity;
    if (uUseSpecular > 0.5 && ndl > 0.0) {
      float specPow;
      if (uUseBlinn > 0.5) {
        vec3 H = normalize(L + V);
        specPow = pow(max(dot(N, H), 0.0), uShininess);
      } else {
        vec3 R = reflect(-L, N);
        specPow = pow(max(dot(R, V), 0.0), uShininess);
      }
      spec = uSpecular * uSpecularStrength * specPow * lightColor * intensity;
    }
    return (diff + spec) * shadow;
  }

  void main() {
    vec3 N = normalize(vNormal);
    N = perturbNormal(N);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 texColor = texture(uTexture, vTexCoord).rgb;
    vec3 albedo = uDiffuse * mix(vec3(1.0), texColor, uUseTexture);

    vec3 ambient = vec3(0.0);
    if (uUseAmbient > 0.5) ambient = uAmbient * albedo * uAmbientIntensity;

    vec3 Ld = normalize(uDirDir);
    vec3 dirContrib = shadeOneLight(Ld, uDirColor, uDirIntensity, N, V, albedo, shadowFactor(vWorldPos));

    vec3 toPoint = uPointPos - vWorldPos;
    float dist = length(toPoint);
    vec3 Lp = toPoint / max(dist, 1e-4);
    float atten = 1.0 / (1.0 + 0.08 * dist * dist);
    vec3 pointContrib = shadeOneLight(Lp, uPointColor, uPointIntensity * atten, N, V, albedo, 1.0);

    float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
    vec3 envColor = textureLod(uEnvMap, reflect(-V, N), uAlpha < 0.99 ? 1.4 : 0.45).rgb;
    vec3 lit = ambient + dirContrib + pointContrib;
    vec3 color = mix(lit, envColor, uReflectivity) + uEmissive * (0.16 + 0.84 * rim);
    color = 1.13 * color / (1.0 + 0.38 * color);
    outColor = vec4(pow(max(color, 0.0), vec3(0.81)), uAlpha);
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
  uniform mat4 uModel;
  void main() { gl_Position = uLightMVP * uModel * vec4(aPosition, 1.0); }`;

  const DEPTH_FS = `#version 300 es
  precision highp float;
  void main() {}`;

  const SKY_VS = `#version 300 es
  out vec2 vScreen;
  void main() {
    vScreen = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
    gl_Position = vec4(vScreen, 0.0, 1.0);
  }`;

  const SKY_FS = `#version 300 es
  precision highp float;
  in vec2 vScreen;
  uniform samplerCube uSky;
  uniform mat4 uView;
  uniform vec2 uProjectionScale;
  out vec4 outColor;
  void main() {
    vec3 ray = transpose(mat3(uView)) * vec3(vScreen / uProjectionScale, -1.0);
    vec3 sky = texture(uSky, ray).rgb;
    outColor = vec4(sky * vec3(0.77, 0.81, 0.89), 1.0);
  }`;

  global.AP3_SHADERS = { PHONG_VS, PHONG_FS, PICK_VS, PICK_FS, DEPTH_VS, DEPTH_FS, SKY_VS, SKY_FS };
})(window);
