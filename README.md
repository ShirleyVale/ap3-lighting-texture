# AP3 · 光照与纹理场景

曹玥雯 · 软件241 · 2406100102

原生 WebGL 2.0 实现的光照与纹理场景：手写 Phong / Blinn–Phong 着色器（环境 / 漫反射 / 镜面三分量独立开关与调参）、木纹与石板位图纹理、砖墙凹凸（法线）贴图、立方体环境贴图反射、阴影贴图（两遍渲染 + 3×3 PCF）、颜色编码拾取与"选中即调参"，以及透明物体混合。

## 运行

公网地址：[https://shirleyvale.github.io/ap3-lighting-texture/](https://shirleyvale.github.io/ap3-lighting-texture/)

本地可直接用浏览器打开源码根目录的 `index.html`。也可以用 Node.js 启动静态服务器，无需安装依赖。在 `源码/` 目录执行：

```powershell
node scripts/serve.mjs dist 4183
```

然后浏览器打开 `http://127.0.0.1:4183/index.html`。

## 场景与光源

- **可拾取物体（8 个）**：木纹木箱（位图纹理）、反射球（立方体环境贴图）、哑光红球、蓝色立方体、绿色圆柱、玻璃球（透明混合）、平滑小方块（凹凸对照）、砖墙凹凸小方块（法线贴图）。庭院以低矮围墙围合，石板地面接收阴影。
- **物体细节**：木箱、蓝色立方体和两块法线对照样块采用轻微倒角，原有面 UV 沿用至边缘。红球、蓝色立方体与绿色圆柱的颜色略微降低饱和度，反射球的环境反射比例微调为 0.88，砖纹石样的法线图强化了砖边起伏。
- **方向光**：白色平行光，承担阴影投射；**点光源**：暖色点光，带距离衰减，不投射阴影。

## 交互操作说明

- **鼠标拖拽**：环绕场景旋转视角；**滚轮**：拉近 / 拉远。
- **单击物体**：颜色编码拾取。被选中物体以暖色发光高亮，右侧"选中物体材质"面板自动切换为该物体的环境色、漫反射色、镜面色、镜面强度、高光指数、反射率与不透明度，拖动控件即可实时改该物体的材质。
- **拖拽超过 5 像素**判定为视角旋转，不触发拾取；点击空白处取消选中。
- **参数面板**：
  - Phong 三分量勾选框：环境光 / 漫反射 / 镜面反射各自独立开关；环境光强度滑条。
  - **Blinn–Phong** 勾选框：在 Phong 反射向量高光与半程向量高光之间切换。勾选「并排比较两种高光模型」后，左右视图共用相机、灯光和材质，任一侧都可拾取。
  - 方向光强度、点光源强度滑条。
  - 阴影开关；阴影偏移 bias、正交范围、近 / 远裁剪面滑条（可观察漏光与锯齿变化）。
  - "重置视角"按钮恢复默认相机。

## Phong 三分量对比

四张截图同一相机、同一组场景参数，只切换三分量开关：

| 只开环境光 | 只开漫反射 |
|---|---|
| ![只开环境光](源码/screenshots/01-ambient-only.png) | ![只开漫反射](源码/screenshots/02-diffuse-only.png) |

| 只开镜面反射 | 三分量全开 |
|---|---|
| ![只开镜面反射](源码/screenshots/03-specular-only.png) | ![三分量全开](源码/screenshots/04-all-on.png) |

- **环境光**：`Ka · albedo · 环境光强度`，与入射方向无关，只提供平坦的基础亮度，没有明暗面和高光。
- **漫反射**：`albedo · max(N·L, 0) · 光强`，按表面法线与光线夹角衰减，呈现明确的受光面 / 背光面与投影。
- **镜面反射**：`Ks · 镜面强度 · max(R·V, 0)^shininess · 光强`，光源位于表面正侧且反射方向接近视线时出现高光斑；只开镜面时大部分表面为黑，仅残留高光与反射球的环境反射。
- 反射球的环境贴图反射是视线相关的采样结果，不经过 Phong 三分量加权，因此在只开镜面的图中仍然可见。

## 普通纹理与 UV 数据流

木箱使用 `js/textures.js` 中 Canvas 程序化生成的 256×256 木纹位图，地面使用同程序生成的石板棋盘位图，均经 `gl.texImage2D` 上传为 `TEXTURE_2D`；立方体六个面各自映射到一个 `[0,1]×[0,1]` 的 UV 正方形：

```text
            +y (顶面)
   -x (左面)  +z (前面)  +x (右面)  -z (背面)
            -y (底面)

每个面单独复制下图 UV：
 (0,1) ┌─────────┐ (1,1)
       │       ╱ │
       │     ╱   │
       │   ╱     │
 (0,0) └─────────┘ (1,0)
```

数据流如下：

```text
几何体数据 (geometry.js)
  ├─ position ─► VBO ─► aPosition ─► 模型/视图/投影变换 ─► gl_Position
  ├─ normal  ─► VBO ─► aNormal    ─► uNormalMatrix        ─► vNormal
  └─ uv(u,v) ─► VBO ─► aTexCoord ─► 光栅化插值            ─► vTexCoord
                                                                  │
                                                                  ▼
                                    uTexture（texImage2D 上传的木纹/石板位图）
                                                                  │
                                                                  ▼
                                       texture(uTexture, vTexCoord).rgb
                                                                  │
                                       uDiffuse × mix(白色, texColor, uUseTexture)
                                                                  ▼
                                                           片元 albedo
```

- UV 作为顶点属性随顶点进入 VBO，顶点着色器原样传给片元着色器，光栅化时在三角形内部做透视校正插值。
- 片元着色器用插值后的 `vTexCoord` 采样纹理，得到纹素颜色；纹理启用时，纹素颜色乘以材质漫反射色得到 albedo，参与后续 Phong 计算。
- 位图上传前开启 `UNPACK_FLIP_Y_WEBGL`：图片像素行从左上角开始，而纹理坐标原点在左下角，不翻转会上下颠倒。

## 凹凸（法线）贴图对比（选做 E1）

场景前排并排放置两个尺寸、朝向和基础材质相同的方块：左侧为平滑表面，右侧绑定砖墙切线空间法线贴图。

![凹凸贴图对比](源码/screenshots/05-bump-comparison.png)

- 法线贴图基色 `(128,128,255)` 对应切线空间法线 `+z`，砖面与灰缝处扰动 R / G 通道。
- 片元着色器用世界坐标和 UV 对屏幕坐标的导数恢复切线 T 与副切线 B，把贴图读出的扰动法线变换到世界空间：`N' = T·nx + B·ny + N·nz`，再用扰动后的法线参与光照。
- 对照可见：平滑方块受光均匀，砖墙方块在灰缝与砖面交界处出现明暗起伏，但几何顶点并没有真正位移——这是法线贴图（视觉凹凸）与位移贴图的区别。

## 立方体环境贴图

反射球绑定一张六面立方体纹理（`TEXTURE_CUBE_MAP`，六面同样由 Canvas 程序化生成：蓝天 / 地面与红、绿、黄、蓝参考板）。片元着色器由视线方向与法线计算反射向量 `reflect(-V, N)`，直接采样对应立方体面，再按反射率 `uReflectivity` 与光照结果混合。反射不依赖光源方向，只随视线与表面法线变化。

## 透明物体混合（选做 E2）

![透明玻璃球](源码/screenshots/07-transparent-glass.png)

玻璃球材质 `alpha = 0.32`，归入透明物体列表：先渲染全部不透明物体并写入深度，再按距相机由远到近排序透明物体，开启 `blendFunc(SRC_ALPHA, ONE_MINUS_SRC_ALPHA)` 混合并关闭深度写入，避免透明面之间的深度遮挡错误。玻璃球同时保留一定环境反射率，呈现半透反光质感。

## Blinn–Phong 高光（选做 E3）

![左侧 Phong，右侧 Blinn–Phong](源码/screenshots/06-blinn-phong.png)

面板勾选「并排比较两种高光模型」后，左侧采用经典 Phong，右侧采用 Blinn–Phong。后者的高光项使用半程向量 `H = normalize(L + V)`：

- 经典 Phong：`R = reflect(-L, N)`，高光 `pow(max(R·V, 0), shininess)`。
- Blinn–Phong：`H = normalize(L + V)`，高光 `pow(max(N·H, 0), shininess)`。

半程向量变化更平缓，相同高光指数下高光斑更宽、更柔和，也避免了反射向量在掠射角下的不稳定性。

## 阴影贴图：两遍渲染原理

**第一遍 · 深度通道（光源视角）**

1. 以方向光位置为视点构造观察矩阵 `lookAt(lightPos, 原点, 上方向)`，配合正交投影得到 `uLightMVP`。
2. 绑定阴影帧缓冲 FBO：颜色输出关闭（`drawBuffers(NONE)`），只挂载一张 `DEPTH_COMPONENT24` 深度纹理（2048×2048）。
3. 深度顶点着色器用 P_light × V_light × M_object 变换每个物体，再从光源方向渲染场景，片元深度写入深度纹理（阴影贴图），不写颜色。

**第二遍 · 主渲染（相机视角）**

1. 正常从相机渲染场景。片元世界坐标经同一个 `uLightMVP` 变换到光源裁剪空间，透视除法后映射回 `[0,1]` 采样阴影贴图，得到该光线方向上最近的可见深度。
2. 比较"当前片元深度 − bias"与贴图深度：当前片元更远则落在阴影中；`bias` 用于缓解深度量化和重采样引起的自阴影条纹。
3. 采样时在纹素邻域做 3×3 PCF 平均，柔化阴影边缘锯齿。

面板可调参数：阴影开关、bias、正交裁剪范围、近 / 远裁剪面。范围过小会裁丢物体，近远面设置不当会丢失深度精度，bias 过小容易出现自阴影条纹，过大时接触阴影偏离物体底部，出现漏光。

## 拾取实现

- **颜色编码**：每个可拾取物体分配整数 `id`，拾取着色器把 `(id/255, 0, 0)` 作为平面颜色写离屏 RGBA 帧缓冲；地面及围墙写黑色（id = 0）并参与深度测试。
- **取色还原**：单击时离屏渲染一遍场景，`readPixels` 读回点击位置像素，R 通道还原物体 id。取色前把 CSS 像素映射到实际绘图缓冲区，并在并排模式下沿用点击侧的视口和投影。
- **高亮与联动**：选中物体片元叠加暖色 `uEmissive` 发光；材质面板读取该物体的 `ambient / diffuse / specular / shininess / reflectivity / alpha`，控件输入直接写回对应材质。

## 文件结构

```text
源码/
  dist/
    Common/
      MV.js              矩阵、观察与投影函数（教材 MV.js 风格）
      initShaders.js     着色器编译 / 链接
      webgl-utils.js     WebGL 2.0 上下文与画布缩放
    js/
      config.js          场景物体、光源、阴影与材质集中配置
      geometry.js        平面 / 立方体（含倒角）/ 球 / 圆柱（位置、法线、UV、索引）
      textures.js        木纹、石板、砖墙法线贴图与环境贴图六面（Canvas 生成）
      trackball.js       四元数虚拟轨迹球
      shaders.js         Phong / Blinn–Phong、深度和拾取 GLSL
      ui.js              参数绑定、材质面板与选中状态显示
      app.js             场景渲染、阴影 FBO、拾取 FBO 与透明排序
    index.html
    style.css
  screenshots/           三分量对比图与扩展功能图
  scripts/
    serve.mjs             零依赖静态服务器
    render-screenshots.ps1 对比截图复现脚本
  tests/check.mjs        场景 / 光源 / 材质 / 几何体自动检查
index.html               GitHub Pages 入口（跳转 源码/dist/）
```

## 自检

```powershell
node tests/check.mjs
node --check dist/js/app.js
```

预期输出：`AP3 scene, lights, material and geometry checks: PASS`。

## 代码与素材来源

- 实现思路依据课程教材 Angel & Shreiner, *Interactive Computer Graphics*, 8th ed. 第 6–8 章（Phong / Blinn-Phong 模型、纹理映射、凹凸与环境反射、阴影贴图）。
- `Common/` 为本项目按教材 API 风格实现的最小工具集；其余 JavaScript、着色器、轨迹球、纹理与演示脚本均为本项目代码。
- 木纹、石板、砖墙法线贴图与环境贴图六面均由 Canvas 代码程序化生成，未依赖网络外链素材。
