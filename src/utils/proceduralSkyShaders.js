/**
 * @file 程序化全景天空着色器
 * @description 使用 GLSL 纯代码生成 360° 等距柱状全景环境（对应原 view-1 ~ view-16 效果），
 * 供编辑器背景模块与预览模板共用，不依赖任何图片资源。
 */

// 全屏面片顶点着色器
export const SKY_VERTEX_SHADER = `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// 公共噪声与全景工具函数
const COMMON_GLSL = `
#define PI 3.141592653589793
#define TAU 6.283185307179586

varying vec2 vUv;
uniform float uThumb;

// 全景图 uv -> 三维方向（与 three.js equirectUv 保持一致的映射）
vec3 equirectDir(vec2 uv) {
  float lon = (uv.x - 0.5) * TAU;
  float lat = (uv.y - 0.5) * PI;
  float cl = cos(lat);
  return vec3(cos(lon) * cl, sin(lat), sin(lon) * cl);
}

float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float hash31(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 hash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}

float vnoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(i);
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
    mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
    u.z
  );
}

float fbm2(vec2 p, int oct) {
  float amp = 0.5;
  float sum = 0.0;
  float norm = 0.0;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 7; i++) {
    if (i >= oct) break;
    sum += amp * vnoise2(p);
    norm += amp;
    p = rot * p * 2.03 + vec2(13.7, 7.3);
    amp *= 0.5;
  }
  return sum / norm;
}

float fbm3(vec3 p, int oct) {
  float amp = 0.5;
  float sum = 0.0;
  float norm = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= oct) break;
    sum += amp * vnoise3(p);
    norm += amp;
    p = p * 2.03 + vec3(11.3, 5.7, 9.1);
    amp *= 0.5;
  }
  return sum / norm;
}

float ridged2(vec2 p, int oct) {
  float amp = 0.5;
  float sum = 0.0;
  float norm = 0.0;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 6; i++) {
    if (i >= oct) break;
    float n = 1.0 - abs(vnoise2(p) * 2.0 - 1.0);
    sum += amp * n * n;
    norm += amp;
    p = rot * p * 2.07 + vec2(3.1, 8.7);
    amp *= 0.5;
  }
  return sum / norm;
}

// 垂直方向三段渐变
vec3 verticalGradient(float h, vec3 bottom, vec3 middle, vec3 top, float midPos) {
  float t = clamp(h, 0.0, 1.0);
  vec3 low = mix(bottom, middle, smoothstep(0.0, midPos, t));
  return mix(low, top, smoothstep(midPos, 1.0, t));
}

// 地平线雾化
vec3 horizonFog(vec3 col, float h, float amount, vec3 fogColor, float density) {
  float f = exp(-abs(h) * density) * amount;
  return mix(col, fogColor, clamp(f, 0.0, 1.0));
}

// 两方向球面夹角
float angularDist(vec3 a, vec3 b) {
  return acos(clamp(dot(a, b), -1.0, 1.0));
}

// 循环方位角上的无缝噪声
float periodicNoise(float lon, float freq, float seed) {
  return vnoise2(vec2(cos(lon), sin(lon)) * freq + seed);
}

float periodicFbm(float lon, float freq, float seed, int oct) {
  return fbm2(vec2(cos(lon), sin(lon)) * freq + seed, oct);
}

// 相对某方向的切平面局部坐标（用于圆环、灯饰等局部图案）
vec2 localTangent(vec3 d, vec3 center) {
  vec3 up = abs(center.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 right = normalize(cross(up, center));
  vec3 forward = cross(center, right);
  return vec2(dot(d, right), dot(d, forward)) / max(dot(d, center), 0.001);
}

// 星空
vec3 starField(vec3 d, float scale, float density) {
  vec3 p = d * scale;
  vec3 id = floor(p);
  vec3 f = fract(p);
  vec3 rnd = hash33(id);
  vec3 center = vec3(0.5) + (rnd - 0.5) * 0.55;
  float dist = length(f - center);
  float exists = step(1.0 - density, hash31(id + 17.31));
  float size = 0.10 + 0.15 * rnd.z;
  float s = smoothstep(size, 0.0, dist);
  s = pow(s, 2.0);
  vec3 tint = mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.92, 0.8), rnd.y);
  return tint * s * exists * (0.55 + rnd.x * 1.7);
}

// 缩略图输出：与渲染器 Reinhard(exposure=2) + sRGB 输出管线保持一致
vec3 thumbnailEncode(vec3 c) {
  c = max(c, 0.0) * 2.0;
  c = c / (1.0 + c);
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666667)) - 0.055;
  return mix(hi, lo, step(c, vec3(0.0031308)));
}
`;

/**
 * 全景场景列表（id 0~15 对应 view-1 ~ view-16）
 * 每个场景只描述 renderScene(vec3 dir) 的线性空间 HDR 颜色
 */
export const PROCEDURAL_SKY_SCENES = [
  {
    id: 0,
    key: "sunnyMeadow",
    name: "晴空原野",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 sunDir = normalize(vec3(0.26, 0.40, -0.88));

  // 天空渐变
  vec3 sky = verticalGradient(
    h,
    vec3(0.24, 0.4, 0.72),
    vec3(0.028, 0.11, 0.4),
    vec3(0.003, 0.018, 0.1),
    0.42
  );

  // 太阳散射
  float sunDot = max(dot(d, sunDir), 0.0);
  float ang = angularDist(d, sunDir);
  sky += vec3(0.13, 0.27, 0.55) * pow(sunDot, 5.0);
  sky += vec3(0.42, 0.68, 1.0) * pow(sunDot, 36.0) * 0.95;

  // 镜头弧光
  float ring = smoothstep(0.03, 0.0, abs(ang - 0.31));
  float ringMask = 0.25 + 0.75 * vnoise2(vec2(ang * 46.0, lon * 5.0));
  sky += vec3(0.45, 0.68, 1.0) * ring * ringMask * 0.22;
  float ring2 = smoothstep(0.018, 0.0, abs(ang - 0.52));
  sky += vec3(0.3, 0.5, 0.9) * ring2 * ringMask * 0.1;
  float streak = (1.0 - smoothstep(0.0, 0.012, abs(d.y - sunDir.y))) * smoothstep(0.68, 0.26, abs(d.x - sunDir.x));
  sky += vec3(0.55, 0.76, 1.0) * streak * 0.16;

  // 薄卷云
  float cl = fbm2(vec2(lon * 3.2, h * 9.0) + vec2(1.2, 0.3), 5);
  float wisps = smoothstep(0.58, 0.84, cl) * smoothstep(0.04, 0.2, h) * (1.0 - smoothstep(0.48, 0.82, h));
  sky = mix(sky, vec3(0.42, 0.58, 0.86), wisps * 0.38);

  // 太阳核心
  float disc = 1.0 - smoothstep(0.034, 0.058, ang);
  sky = mix(sky, vec3(9.0, 8.2, 6.8), disc);
  sky += vec3(1.5, 1.8, 2.2) * pow(sunDot, 180.0);

  vec3 col = sky;

  // 远山树线
  float treeLine = 0.008 + periodicFbm(lon, 2.4, 5.3, 5) * 0.055;
  float clump = periodicNoise(lon, 9.0, 2.1);
  treeLine += smoothstep(0.48, 0.78, clump) * 0.07;
  float treeMask = step(0.0, h) * (1.0 - smoothstep(treeLine * 0.66, treeLine, h));
  treeMask *= smoothstep(-0.25, 0.2, periodicNoise(lon, 1.7, 9.0) - 0.2);
  // 树冠起伏
  treeMask *= 0.75 + 0.25 * smoothstep(0.35, 0.75, periodicNoise(lon, 34.0, 3.0));

  // 草地
  if (h < 0.012) {
    float t = 1.0 / max(-h + 0.018, 0.018);
    vec2 g = d.xz * t;
    float n1 = fbm2(g * 1.5 + 3.0, 5);
    float n2 = fbm2(g * 6.5 + 11.0, 4);
    float fine = vnoise2(g * 26.0);
    vec3 grassA = vec3(0.022, 0.04, 0.008);
    vec3 grassB = vec3(0.11, 0.14, 0.022);
    vec3 grassC = vec3(0.24, 0.16, 0.035);
    vec3 ground = mix(grassA, grassB, smoothstep(0.32, 0.7, n1));
    ground = mix(ground, grassC, smoothstep(0.5, 0.8, n2) * 0.65);
    ground *= 0.66 + 0.62 * fine;

    // 泥土小路
    float pathCenter = 1.15 * sin(g.y * 0.72 + 0.6) + 0.8;
    float pathWidth = 0.42 + 0.1 * sin(g.y * 1.9);
    float path = 1.0 - smoothstep(pathWidth * 0.7, pathWidth, abs(g.x - pathCenter));
    vec3 pathCol = vec3(0.36, 0.23, 0.085) * (0.65 + 0.45 * fbm2(g * 4.5, 3));
    ground = mix(ground, pathCol, path * 0.92);

    // 前景草丛点缀
    float tuft = smoothstep(0.72, 0.9, vnoise2(g * 11.0 + 5.0));
    ground += vec3(0.07, 0.085, 0.02) * tuft * smoothstep(-0.55, -0.2, h);

    // 地平线日光泛光
    ground += vec3(0.16, 0.17, 0.07) * exp(-abs(h) * 15.0) * (0.4 + 0.6 * pow(sunDot, 2.0));
    ground = horizonFog(ground, h, 0.86, vec3(0.3, 0.46, 0.72), 12.0);
    col = ground;
  }

  // 树线剪影
  if (h >= -0.005) {
    vec3 treeCol = mix(vec3(0.008, 0.018, 0.01), vec3(0.2, 0.3, 0.46), 0.26 + 0.12 * h);
    col = mix(col, treeCol, treeMask * 0.95);
  }

  return col;
}
`
  },
  {
    id: 1,
    key: "sportsGym",
    name: "活力球馆",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 col = vec3(0.0);

  // 地板：蓝色外场 + 橙色木地板球场 + 白色球场线
  if (h < -0.02) {
    float t = 1.0 / max(-h, 0.03);
    vec2 p = d.xz * t * 1.15;
    float r = length(p - vec2(0.0, 0.12));
    vec3 blueFloor = mix(vec3(0.012, 0.05, 0.17), vec3(0.02, 0.09, 0.26), smoothstep(0.0, 0.6, fbm2(p * 2.2, 3)));
    // 中圈蓝色
    float woodMask = smoothstep(0.74, 0.82, r) * (1.0 - smoothstep(1.86, 1.98, r));
    vec3 woodFloor = vec3(0.44, 0.2, 0.04);
    woodFloor *= 0.84 + 0.16 * sin(p.x * 48.0 + sin(p.y * 2.4) * 1.2);
    woodFloor *= 0.82 + 0.3 * fbm2(p * 5.5, 3);
    vec3 floorCol = mix(blueFloor, woodFloor, woodMask);
    // 油漆线
    float lineW = 0.02 + 0.01 * smoothstep(0.0, 0.4, r);
    float line = 1.0 - smoothstep(lineW, lineW + 0.025, abs(r - 1.94));
    line = max(line, 1.0 - smoothstep(lineW, lineW + 0.025, abs(r - 0.78)));
    line = max(line, (1.0 - smoothstep(0.0, 0.018, abs(p.x))) * step(0.78, r) * step(r, 1.94));
    line = max(line, (1.0 - smoothstep(0.0, 0.018, abs(p.y - 0.12))) * step(0.78, r) * step(r, 1.94));
    // 三分线弧
    line = max(line, (1.0 - smoothstep(0.0, 0.02, abs(r - 1.34))) * step(0.55, abs(p.y - 0.12)) * 0.85);
    floorCol = mix(floorCol, vec3(0.72, 0.74, 0.76), line * 0.78);

    // 顶灯在地板上的柔和高光
    float sheen = pow(max(dot(normalize(d), normalize(vec3(0.0, 1.0, 0.45))), 0.0), 6.0);
    floorCol += vec3(0.1, 0.075, 0.04) * sheen * (0.4 + 0.6 * fbm2(vec2(p.x * 1.5, p.y * 4.0), 3));
    floorCol *= 0.7 + 0.3 * smoothstep(0.0, -0.55, h);
    col = horizonFog(floorCol, h, 0.22, vec3(0.12, 0.17, 0.26), 9.0);
  }

  // 墙面：青色墙板 + 整排明亮高窗
  if (h >= -0.02 && h < 0.32) {
    float u = (lon / TAU) * 12.0;
    float cell = floor(u);
    float f = fract(u);
    vec3 wallCol = mix(vec3(0.022, 0.11, 0.125), vec3(0.045, 0.19, 0.2), smoothstep(0.0, 0.25, h));
    wallCol *= 0.84 + 0.26 * periodicNoise(lon, 7.0, 3.0);
    // 蓝色护墙板
    float wainscot = 1.0 - smoothstep(0.005, 0.05, h);
    wallCol = mix(wallCol, vec3(0.015, 0.06, 0.18), wainscot);
    // 墙板分缝
    wallCol *= 0.78 + 0.22 * smoothstep(0.0, 0.1, abs(f - 0.5));
    // 窗框范围
    float winH = smoothstep(0.02, 0.035, h) * (1.0 - smoothstep(0.225, 0.25, h));
    float winW = smoothstep(0.1, 0.14, f) * (1.0 - smoothstep(0.86, 0.9, f));
    float win = winH * winW;
    // 窗棂
    float mullV = max(1.0 - smoothstep(0.006, 0.014, abs(f - 0.5)), max(1.0 - smoothstep(0.005, 0.012, abs(f - 0.29)), 1.0 - smoothstep(0.005, 0.012, abs(f - 0.71))));
    float mullH = 1.0 - smoothstep(0.005, 0.012, abs(h - 0.135));
    float mull = max(mullV, mullH);
    // 窗外亮光
    vec3 winCol = mix(vec3(1.55, 1.58, 1.62), vec3(1.15, 1.32, 1.42), smoothstep(0.02, 0.25, h));
    winCol *= 0.88 + 0.16 * vnoise2(vec2(f * 8.0 + cell, h * 16.0));
    // 窗框边
    float frame = winH * smoothstep(0.07, 0.1, f) * (1.0 - smoothstep(0.9, 0.93, f)) * (1.0 - win);
    col = horizonFog(wallCol, h, 0.12, vec3(0.15, 0.2, 0.27), 7.0);
    col = mix(col, vec3(0.015, 0.07, 0.08), frame);
    col = mix(col, winCol, win * (1.0 - mull * 0.88));
    // 墙顶深色压条
    float topTrim = 1.0 - smoothstep(0.0, 0.016, abs(h - 0.285));
    col = mix(col, vec3(0.02, 0.085, 0.1), topTrim * 0.85);
    // 墙面上下衔接暗部
    col *= 0.72 + 0.28 * smoothstep(0.32, 0.24, h);
    col *= 0.78 + 0.22 * smoothstep(-0.02, 0.04, h);
  }

  // 顶棚：米白色弧形穹顶 + 拱形采光带
  if (h >= 0.32) {
    float v = (h - 0.32) / 0.68;
    float u = (lon / TAU) * 12.0;
    float f = fract(u);
    float bayCenter = abs(f - 0.5);
    vec3 ceilCol = mix(vec3(0.52, 0.43, 0.3), vec3(0.88, 0.76, 0.56), smoothstep(0.0, 0.72, v));
    // 弧形面板体积感
    ceilCol *= 0.7 + 0.42 * smoothstep(0.5, 0.06, bayCenter);
    ceilCol *= 0.86 + 0.2 * vnoise2(vec2(lon * 5.0, v * 4.0));
    // 纵向拱肋
    float rib = 1.0 - smoothstep(0.025, 0.08, min(f, 1.0 - f));
    ceilCol = mix(ceilCol, vec3(0.2, 0.145, 0.085), rib * 0.9);
    // 弧形采光天窗带（每个开间一条）
    float skyBand = smoothstep(0.16, 0.24, f) * (1.0 - smoothstep(0.76, 0.84, f));
    float skyV = 1.0 - smoothstep(0.0, 0.11, abs(v - 0.34));
    float skyBright = skyBand * skyV;
    ceilCol = mix(ceilCol, vec3(1.35, 1.26, 1.02), skyBright * 0.85);
    // 环向浅拱线
    float ringArc = 1.0 - smoothstep(0.0, 0.022, abs(v - 0.58 - 0.1 * cos((f - 0.5) * PI)));
    ceilCol = mix(ceilCol, vec3(0.92, 0.8, 0.6), ringArc * 0.4);
    // 顶部收口
    ceilCol += vec3(0.55, 0.42, 0.24) * smoothstep(0.55, 0.95, v) * 0.5;
    // 顶部暖光槽
    float cove = (1.0 - smoothstep(0.0, 0.05, min(f, 1.0 - f))) * smoothstep(0.08, 0.22, v) * (1.0 - smoothstep(0.55, 0.8, v));
    ceilCol += vec3(0.45, 0.3, 0.14) * cove * 0.6;
    col = ceilCol;
  }

  // 顶棚筒灯光斑
  for (int i = 0; i < 12; i++) {
    float a = (float(i) + 0.5) / 12.0 * TAU;
    vec3 ld = vec3(cos(a) * 0.86, 0.5, sin(a) * 0.86);
    float dd = max(dot(d, ld), 0.0);
    col += vec3(1.7, 1.4, 0.95) * pow(dd, 480.0);
    col += vec3(0.2, 0.15, 0.085) * pow(dd, 20.0);
  }

  return col;
}
`
  },
  {
    id: 2,
    key: "sunsetCloudSea",
    name: "暮光云海",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 sunDir = normalize(vec3(0.02, 0.055, -1.0));

  // 天空：靛紫到粉白
  vec3 sky = verticalGradient(
    h,
    vec3(0.52, 0.44, 0.66),
    vec3(0.2, 0.19, 0.48),
    vec3(0.055, 0.06, 0.22),
    0.42
  );

  float sunDot = max(dot(d, sunDir), 0.0);
  float ang = angularDist(d, sunDir);
  sky += vec3(0.64, 0.52, 0.72) * pow(sunDot, 4.0) * 0.9;
  sky += vec3(0.85, 0.78, 0.9) * pow(sunDot, 18.0) * 0.8;

  // 云雾层（高空拉丝云）
  vec2 cp = vec2(lon * 2.4, h * 5.2) + vec2(3.1, 0.4);
  float warp = fbm2(cp * 1.3 + 4.0, 4);
  float cloud = fbm2(cp + vec2(warp * 1.6, warp * 0.8), 5);
  float cloudMask = smoothstep(0.44, 0.74, cloud) * smoothstep(-0.02, 0.16, h);
  vec3 cloudShadow = vec3(0.16, 0.15, 0.34);
  vec3 cloudLit = vec3(0.86, 0.72, 0.88);
  float lit = smoothstep(0.35, 0.9, fbm2(cp * 1.8 + vec2(warp * 2.4, 1.0), 4) + sunDot * 0.35);
  vec3 cloudCol = mix(cloudShadow, cloudLit, lit);
  sky = mix(sky, cloudCol, cloudMask * 0.78);

  // 太阳：大光球 + 光晕
  float disc = 1.0 - smoothstep(0.052, 0.085, ang);
  sky = mix(sky, vec3(7.0, 6.2, 6.4), disc);
  sky += vec3(1.9, 1.5, 1.8) * pow(sunDot, 80.0) * 0.9;

  vec3 col = sky;

  // 水面
  if (h < 0.004) {
    float t = 1.0 / max(-h, 0.035);
    vec2 p = d.xz * t;
    float ripple = fbm2(vec2(p.x * 3.0, p.y * 14.0), 4);
    float glint = fbm2(vec2(p.x * 11.0, p.y * 46.0) + ripple * 2.0, 3);

    // 天空倒影底色
    vec3 water = mix(vec3(0.26, 0.21, 0.42), vec3(0.03, 0.032, 0.12), smoothstep(0.0, -0.32, h));
    water = mix(water, vec3(0.18, 0.15, 0.35), smoothstep(0.38, 0.72, ripple) * 0.5);

    // 太阳倒影光柱
    float colWidth = 0.022 + 0.075 * smoothstep(0.0, -0.4, h);
    float sunColumn = exp(-pow(abs(d.x) / colWidth, 1.7));
    float shimmer = smoothstep(0.25, 0.85, glint + 0.25 * ripple);
    float fade = exp(-max(-h, 0.0) * 4.6);
    water += vec3(1.9, 1.55, 1.85) * sunColumn * (0.35 + 0.95 * shimmer) * (0.3 + 1.9 * fade);
    water += vec3(0.5, 0.4, 0.68) * pow(max(sunDot, 0.0), 3.0) * 0.4 * fade;

    // 地平线亮带
    water += vec3(0.4, 0.33, 0.56) * exp(-abs(h) * 42.0);
    water = horizonFog(water, h, 0.42, vec3(0.56, 0.5, 0.72), 14.0);
    col = water;
  } else if (h < 0.02) {
    col = mix(col, vec3(0.68, 0.62, 0.82), exp(-h * 60.0) * 0.55);
  }

  return col;
}
`
  },
  {
    id: 3,
    key: "glassConservatory",
    name: "穹顶温室",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 col = vec3(0.0);

  // 蓝色镜面地砖：方砖网格 + 天窗倒影 + 波光
  if (h < -0.13) {
    float t = 1.0 / max(-h, 0.045);
    vec2 p = d.xz * t * 1.05;
    float depth = -h - 0.13;
    vec3 floorCol = mix(vec3(0.012, 0.04, 0.21), vec3(0.022, 0.075, 0.32), smoothstep(0.0, 0.45, depth));
    floorCol *= 0.78 + 0.4 * fbm2(p * 2.2, 4);
    // 地砖方缝（带透视）
    vec2 tp = p * 1.35 + vec2(0.5, 0.5);
    vec2 tf = abs(fract(tp) - 0.5);
    float tileEdge = 1.0 - smoothstep(0.0, 0.045, 0.5 - max(tf.x, tf.y));
    floorCol *= 1.0 - tileEdge * 0.55;
    float tileVar = hash21(floor(tp));
    floorCol *= 0.8 + 0.34 * tileVar;
    // 坡面砖缝高光
    floorCol += vec3(0.08, 0.2, 0.42) * (1.0 - tileEdge) * 0.4;

    // 天窗倒影：对应上层 16 跨开口的竖向光带
    float u = lon / TAU * 16.0;
    float f = fract(u + 0.03 * sin(p.y * 1.4));
    float bay = smoothstep(0.2, 0.25, f) * (1.0 - smoothstep(0.75, 0.8, f));
    float bayEdge = bay * (1.0 - bay) * 4.0;
    float bandFade = exp(-depth * 2.2);
    floorCol += vec3(0.5, 0.72, 0.95) * bay * bandFade * (0.3 + 0.3 * fbm2(vec2(p.x * 3.0, p.y * 0.9), 3)) * 0.85;
    floorCol += vec3(0.75, 0.95, 1.1) * bayEdge * bandFade * 0.28;
    // 倒影里的拱顶暖色边
    float warmEdge = smoothstep(0.12, 0.18, f) * (1.0 - smoothstep(0.2, 0.26, f)) + smoothstep(0.74, 0.8, f) * (1.0 - smoothstep(0.82, 0.88, f));
    floorCol += vec3(0.65, 0.45, 0.2) * warmEdge * exp(-depth * 3.0) * 0.7;
    // 倒影中的环形拱肋弧线
    float arcR = length(vec2((f - 0.5) * 2.4, -h - 0.75));
    float arc = 1.0 - smoothstep(0.0, 0.06, abs(arcR - 0.55));
    floorCol += vec3(0.16, 0.28, 0.5) * arc * bay * bandFade * 0.55;

    // 前景柔光水波
    float ripple = smoothstep(0.55, 0.82, fbm2(vec2(p.x * 1.2, p.y * 5.5) + 4.0, 3));
    floorCol += vec3(0.1, 0.2, 0.45) * ripple * 0.35;
    // 中央天光高光
    float glow = pow(max(dot(normalize(d), normalize(vec3(0.06, -0.2, -0.98))), 0.0), 6.0);
    floorCol += vec3(0.3, 0.44, 0.78) * glow * 0.75;

    floorCol *= 0.58 + 0.42 * smoothstep(0.0, -0.55, h) * 0.6 + 0.2;
    col = horizonFog(floorCol, h, 0.34, vec3(0.12, 0.18, 0.36), 11.0);
  }

  // 中层：温室绿植、暖色结构与明亮开口
  if (h >= -0.13 && h < 0.22) {
    float u = lon / TAU * 16.0;
    float f = fract(u);
    float cell = floor(u);
    // 暖色墙面基底
    vec3 mid = mix(vec3(0.3, 0.21, 0.12), vec3(0.68, 0.53, 0.33), smoothstep(-0.13, 0.16, h));
    mid *= 0.82 + 0.3 * periodicNoise(lon, 5.0, 2.0);
    // 明亮玻璃开口
    float archTop = 0.15 - 0.05 * pow(abs(f - 0.5) * 2.0, 2.0);
    float open = smoothstep(0.16, 0.2, f) * (1.0 - smoothstep(0.8, 0.84, f)) * smoothstep(0.03, 0.05, h) * (1.0 - smoothstep(archTop - 0.01, archTop, h));
    vec3 openCol = mix(vec3(0.86, 0.99, 0.94), vec3(1.32, 1.42, 1.34), smoothstep(0.01, 0.14, h));
    float openMull = max(1.0 - smoothstep(0.006, 0.014, abs(f - 0.5)), 1.0 - smoothstep(0.005, 0.012, abs(h - 0.09)));
    mid = mix(mid, openCol, open * (1.0 - openMull * 0.8));
    // 深色结构柱
    float pillar = 1.0 - smoothstep(0.03, 0.075, min(f, 1.0 - f));
    mid = mix(mid, vec3(0.11, 0.075, 0.045), pillar * 0.88);
    // 开口下沿的暖色窗台
    float sill = 1.0 - smoothstep(0.008, 0.02, abs(h - 0.032));
    mid = mix(mid, vec3(0.3, 0.21, 0.11), sill * 0.55);

    // 绿植团块（占据中下层，形成茂密植被带）
    float leaves = fbm2(vec2(lon * 4.2, h * 17.0) + 2.0, 5);
    float leaves2 = fbm2(vec2(lon * 9.5, h * 30.0) + 7.0, 4);
    float leafMask = smoothstep(0.4, 0.56, leaves + (leaves2 - 0.5) * 0.26) * smoothstep(0.09, -0.01, h) * smoothstep(-0.14, -0.075, h);
    // 个别高大植株向上生长
    float tall = smoothstep(0.58, 0.66, periodicFbm(lon, 8.0, 3.0, 3)) * smoothstep(0.12, -0.03, h);
    leafMask = max(leafMask, tall * smoothstep(0.38, 0.64, leaves + (leaves2 - 0.5) * 0.3) * smoothstep(-0.14, -0.06, h));
    vec3 leafCol = mix(vec3(0.012, 0.055, 0.018), vec3(0.12, 0.3, 0.06), smoothstep(0.38, 0.74, leaves2));
    leafCol += vec3(0.3, 0.32, 0.07) * smoothstep(0.6, 0.84, leaves2) * 0.55;
    leafCol *= 0.55 + 0.62 * smoothstep(-0.145, 0.06, h);
    mid = mix(mid, leafCol, leafMask * 0.96);

    // 花丛暖色点缀
    float flower = smoothstep(0.72, 0.86, fbm2(vec2(lon * 13.0, h * 36.0) + 11.0, 3));
    mid = mix(mid, vec3(0.72, 0.25, 0.1), flower * leafMask * 0.8);
    // 中段暖光带
    mid += vec3(0.22, 0.16, 0.08) * exp(-pow((h - 0.04) / 0.09, 2.0)) * 0.4;

    // 近景大型盆栽剪影（前左、前右）
    for (int i = 0; i < 2; i++) {
      float a = -PI * 0.5 + (i == 0 ? -0.72 : 0.74);
      vec3 pd = vec3(cos(a), 0.0, sin(a));
      vec2 lp = localTangent(d, pd);
      float r = length((lp - vec2(0.0, -0.2)) * vec2(1.0, 0.95));
      float blobN = fbm2(lp * 9.0 + float(i) * 4.0, 4);
      float pot = 1.0 - smoothstep(0.17, 0.26, r + (blobN - 0.5) * 0.14);
      float potBase = step(lp.y, -0.36) * (1.0 - smoothstep(0.18, 0.26, abs(lp.x + (i == 0 ? 0.08 : -0.08)))) * step(-0.5, lp.y);
      float fine = fbm2(lp * 22.0 + 3.0, 3);
      vec3 potLeaf = mix(vec3(0.01, 0.045, 0.014), vec3(0.13, 0.29, 0.065), smoothstep(0.35, 0.78, fine));
      potLeaf += vec3(0.26, 0.28, 0.07) * smoothstep(0.7, 0.9, fine) * 0.55;
      mid = mix(mid, vec3(0.11, 0.062, 0.032), potBase * 0.9);
      mid = mix(mid, potLeaf, pot * smoothstep(0.3, 0.56, blobN) * 0.96);
    }

    col = mid;
  }

  // 上层：暖白玻璃穹顶 + 放射弯曲拱肋
  if (h >= 0.22) {
    float v = (h - 0.22) / 0.78;
    float u = lon / TAU * 16.0;
    // 拱肋随高度轻微弯曲，更接近穹顶结构
    float uw = u + 0.22 * sin(v * PI * 0.9) * sin((floor(u) + 0.5) * 0.9);
    float f = fract(uw);
    float cell = floor(uw);
    float center = abs(f - 0.5);

    // 玻璃面板：暖白 ↔ 透明天青
    float panel = 0.76 + 0.34 * hash11(cell * 3.71 + 1.3);
    float skyMix = smoothstep(0.3, 0.85, vnoise2(vec2(lon * 4.5, v * 6.0) + 4.0));
    vec3 dome = mix(vec3(0.86, 0.68, 0.42), vec3(1.02, 0.9, 0.66), smoothstep(0.0, 0.6, v)) * panel;
    dome = mix(dome, vec3(0.92, 1.06, 1.08), skyMix * 0.5);
    // 面板内部细分格
    float subLine = max(1.0 - smoothstep(0.006, 0.016, abs(f - 0.5)), 1.0 - smoothstep(0.005, 0.014, abs(v - 0.5 - 0.12 * sin(f * TAU))));
    dome = mix(dome, vec3(0.42, 0.28, 0.14), subLine * 0.35);

    // 主拱肋
    float rib = 1.0 - smoothstep(0.045, 0.11, min(f, 1.0 - f));
    dome = mix(dome, vec3(0.13, 0.08, 0.04), rib * 0.95);
    // 环向肋
    float ring = 1.0 - smoothstep(0.0, 0.03, abs(v - 0.36 - 0.05 * cos(f * TAU)));
    dome = mix(dome, vec3(0.22, 0.14, 0.07), ring * 0.72);
    float ring2 = 1.0 - smoothstep(0.0, 0.032, abs(v - 0.72));
    dome = mix(dome, vec3(0.26, 0.17, 0.09), ring2 * 0.6);
    // 顶部采光高光
    dome += vec3(0.55, 0.45, 0.28) * pow(max(h, 0.0), 5.0) * 0.65;
    // 靠近檐口的暖色灯带
    dome += vec3(0.42, 0.3, 0.14) * exp(-v * 9.0) * 0.45;
    col = dome;
  }

  // 穹顶透光暖色光斑
  for (int i = 0; i < 8; i++) {
    float a = (float(i) + 0.5) / 8.0 * TAU;
    vec3 ld = vec3(cos(a) * 0.6, 0.78, sin(a) * 0.6);
    float dd = max(dot(d, ld), 0.0);
    col += vec3(0.8, 0.64, 0.4) * pow(dd, 12.0) * 0.5;
  }

  // 前方天光泛白
  col += vec3(0.45, 0.38, 0.26) * pow(max(dot(d, normalize(vec3(0.05, 0.32, -0.95))), 0.0), 6.0) * 0.5;
  // 整体柔光雾化
  col = mix(col, vec3(0.8, 0.66, 0.45), 0.055);
  // 上下接缝柔化
  col *= 0.9 + 0.1 * smoothstep(0.0, 0.045, abs(h + 0.13));
  col *= 0.92 + 0.08 * smoothstep(0.0, 0.045, abs(h - 0.22));
  return col;
}
`
  },
  {
    id: 4,
    key: "modernLivingRoom",
    name: "轻奢客厅",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 col = vec3(0.0);

  // 地面：白色大理石 + 灰纹 + 地毯 + 柔光反射
  if (h < -0.045) {
    float t = 1.0 / max(-h, 0.03);
    vec2 p = d.xz * t * 1.1;
    vec3 marble = mix(vec3(0.5, 0.47, 0.42), vec3(0.7, 0.66, 0.59), smoothstep(0.2, 0.8, fbm2(p * 0.8 + 5.0, 3)));
    float vein = ridged2(p * 1.7 + fbm2(p * 1.3, 3) * 1.5, 4);
    marble = mix(marble, vec3(0.3, 0.28, 0.26), smoothstep(0.62, 0.88, vein) * 0.75);
    // 大理石拼缝
    vec2 tf = abs(fract(p * 0.7) - 0.5);
    marble *= 0.88 + 0.12 * (1.0 - smoothstep(0.46, 0.5, max(tf.x, tf.y)));
    // 窗光与吊灯的柔光反射
    float sheen = pow(max(dot(normalize(d), normalize(vec3(0.05, 0.42, 0.9))), 0.0), 4.0);
    marble += vec3(0.3, 0.26, 0.2) * sheen * (0.55 + 0.45 * fbm2(vec2(p.x * 2.5, p.y * 1.2), 3));
    // 米色编织地毯
    float rugR = length(p * vec2(1.0, 1.2) - vec2(0.0, 0.16));
    float rug = 1.0 - smoothstep(0.84, 0.9, rugR);
    vec3 rugCol = mix(vec3(0.24, 0.21, 0.16), vec3(0.42, 0.36, 0.27), fbm2(p * 5.0, 3));
    rugCol *= 0.88 + 0.18 * sin(p.x * 38.0 + p.y * 15.0);
    float rugBorder = smoothstep(0.74, 0.78, rugR) * (1.0 - smoothstep(0.81, 0.84, rugR));
    rugCol = mix(rugCol, vec3(0.16, 0.14, 0.11), rugBorder * 0.7);
    marble = mix(marble, rugCol, rug * 0.9);
    marble *= 0.68 + 0.32 * smoothstep(0.0, -0.55, h);
    col = horizonFog(marble, h, 0.2, vec3(0.34, 0.29, 0.22), 10.0);
  }

  // 墙面：暖米色护墙板 + 胡桃木饰面 + 纱帘大窗
  if (h >= -0.045 && h < 0.32) {
    float u = lon / TAU * 10.0;
    float cell = floor(u);
    float f = fract(u);
    bool woodBay = hash11(cell * 4.13 + 0.7) > 0.62;
    bool windowBay = !woodBay && hash11(cell * 9.31 + 3.2) > 0.32;

    vec3 wall = mix(vec3(0.32, 0.26, 0.19), vec3(0.42, 0.34, 0.25), smoothstep(-0.045, 0.3, h));
    wall *= 0.84 + 0.24 * periodicNoise(lon, 4.0, 1.5);
    // 胡桃木饰面
    vec3 wood = vec3(0.13, 0.068, 0.03) * (0.78 + 0.42 * periodicNoise(lon, 30.0, 2.0));
    // 护墙板线脚与踢脚
    float molding = 1.0 - smoothstep(0.0, 0.012, abs(h - 0.03));
    wall = mix(wall, vec3(0.52, 0.44, 0.33), molding * 0.75);

    if (woodBay) {
      wall = mix(wall, wood, smoothstep(0.0, 0.12, abs(f - 0.5)) * 0.94);
      // 木饰面中缝
      float slat = 1.0 - smoothstep(0.0, 0.025, abs(fract(f * 12.0) - 0.5) - 0.46);
      wall *= 0.82 + 0.18 * slat;
    }
    if (windowBay) {
      float winH = smoothstep(0.045, 0.07, h) * (1.0 - smoothstep(0.26, 0.285, h));
      float winW = smoothstep(0.14, 0.2, f) * (1.0 - smoothstep(0.8, 0.86, f));
      float curtain = 0.76 + 0.24 * sin(f * 150.0 + h * 10.0);
      vec3 winCol = mix(vec3(1.0, 0.94, 0.8), vec3(1.38, 1.28, 1.06), smoothstep(0.05, 0.27, h)) * curtain;
      float mullV = 1.0 - smoothstep(0.006, 0.016, abs(f - 0.5));
      float mullH = 1.0 - smoothstep(0.005, 0.014, abs(h - 0.155));
      wall = mix(wall, vec3(0.16, 0.11, 0.07), winH * smoothstep(0.1, 0.14, f) * (1.0 - smoothstep(0.86, 0.9, f)) * (1.0 - winW) * 0.9);
      wall = mix(wall, winCol, winH * winW * (1.0 - max(mullV, mullH) * 0.85));
    }
    // 挂画
    if (!windowBay) {
      float artFrame = smoothstep(0.24, 0.27, f) * (1.0 - smoothstep(0.73, 0.76, f)) * smoothstep(0.1, 0.12, h) * (1.0 - smoothstep(0.24, 0.26, h));
      float artInner = smoothstep(0.28, 0.3, f) * (1.0 - smoothstep(0.7, 0.72, f)) * smoothstep(0.125, 0.14, h) * (1.0 - smoothstep(0.22, 0.235, h));
      vec3 artCol = mix(vec3(0.08, 0.1, 0.11), vec3(0.45, 0.36, 0.22), hash11(cell * 5.5 + 0.3));
      artCol = mix(artCol, vec3(0.5, 0.42, 0.3), smoothstep(0.55, 0.8, fbm2(vec2(f * 8.0, h * 20.0) + cell, 3)) * 0.5);
      wall = mix(wall, vec3(0.07, 0.05, 0.035), artFrame * 0.85);
      wall = mix(wall, artCol, artInner * 0.82);
    }
    // 顶部灯槽暗线
    wall *= 0.72 + 0.28 * smoothstep(0.32, 0.25, h);
    col = horizonFog(wall, h, 0.1, vec3(0.34, 0.28, 0.2), 7.0);

    // 家具剪影：青绿丝绒单椅 + 边几
    for (int i = 0; i < 4; i++) {
      float a = (float(i) + 0.5) / 4.0 * TAU + 0.4;
      vec3 fd = normalize(vec3(cos(a), 0.0, sin(a)));
      vec2 lp = localTangent(d, fd);
      vec2 q = (lp - vec2(0.0, 0.015)) / vec2(0.19, 0.15);
      float chairShape = pow(abs(q.x), 2.6) + pow(abs(q.y), 2.4);
      float chair = 1.0 - smoothstep(0.88, 1.0, chairShape);
      // 椅背高光与坐垫
      float shade = 0.55 + 0.5 * smoothstep(-0.05, 0.12, lp.y) - 0.25 * smoothstep(0.4, 0.9, abs(lp.x));
      vec3 chairCol = vec3(0.022, 0.1, 0.105) * shade;
      chairCol += vec3(0.05, 0.13, 0.13) * smoothstep(0.55, 0.95, q.y + q.x * 0.3) * 0.7;
      // 椅腿
      float legs = step(0.12, abs(lp.x)) * step(abs(lp.x), 0.17) * step(-0.12, lp.y) * step(lp.y, 0.0);
      col = mix(col, vec3(0.035, 0.022, 0.012), legs * 0.9);
      col = mix(col, chairCol, chair);
    }
  }

  // 顶棚：暖白吊顶 + 回字形灯槽 + 筒灯
  if (h >= 0.32) {
    float v = (h - 0.32) / 0.68;
    vec3 ceilCol = mix(vec3(0.44, 0.37, 0.27), vec3(0.66, 0.56, 0.42), smoothstep(0.0, 0.75, v));
    ceilCol *= 0.88 + 0.18 * fbm2(vec2(lon * 3.0, v * 3.0), 3);
    // 回字形吊顶叠级
    float inner = smoothstep(0.08, 0.1, v) * (1.0 - smoothstep(0.72, 0.78, v));
    ceilCol *= 1.0 - inner * 0.12;
    float coveEdge = 1.0 - smoothstep(0.0, 0.022, abs(v - 0.11));
    ceilCol += vec3(0.5, 0.38, 0.2) * coveEdge * 0.85;
    // 筒灯环
    float u = lon / TAU * 16.0;
    float f = fract(u);
    float spot = smoothstep(0.16, 0.04, abs(f - 0.5)) * (1.0 - smoothstep(0.0, 0.055, abs(v - 0.3)));
    ceilCol += vec3(2.0, 1.62, 1.0) * spot;
    col = ceilCol;
  }

  // 环形吊灯（前上方）
  vec3 lampDir = normalize(vec3(0.0, 0.8, -0.6));
  float lampFace = dot(d, lampDir);
  if (lampFace > 0.3) {
    vec2 lp = localTangent(d, lampDir);
    float r = length(lp);
    float ang = atan(lp.y, lp.x);
    float ring = 1.0 - smoothstep(0.01, 0.026, abs(r - 0.17));
    float ring2 = 1.0 - smoothstep(0.008, 0.02, abs(r - 0.105));
    float band = 0.55 + 0.45 * sin(ang * 20.0);
    // 环形灯上的点状灯珠
    float beads = smoothstep(0.55, 0.95, sin(ang * 30.0)) * ring;
    float glow = exp(-r * 4.2) * 0.42 + exp(-r * 11.0) * 0.55;
    float face = smoothstep(0.3, 0.5, lampFace);
    col += vec3(1.6, 1.15, 0.62) * (ring * band * 2.1 + ring2 * band * 1.5 + beads * 3.0) * face;
    col += vec3(0.42, 0.3, 0.15) * glow * face;
  }

  // 整体暖调柔光
  col = mix(col, vec3(0.42, 0.34, 0.24), 0.045);
  return col;
}
`
  },
  {
    id: 5,
    key: "snowyNightForest",
    name: "雪夜松林",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 moonDir = normalize(vec3(0.12, 0.32, -0.94));

  // 夜空
  vec3 sky = verticalGradient(
    h,
    vec3(0.055, 0.1, 0.3),
    vec3(0.013, 0.032, 0.13),
    vec3(0.003, 0.008, 0.045),
    0.4
  );
  // 月亮光晕
  float moonDot = max(dot(d, moonDir), 0.0);
  sky += vec3(0.14, 0.26, 0.58) * pow(moonDot, 7.0) * 0.85;
  sky += vec3(0.3, 0.5, 0.9) * pow(moonDot, 38.0) * 0.65;

  // 星星（避开月光区域）
  vec3 stars = starField(d, 120.0, 0.6) * smoothstep(0.03, 0.24, h) * (1.0 - pow(moonDot, 3.0) * 0.8);
  sky += stars * vec3(0.68, 0.8, 1.0) * 1.35;

  vec3 col = sky;

  // 雪地
  if (h < 0.015) {
    float t = 1.0 / max(-h + 0.02, 0.02);
    vec2 g = d.xz * t;
    float drift = fbm2(g * 1.7 + 4.0, 5);
    float fine = vnoise2(g * 16.0) * 0.5 + vnoise2(g * 42.0) * 0.5;
    vec3 snowDark = vec3(0.022, 0.04, 0.095);
    vec3 snowLit = vec3(0.2, 0.3, 0.54);
    vec3 snow = mix(snowDark, snowLit, smoothstep(0.3, 0.72, drift) * 0.72 + 0.14);
    // 月光在前方雪面形成亮带
    snow += vec3(0.2, 0.3, 0.55) * pow(moonDot, 3.0) * 0.42;
    snow += vec3(0.08, 0.12, 0.22) * fine * 0.55;
    // 雪堆起伏阴影
    float shadows = fbm2(g * 0.85 + 9.0, 4);
    snow *= 0.66 + 0.44 * smoothstep(0.35, 0.65, shadows);
    snow = horizonFog(snow, h, 0.88, vec3(0.06, 0.1, 0.24), 12.0);
    col = snow;
    // 雪面闪光
    col += vec3(0.6, 0.78, 1.0) * pow(fine, 7.0) * 0.35 * smoothstep(-0.5, -0.05, h);
  } else if (h < 0.04) {
    col = mix(col, vec3(0.08, 0.13, 0.3), exp(-h * 50.0) * 0.55);
  }

  // 三层松林剪影（由远及近，逐渐高大）
  for (int layer = 0; layer < 3; layer++) {
    float fl = float(layer);
    float treeCount = 22.0 - fl * 5.0;
    float cellW = TAU / treeCount;
    float shifted = lon + fl * 1.9;
    float cell = floor(shifted / cellW);
    float f = fract(shifted / cellW) - 0.5;
    float rnd = hash11(cell * 7.13 + fl * 31.7 + 3.0);
    float rnd2 = hash11(cell * 3.91 + fl * 17.3 + 1.0);
    float height = 0.16 + rnd * 0.14 + fl * 0.13;
    float base = -0.02 - fl * 0.012;
    float width = 0.24 + rnd2 * 0.16 + fl * 0.02;
    float y = (h - base) / height;
    // 杉树分层锯齿轮廓
    float tier = sin(y * 38.0 + cell * 13.0 + fl * 2.0);
    float halfW = width * (1.0 - y) * (1.0 - y * 0.2) * step(0.0, y) + 0.06 * tier * (1.0 - y * 0.35);
    float mask = (1.0 - smoothstep(halfW * 0.72, halfW + 0.005, abs(f * cellW * 2.3))) * step(0.0, y) * (1.0 - smoothstep(0.93, 1.0, y));
    // 树干
    float trunk = (1.0 - smoothstep(0.005, 0.016, abs(f * cellW * 2.3))) * step(base, h) * (1.0 - smoothstep(height * 0.45, height * 0.6, y));
    mask = max(mask, trunk * 0.95);
    vec3 treeCol = mix(vec3(0.022, 0.04, 0.095), vec3(0.007, 0.014, 0.04), fl * 0.5);
    // 枝头积雪（越近越清晰）
    float snowTip = smoothstep(0.3, 0.8, rnd2) * smoothstep(0.1, 0.7, tier) * mask;
    treeCol = mix(treeCol, vec3(0.16, 0.25, 0.47), snowTip * (0.45 - fl * 0.1));
    col = mix(col, treeCol, mask * (0.86 + fl * 0.05));
  }

  // 月亮（在树梢之间）
  float ang = angularDist(d, moonDir);
  float disc = 1.0 - smoothstep(0.03, 0.05, ang);
  col = mix(col, vec3(3.4, 3.8, 4.4), disc);
  col += vec3(0.7, 0.9, 1.3) * pow(moonDot, 130.0) * 0.75;

  // 飘雪
  float snowParticles = step(0.985, hash21(floor(vec2(lon * 160.0, h * 90.0)))) * smoothstep(-0.05, 0.2, h);
  col += vec3(0.4, 0.5, 0.7) * snowParticles * 0.5;

  return col;
}
`
  },
  {
    id: 6,
    key: "forestPath",
    name: "林荫小径",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 sunDir = normalize(vec3(-0.2, 0.5, -0.84));
  vec3 openDir = normalize(vec3(-0.14, 0.3, -0.94));

  // 天空
  vec3 sky = verticalGradient(
    h,
    vec3(0.42, 0.6, 0.86),
    vec3(0.07, 0.28, 0.66),
    vec3(0.015, 0.09, 0.36),
    0.42
  );
  float sunDot = max(dot(d, sunDir), 0.0);
  float ang = angularDist(d, sunDir);
  sky += vec3(0.5, 0.68, 0.95) * pow(sunDot, 10.0) * 0.75;

  // 白云
  vec2 cp = d.xz / (max(h, 0.0) + 0.28) * 0.9;
  float cl = fbm2(cp * 2.4 + fbm2(cp * 1.2 + 3.0, 4) * 0.8, 5);
  float cloud = smoothstep(0.46, 0.7, cl) * smoothstep(0.04, 0.2, h);
  vec3 cloudCol = mix(vec3(0.55, 0.62, 0.78), vec3(1.25, 1.3, 1.38), smoothstep(0.45, 0.75, cl));
  sky = mix(sky, cloudCol, cloud * 0.88);

  // 太阳
  float disc = 1.0 - smoothstep(0.03, 0.052, ang);
  sky = mix(sky, vec3(9.0, 8.4, 7.0), disc);
  sky += vec3(1.6, 1.7, 1.6) * pow(sunDot, 110.0) * 0.9;

  vec3 col = sky;

  // 泥土小径与草地
  if (h < 0.02) {
    float t = 1.0 / max(-h + 0.025, 0.025);
    vec2 g = d.xz * t;
    float n1 = fbm2(g * 1.6 + 2.0, 5);
    float n2 = vnoise2(g * 18.0);
    float n3 = fbm2(g * 6.5 + 9.0, 4);
    vec3 grass = mix(vec3(0.02, 0.052, 0.008), vec3(0.085, 0.15, 0.02), smoothstep(0.3, 0.7, n1));
    grass = mix(grass, vec3(0.04, 0.09, 0.014), smoothstep(0.4, 0.7, n3) * 0.5);
    grass *= 0.66 + 0.6 * n2;
    // 小径
    float centerX = 0.5 * sin(g.y * 0.85) + 0.12;
    float width = 0.5 + 0.1 * sin(g.y * 1.5);
    float path = 1.0 - smoothstep(width * 0.7, width, abs(g.x - centerX));
    vec3 dirt = mix(vec3(0.24, 0.15, 0.05), vec3(0.5, 0.34, 0.1), smoothstep(0.3, 0.78, n1));
    dirt *= 0.72 + 0.5 * n2;
    // 斑驳日照
    float dapple = smoothstep(0.5, 0.84, fbm2(g * 2.8 + 8.0, 4));
    dirt += vec3(0.38, 0.27, 0.08) * dapple * 0.65;
    grass += vec3(0.16, 0.18, 0.035) * dapple * 0.6;
    // 小径碎石
    dirt += vec3(0.16, 0.12, 0.05) * smoothstep(0.75, 0.92, vnoise2(g * 42.0)) * 0.5;
    vec3 ground = mix(grass, dirt, path * 0.95);
    ground = horizonFog(ground, h, 0.55, vec3(0.34, 0.46, 0.56), 11.0);
    col = ground;
  }

  // 两侧粗壮树干
  for (int i = 0; i < 4; i++) {
    float side = (i % 2 == 0) ? 1.0 : -1.0;
    float a = -PI * 0.5 + side * (0.58 + float(i / 2) * 0.46) + 0.06 * sin(float(i) * 2.1);
    vec3 td = normalize(vec3(cos(a), 0.02, sin(a)));
    if (dot(d, td) > 0.2) {
      vec2 lp = localTangent(d, td);
      float w = 0.06 + 0.025 * float(i);
      float trunk = (1.0 - smoothstep(w * 0.68, w, abs(lp.x + 0.04 * sin(lp.y * 5.0)))) * smoothstep(-0.5, -0.16, lp.y) * (1.0 - smoothstep(0.12, 0.5, lp.y));
      float bark = 0.66 + 0.5 * vnoise2(vec2(lp.x * 60.0, lp.y * 14.0 + float(i) * 3.0));
      bark *= 0.8 + 0.3 * smoothstep(0.0, 0.08, lp.x);
      col = mix(col, vec3(0.05, 0.036, 0.022) * bark, trunk * 0.96);
    }
  }

  // 树冠：中央留出天空开口，四周浓密枝叶
  float canopyNoise = fbm2(vec2(lon * 3.2, h * 8.5) + 5.0, 5);
  float openDist = angularDist(d, openDir);
  float openMask = smoothstep(0.52, 0.18, openDist);
  float canopyLine = 0.36 - openMask * 0.42 + 0.15 * periodicNoise(lon, 3.4, 4.0) - 0.08 * periodicNoise(lon, 9.0, 1.0);
  float canopy = smoothstep(canopyLine, canopyLine + 0.12, h + (canopyNoise - 0.5) * 0.32);
  // 两侧中低处枝叶（框景）
  float sideMask = smoothstep(0.3, 0.75, abs(sin(lon + PI * 0.5)));
  float sideLeaves = smoothstep(0.42, 0.64, fbm2(vec2(lon * 5.5, h * 13.0) + 2.0, 4)) * sideMask * smoothstep(-0.02, 0.22, h);
  canopy = max(canopy, sideLeaves * 0.92);
  // 顶部垂叶
  float hangLeaves = smoothstep(0.52, 0.78, fbm2(vec2(lon * 6.5, h * 11.0) + 9.0, 4)) * smoothstep(0.55, 0.88, h);
  canopy = max(canopy, hangLeaves * 0.85);
  // 天空开口处不要被完全盖住
  canopy *= 1.0 - smoothstep(0.3, 0.06, openDist) * 0.75;

  float leafFine = fbm2(vec2(lon * 10.0, h * 22.0) + 1.0, 4);
  float leafCluster = fbm2(vec2(lon * 4.5, h * 10.0) + 11.0, 4);
  vec3 leafDark = vec3(0.006, 0.022, 0.005);
  vec3 leafMid = vec3(0.045, 0.13, 0.02);
  vec3 leafBright = vec3(0.32, 0.4, 0.065);
  vec3 leafCol = mix(leafDark, leafMid, smoothstep(0.28, 0.7, leafCluster));
  float litLeaf = smoothstep(0.5, 0.86, leafFine) * (0.25 + 0.85 * pow(sunDot, 2.5));
  leafCol = mix(leafCol, leafBright, clamp(litLeaf, 0.0, 1.0) * 0.85);
  // 靠近天空开口的叶片透光
  float rimLight = smoothstep(0.62, 0.22, openDist) * smoothstep(0.35, 0.8, leafFine);
  leafCol += vec3(0.42, 0.44, 0.12) * rimLight * 0.8;
  // 叶片体积阴影
  leafCol *= 0.62 + 0.55 * smoothstep(0.15, 0.8, leafCluster);
  col = mix(col, leafCol, canopy);

  // 阳光光束
  float rayNoise = 0.55 + 0.45 * vnoise2(vec2(lon * 16.0, h * 3.0));
  col += vec3(0.62, 0.64, 0.42) * pow(sunDot, 20.0) * 0.55 * rayNoise * (1.0 - canopy * 0.72);

  // 地面近处压暗
  col *= 0.8 + 0.2 * smoothstep(-0.95, -0.4, h);
  return col;
}
`
  },
  {
    id: 7,
    key: "cumulusMeadow",
    name: "积云草场",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 sunDir = normalize(vec3(0.35, 0.65, -0.67));

  // 天空
  vec3 sky = verticalGradient(
    h,
    vec3(0.46, 0.66, 0.88),
    vec3(0.08, 0.3, 0.7),
    vec3(0.018, 0.11, 0.44),
    0.38
  );

  float sunDot = max(dot(d, sunDir), 0.0);
  sky += vec3(0.55, 0.7, 0.9) * pow(sunDot, 8.0) * 0.55;

  // 积云：投影到云层平面 + 域扭曲
  if (h > 0.015) {
    vec2 cp = d.xz / (h + 0.22) * 0.72;
    vec2 warp = vec2(fbm2(cp * 1.1 + 3.0, 4), fbm2(cp * 1.1 + 9.0, 4)) - 0.5;
    float base = fbm2(cp * 1.5 + warp * 1.1, 6);
    float detail = fbm2(cp * 4.2 + warp * 1.6 + 5.0, 5);
    float dens = base * 0.72 + detail * 0.28;

    // 受光面（朝太阳方向偏移采样）
    float litSample = fbm2((cp + sunDir.xz * 0.16) * 1.5 + warp * 1.1, 5);
    float lit = clamp((base - litSample) * 3.6 + 0.62, 0.0, 1.0);
    lit *= 0.72 + 0.28 * pow(sunDot, 2.0);

    float cover = smoothstep(0.485, 0.62, dens);
    float edgeSoft = smoothstep(0.46, 0.52, dens);
    vec3 cloudShadow = vec3(0.3, 0.38, 0.55);
    vec3 cloudLit = vec3(1.35, 1.38, 1.42);
    vec3 cloudCol = mix(cloudShadow, cloudLit, lit);
    cloudCol += vec3(0.45, 0.45, 0.42) * pow(sunDot, 6.0) * cover * 0.5;

    float fadeHorizon = smoothstep(0.02, 0.16, h);
    sky = mix(sky, cloudCol, cover * fadeHorizon * 0.95);
    // 薄云边缘
    sky = mix(sky, vec3(0.9, 0.94, 1.0), (edgeSoft - cover) * 0.25 * fadeHorizon);
  }

  vec3 col = sky;

  // 远景红顶村落与树线
  float vilBase = 0.008 + periodicNoise(lon, 7.0, 3.0) * 0.018;
  float roofs = periodicNoise(lon, 30.0, 5.0);
  float treeTop = vilBase + smoothstep(0.4, 0.75, periodicNoise(lon, 12.0, 8.0)) * 0.035;
  if (h > -0.005 && h < treeTop + 0.02) {
    // 树丛
    float treeMask = (1.0 - smoothstep(treeTop * 0.75, treeTop + 0.006, h)) * step(0.0, h) * smoothstep(0.3, 0.55, periodicNoise(lon, 5.0, 7.0));
    col = mix(col, vec3(0.035, 0.075, 0.03), treeMask * 0.9);
    // 红屋顶
    float roofMask = step(0.45, roofs) * (1.0 - smoothstep(vilBase - 0.004, vilBase + 0.01, h)) * step(-0.004, h);
    col = mix(col, vec3(0.34, 0.055, 0.02), roofMask * 0.92);
  }

  // 草地
  if (h < 0.006) {
    float t = 1.0 / max(-h + 0.012, 0.012);
    vec2 g = d.xz * t;
    float roll = fbm2(g * 0.75 + 2.0, 4);
    float blades = vnoise2(vec2(g.x * 14.0, g.y * 46.0));
    float patchN = fbm2(g * 2.6 + 7.0, 4);
    vec3 grassDark = vec3(0.03, 0.11, 0.012);
    vec3 grassMid = vec3(0.11, 0.28, 0.025);
    vec3 grassLit = vec3(0.3, 0.42, 0.05);
    vec3 ground = mix(grassDark, grassMid, smoothstep(0.3, 0.68, roll));
    ground = mix(ground, grassLit, smoothstep(0.5, 0.82, patchN) * 0.6);
    ground *= 0.72 + 0.5 * blades;
    // 风纹
    float wind = smoothstep(0.55, 0.8, fbm2(vec2(g.x * 0.7, g.y * 3.2) + 4.0, 4));
    ground += vec3(0.12, 0.16, 0.03) * wind * 0.5;
    // 地平线金色草光
    ground += vec3(0.14, 0.16, 0.03) * exp(-abs(h) * 20.0);
    ground = horizonFog(ground, h, 0.85, vec3(0.5, 0.68, 0.82), 12.0);
    col = ground;
  }

  // 地面远处与树线衔接
  col *= 0.82 + 0.18 * (1.0 - smoothstep(-0.95, -0.6, h) * 0.0);
  return col;
}
`
  },
  {
    id: 8,
    key: "vintageDarkRoom",
    name: "复古暗室",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 col = vec3(0.0);

  // 旧棋盘格地板：小方格 + 磨损 + 远处压暗
  if (h < -0.03) {
    float t = 1.0 / max(-h, 0.03);
    vec2 p = d.xz * t * 3.4;
    vec2 tile = floor(p);
    float check = mod(tile.x + tile.y, 2.0);
    float wear = fbm2(p * 1.6 + 3.0, 5);
    vec3 darkTile = vec3(0.007, 0.006, 0.006);
    vec3 lightTile = vec3(0.075, 0.056, 0.036);
    vec3 floorCol = mix(darkTile, lightTile, check);
    floorCol *= 0.55 + 0.55 * wear;
    // 砖缝
    vec2 gf = abs(fract(p) - 0.5);
    float grout = smoothstep(0.42, 0.48, max(gf.x, gf.y));
    floorCol *= 0.58 + 0.42 * grout;
    // 磨损脏迹 + 反光
    float stain = smoothstep(0.3, 0.75, fbm2(p * 0.7 + 8.0, 4));
    floorCol *= 0.6 + 0.5 * stain;
    float polish = pow(max(dot(d, normalize(vec3(-0.25, 0.4, -0.88))), 0.0), 3.0);
    floorCol += vec3(0.12, 0.085, 0.045) * polish * (0.4 + 0.6 * wear) * check;
    // 远处棋盘格淡入暗雾
    floorCol = mix(floorCol, vec3(0.045, 0.032, 0.02), smoothstep(-0.45, -0.07, h) * 0.85);
    floorCol *= 0.5 + 0.5 * smoothstep(0.0, -0.45, h);
    col = horizonFog(floorCol, h, 0.35, vec3(0.07, 0.05, 0.03), 10.0);
  }

  // 墙面：暗棕护墙板 + 挂画 + 书架
  if (h >= -0.03 && h < 0.27) {
    float u = lon / TAU * 9.0;
    float cell = floor(u);
    float f = fract(u);
    vec3 wall = vec3(0.062, 0.042, 0.028);
    wall *= 0.74 + 0.42 * periodicNoise(lon, 4.0, 2.0);
    // 下半墙深色木裙
    float dado = 1.0 - smoothstep(0.03, 0.04, h);
    wall = mix(wall, vec3(0.028, 0.018, 0.011), dado * 0.9);
    // 竖向护墙线
    float panel = 1.0 - smoothstep(0.44, 0.5, abs(f - 0.5));
    wall *= 0.68 + 0.32 * panel;
    float line = 1.0 - smoothstep(0.0, 0.03, abs(f - 0.5) - 0.42);
    wall *= 0.72 + 0.28 * line;
    // 挂画
    float frame = step(0.45, hash11(cell * 4.37 + 1.0));
    float artH = smoothstep(0.085, 0.11, h) * (1.0 - smoothstep(0.21, 0.235, h));
    vec3 artCol = mix(vec3(0.12, 0.085, 0.045), vec3(0.3, 0.2, 0.1), hash11(cell * 8.9 + 0.2));
    artCol = mix(artCol, vec3(0.42, 0.3, 0.14), smoothstep(0.55, 0.85, fbm2(vec2(f * 9.0, h * 24.0) + cell, 3)) * 0.6);
    wall = mix(wall, vec3(0.12, 0.075, 0.035), frame * smoothstep(0.14, 0.17, f) * (1.0 - smoothstep(0.43, 0.46, f)) * artH);
    wall = mix(wall, artCol, frame * smoothstep(0.17, 0.19, f) * (1.0 - smoothstep(0.41, 0.43, f)) * smoothstep(0.105, 0.125, h) * (1.0 - smoothstep(0.2, 0.22, h)));
    // 书架格
    float shelfCell = step(0.68, hash11(cell * 2.91 + 4.0)) * smoothstep(0.5, 0.56, f) * (1.0 - smoothstep(0.9, 0.96, f)) * smoothstep(0.03, 0.06, h) * (1.0 - smoothstep(0.22, 0.25, h));
    float books = step(0.42, vnoise2(vec2(lon * 52.0, h * 80.0)));
    wall = mix(wall, mix(vec3(0.016, 0.01, 0.007), vec3(0.2, 0.11, 0.04), books), shelfCell * 0.88);
    // 墙面壁灯光晕
    float sconce = pow(0.5 + 0.5 * cos(lon * 18.0), 28.0) * exp(-abs(h - 0.17) * 14.0);
    wall += vec3(0.5, 0.3, 0.12) * sconce * 0.6;
    col = horizonFog(wall, h, 0.18, vec3(0.07, 0.05, 0.032), 6.0);

    // 明亮门窗（前方偏左）
    vec3 doorDir = normalize(vec3(-0.42, 0.02, -0.9));
    vec2 lp = localTangent(d, doorDir);
    float facing = step(0.0, dot(d, doorDir));
    float door = (1.0 - smoothstep(0.1, 0.115, abs(lp.x))) * smoothstep(-0.13, -0.11, lp.y) * (1.0 - smoothstep(0.15, 0.17, lp.y)) * facing;
    float doorFrame = (1.0 - smoothstep(0.132, 0.152, abs(lp.x))) * smoothstep(-0.16, -0.14, lp.y) * (1.0 - smoothstep(0.18, 0.2, lp.y)) * facing;
    float mullV = 1.0 - smoothstep(0.005, 0.013, abs(lp.x));
    float mullH = 1.0 - smoothstep(0.004, 0.012, abs(lp.y - 0.015));
    float pane = smoothstep(-0.13, -0.11, lp.y) * (1.0 - smoothstep(0.15, 0.17, lp.y));
    vec3 doorGlow = vec3(1.55, 1.32, 0.92) * (0.8 + 0.2 * vnoise2(lp * 14.0));
    doorGlow += vec3(0.6, 0.55, 0.4) * smoothstep(0.03, 0.08, lp.y) * (1.0 - smoothstep(0.1, 0.15, lp.y)) * 0.4;
    col += vec3(0.32, 0.23, 0.12) * exp(-max(dot(d, doorDir), 0.0) * 7.0) * 0.35;
    col = mix(col, vec3(0.02, 0.013, 0.008), doorFrame * 0.94);
    col = mix(col, doorGlow, door * (1.0 - max(mullV, mullH) * 0.92) * pane);

    // 门洞地面光斑
    if (h < 0.0) {
      col += vec3(0.3, 0.23, 0.13) * pow(max(dot(d, doorDir), 0.0), 6.0) * 0.5;
    }
  }

  // 顶棚：深色木梁顶
  if (h >= 0.27) {
    float v = (h - 0.27) / 0.73;
    vec3 ceilCol = mix(vec3(0.038, 0.027, 0.018), vec3(0.085, 0.06, 0.038), smoothstep(0.0, 0.7, v));
    float u = lon / TAU * 12.0;
    float f = fract(u);
    float beam = 1.0 - smoothstep(0.05, 0.11, min(f, 1.0 - f));
    ceilCol = mix(ceilCol, vec3(0.016, 0.011, 0.008), beam * 0.9);
    ceilCol *= 0.78 + 0.35 * vnoise2(vec2(lon * 5.0, v * 6.0));
    // 中央天窗微光
    vec3 topDir = normalize(vec3(0.0, 1.0, 0.0));
    float topGlow = pow(max(dot(d, topDir), 0.0), 6.0);
    ceilCol += vec3(0.35, 0.26, 0.15) * topGlow * 0.7 * (1.0 - beam * 0.6);
    col = ceilCol;
  }

  // 暖色吊灯
  for (int i = 0; i < 3; i++) {
    float a = (float(i) - 1.0) * 0.5;
    vec3 ld = normalize(vec3(sin(a) * 0.7, 0.5, -cos(a) * 0.7));
    float dd = max(dot(d, ld), 0.0);
    float ang = angularDist(d, ld);
    float orb = 1.0 - smoothstep(0.018, 0.036, ang);
    col += vec3(3.0, 1.75, 0.72) * orb;
    col += vec3(0.5, 0.24, 0.08) * pow(dd, 140.0) * 0.75;
    col += vec3(0.13, 0.07, 0.026) * pow(dd, 8.0) * 0.6;
  }

  // 暗角与暖尘氛围
  col *= 0.68 + 0.32 * smoothstep(-0.95, -0.45, h) * (1.0 - smoothstep(0.42, 0.85, h) * 0.55);
  col = mix(col, vec3(0.045, 0.032, 0.02), 0.07);
  return col;
}
`
  },
  {
    id: 9,
    key: "duskStormClouds",
    name: "暮云山丘",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 lightDir = normalize(vec3(0.06, 0.13, -0.99));

  // 暮色天空
  vec3 sky = verticalGradient(
    h,
    vec3(0.26, 0.32, 0.44),
    vec3(0.075, 0.1, 0.19),
    vec3(0.008, 0.016, 0.05),
    0.42
  );
  float ld = max(dot(d, lightDir), 0.0);
  sky += vec3(0.42, 0.5, 0.62) * pow(ld, 6.0) * 0.9;
  sky += vec3(0.75, 0.85, 1.0) * pow(ld, 26.0) * 0.7;

  // 汹涌云层（双层域扭曲）
  if (h > 0.0) {
    vec2 cp = d.xz / (h + 0.18) * 0.62;
    vec2 w1 = vec2(fbm2(cp * 1.1 + 1.0, 4), fbm2(cp * 1.1 + 5.0, 4)) - 0.5;
    vec2 w2 = vec2(fbm2(cp * 2.3 + w1 * 2.0 + 3.0, 4), fbm2(cp * 2.3 + w1 * 2.0 + 8.0, 4)) - 0.5;
    float cloud = fbm2(cp * 1.65 + w1 * 1.3 + w2 * 0.7, 6);
    float cloudFine = fbm2(cp * 4.4 + w2 * 1.5 + 6.0, 5);
    float dens = cloud * 0.74 + cloudFine * 0.26;

    // 朝光源方向采样形成明暗
    float toward = fbm2((cp + lightDir.xz * 0.22) * 1.65 + w1 * 1.3 + w2 * 0.7, 5);
    float lit = clamp((cloud - toward) * 4.2 + 0.45 + ld * 0.42, 0.0, 1.0);
    float mask = smoothstep(0.4, 0.58, dens);
    float gap = smoothstep(0.6, 0.42, dens) * ld;

    vec3 cloudDark = vec3(0.02, 0.032, 0.065);
    vec3 cloudMid = vec3(0.16, 0.21, 0.32);
    vec3 cloudLit = vec3(0.86, 0.92, 1.02);
    vec3 cloudCol = mix(cloudDark, cloudMid, smoothstep(0.25, 0.7, lit));
    cloudCol = mix(cloudCol, cloudLit, smoothstep(0.68, 0.98, lit) * (0.45 + 0.55 * pow(ld, 1.5)));
    cloudCol += vec3(0.35, 0.42, 0.52) * pow(ld, 3.0) * (1.0 - mask) * 0.4;

    float horizonFade = smoothstep(0.0, 0.1, h);
    sky = mix(sky, cloudCol, mask * horizonFade * 0.96);
    // 云隙亮光
    sky += vec3(0.85, 0.95, 1.05) * gap * 0.55 * horizonFade;
  }

  vec3 col = sky;

  // 远山（右侧较高）
  float hillNoise = periodicFbm(lon, 1.5, 3.7, 4);
  float hillNoise2 = periodicNoise(lon, 4.5, 8.2);
  float front = 0.5 + 0.5 * cos(lon + PI * 0.5); // 前方=1
  float hill = 0.015 + hillNoise * 0.09 + hillNoise2 * 0.025 + front * 0.05;
  if (h > -0.01 && h < hill) {
    vec3 hillCol = mix(vec3(0.01, 0.014, 0.012), vec3(0.035, 0.04, 0.024), fbm2(vec2(lon * 8.0, h * 30.0), 4));
    // 山脊受光
    float rim = smoothstep(hill - 0.035, hill, h);
    hillCol += vec3(0.09, 0.11, 0.13) * rim * (0.4 + 0.6 * front);
    col = mix(col, hillCol, 0.98);
  }

  // 电线杆剪影
  float poleLon = -PI * 0.5 + 0.26;
  float poleX = (lon - poleLon) * cos(h * 0.5);
  float pole = (1.0 - smoothstep(0.0025, 0.0075, abs(poleX))) * smoothstep(0.02, 0.05, h) * (1.0 - smoothstep(0.11, 0.125, h));
  float cross1 = (1.0 - smoothstep(0.002, 0.006, abs(h - 0.108))) * (1.0 - smoothstep(0.018, 0.024, abs(poleX)));
  float cross2 = (1.0 - smoothstep(0.002, 0.006, abs(h - 0.094))) * (1.0 - smoothstep(0.013, 0.018, abs(poleX)));
  col = mix(col, vec3(0.01, 0.01, 0.012), max(pole, max(cross1, cross2)) * 0.95);

  // 前景原野
  if (h < 0.02) {
    float t = 1.0 / max(-h + 0.022, 0.022);
    vec2 g = d.xz * t;
    float n = fbm2(g * 1.3 + 4.0, 5);
    float fine = vnoise2(g * 22.0);
    vec3 fieldCol = mix(vec3(0.008, 0.012, 0.008), vec3(0.035, 0.05, 0.02), smoothstep(0.32, 0.72, n));
    fieldCol *= 0.65 + 0.55 * fine;
    fieldCol += vec3(0.03, 0.04, 0.035) * pow(ld, 2.0) * 0.5;
    fieldCol = horizonFog(fieldCol, h, 0.55, vec3(0.14, 0.18, 0.26), 13.0);
    col = fieldCol;
  }

  // 暗角
  col *= 0.78 + 0.22 * smoothstep(-0.95, -0.3, h);
  return col;
}
`
  },
  {
    id: 10,
    key: "amberArcadeHall",
    name: "琥珀穹廊",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 col = vec3(0.0);

  // 暗色镜面地板
  if (h < -0.06) {
    float t = 1.0 / max(-h, 0.04);
    vec2 p = d.xz * t;
    float rip = fbm2(vec2(p.x * 3.0, p.y * 10.0), 4);
    vec3 floorCol = mix(vec3(0.09, 0.045, 0.018), vec3(0.02, 0.011, 0.008), smoothstep(0.0, -0.45, h));
    // 地面近似镜像的拱门光柱反射
    float reflCol = exp(-pow(abs(d.x) / (0.1 + 0.1 * t), 1.5)) * 0.55;
    float reflSide = 0.35 + 0.65 * vnoise2(vec2(p.x * 2.2, p.y * 1.4) + 3.0);
    floorCol += vec3(0.6, 0.3, 0.08) * reflCol * reflSide * exp(-max(-h, 0.0) * 1.2) * 0.8;
    floorCol += vec3(0.2, 0.09, 0.02) * rip * 0.45 * smoothstep(-0.2, -0.7, h) * 0.0;
    // 波光
    floorCol += vec3(0.35, 0.18, 0.05) * pow(smoothstep(0.55, 0.9, fbm2(vec2(p.x * 6.0, p.y * 20.0), 3)), 2.0) * 0.5;
    col = horizonFog(floorCol, h, 0.32, vec3(0.3, 0.14, 0.04), 8.0);
  }

  // 中层：暗色拱廊与暖光壁龛
  if (h >= -0.06 && h < 0.16) {
    float u = lon / TAU * 12.0;
    float cell = floor(u);
    float f = fract(u);
    vec3 wall = vec3(0.075, 0.035, 0.014);
    wall *= 0.8 + 0.35 * periodicNoise(lon, 5.0, 2.0);
    // 壁柱
    float pillar = 1.0 - smoothstep(0.06, 0.14, min(f, 1.0 - f));
    wall = mix(wall, vec3(0.16, 0.075, 0.022), pillar * 0.7);
    // 拱形开口与暖光
    float arch = 1.0 - smoothstep(0.36, 0.42, abs(f - 0.5));
    float archTop = 0.1 - 0.06 * pow(abs(f - 0.5) / 0.4, 2.0);
    float opening = arch * smoothstep(-0.04, -0.02, h) * (1.0 - smoothstep(archTop - 0.012, archTop, h)) * step(0.25, hash11(cell * 5.13 + 1.0));
    vec3 glowCol = vec3(1.05, 0.56, 0.16) * (0.8 + 0.4 * smoothstep(0.0, archTop, h));
    wall = mix(wall, glowCol, opening * 0.92);
    col = wall;
  }

  // 上层：金色拱顶
  if (h >= 0.16) {
    float v = (h - 0.16) / 0.84;
    float u = lon / TAU * 12.0;
    float f = fract(u);
    float cell = floor(u);
    float center = abs(f - 0.5);
    // 拱券曲线
    float archH = 0.55 + 0.35 * (1.0 - pow(center / 0.5, 1.6));
    vec3 vault = mix(vec3(0.42, 0.19, 0.04), vec3(0.95, 0.52, 0.13), smoothstep(0.0, archH, v));
    vault *= 0.8 + 0.4 * hash11(cell * 7.3 + 2.0);
    // 拱顶高光
    vault += vec3(1.15, 0.72, 0.24) * smoothstep(0.25, 0.95, v) * (1.0 - smoothstep(0.15, 0.42, center)) * 0.9;
    // 金色肋条
    float rib = 1.0 - smoothstep(0.03, 0.085, min(f, 1.0 - f));
    vault = mix(vault, vec3(0.11, 0.05, 0.015), rib * 0.9);
    // 拱形边线
    float archLine = 1.0 - smoothstep(0.012, 0.03, abs(v - archH * 0.72));
    vault = mix(vault, vec3(0.14, 0.06, 0.015), archLine * 0.75);
    // 横向装饰带
    float band = 1.0 - smoothstep(0.006, 0.018, abs(v - 0.22));
    vault *= 1.0 - band * 0.35;
    col = vault;
  }

  // 暖光光斑与吊灯
  for (int i = 0; i < 6; i++) {
    float a = (float(i) + 0.5) / 6.0 * TAU;
    vec3 ld = normalize(vec3(cos(a) * 0.5, 0.72, sin(a) * 0.5));
    float dd = max(dot(d, ld), 0.0);
    col += vec3(1.5, 0.85, 0.3) * pow(dd, 220.0);
    col += vec3(0.3, 0.15, 0.05) * pow(dd, 14.0) * 0.7;
  }

  // 暖雾
  col = mix(col, vec3(0.32, 0.16, 0.05), 0.06);
  col *= 0.86 + 0.14 * smoothstep(-0.95, -0.4, h);
  return col;
}
`
  },
  {
    id: 11,
    key: "castleBlueSky",
    name: "古堡晴空",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 sunDir = normalize(vec3(0.46, 0.34, -0.82));

  // 湛蓝天空
  vec3 sky = verticalGradient(
    h,
    vec3(0.3, 0.56, 0.88),
    vec3(0.055, 0.24, 0.68),
    vec3(0.01, 0.075, 0.38),
    0.42
  );

  // 太阳与青白光晕
  float sunDot = max(dot(d, sunDir), 0.0);
  float ang = angularDist(d, sunDir);
  sky += vec3(0.32, 0.55, 0.85) * pow(sunDot, 5.0) * 0.7;
  sky += vec3(0.65, 0.92, 1.05) * pow(sunDot, 24.0) * 1.15;
  sky += vec3(1.2, 1.4, 1.5) * pow(sunDot, 70.0) * 0.8;

  // 稀薄云彩
  float cl = fbm2(vec2(lon * 2.6, h * 6.0) + 4.0, 5);
  float cloud = smoothstep(0.56, 0.8, cl) * smoothstep(0.05, 0.22, h);
  sky = mix(sky, vec3(0.95, 1.02, 1.12), cloud * 0.5);

  float disc = 1.0 - smoothstep(0.03, 0.05, ang);
  sky = mix(sky, vec3(8.0, 7.6, 6.8), disc);
  sky += vec3(1.6, 1.8, 1.9) * pow(sunDot, 240.0);

  vec3 col = sky;

  // 远山
  float ridge = 0.02 + periodicFbm(lon, 1.7, 6.0, 5) * 0.09 + periodicNoise(lon, 4.0, 2.0) * 0.025;
  if (h > -0.02 && h < ridge) {
    vec3 hillCol = mix(vec3(0.03, 0.1, 0.06), vec3(0.1, 0.22, 0.14), smoothstep(0.0, ridge, h));
    col = mix(col, hillCol, 0.92);
  }

  // 古堡塔楼（前偏左）
  float castleLon = -PI * 0.5 - 0.62;
  float dLon = lon - castleLon;
  dLon = atan(sin(dLon), cos(dLon));
  float x = dLon * 1.15;
  // 主塔
  float mainTower = (1.0 - smoothstep(0.13, 0.145, abs(x - 0.02))) * smoothstep(0.015, 0.035, h) * (1.0 - smoothstep(0.2, 0.215, h));
  // 垛口
  float crenel = step(0.55, fract(x * 34.0 + 0.2));
  mainTower = max(mainTower, (1.0 - smoothstep(0.13, 0.145, abs(x - 0.02))) * smoothstep(0.2, 0.215, h) * (1.0 - smoothstep(0.225, 0.245, h)) * crenel);
  // 副塔
  float sideTower = (1.0 - smoothstep(0.085, 0.1, abs(x + 0.16))) * smoothstep(0.015, 0.03, h) * (1.0 - smoothstep(0.145, 0.16, h));
  sideTower = max(sideTower, (1.0 - smoothstep(0.085, 0.1, abs(x + 0.16))) * smoothstep(0.145, 0.16, h) * (1.0 - smoothstep(0.165, 0.18, h)) * step(0.5, fract(x * 40.0)));
  // 城墙
  float wallSeg = (1.0 - smoothstep(0.022, 0.036, abs(h - 0.075))) * smoothstep(0.26, 0.2, abs(x + 0.02)) * smoothstep(0.1, 0.14, abs(x + 0.02));
  float castle = max(mainTower, max(sideTower, wallSeg * smoothstep(0.2, 0.26, abs(x + 0.02)) * 0.0));
  castle = max(castle, (1.0 - smoothstep(0.06, 0.075, abs(h - 0.065))) * smoothstep(0.24, 0.19, abs(x + 0.05)) * step(0.1, abs(x + 0.05)));

  // 城堡表面受光（朝向太阳一侧偏亮）
  float sideLit = smoothstep(-0.12, 0.12, x) * 0.65 + 0.35;
  vec3 stoneLit = vec3(0.52, 0.27, 0.1);
  vec3 stoneDark = vec3(0.15, 0.075, 0.04);
  float brick = 0.86 + 0.28 * vnoise2(vec2(x * 70.0, h * 160.0));
  vec3 castleCol = mix(stoneDark, stoneLit, sideLit) * brick;
  // 塔楼窗户
  vec2 wgrid = vec2(x * 26.0, h * 36.0);
  vec2 wf = fract(wgrid) - 0.5;
  float winDot = step(0.32, 0.5 - abs(wf.x) - abs(wf.y) * 1.6) * step(0.4, hash21(floor(wgrid) + 3.0));
  castleCol = mix(castleCol, vec3(0.02, 0.018, 0.02), winDot * 0.85);
  col = mix(col, castleCol, castle * 0.97);

  // 前景绿树与植被
  float foliageLine = 0.008 + periodicFbm(lon, 3.0, 5.0, 4) * 0.035;
  float blobs = fbm2(vec2(lon * 6.5, h * 15.0) + 2.0, 5);
  float treeMask = smoothstep(foliageLine, foliageLine + 0.03, h + (blobs - 0.5) * 0.1) * 0.0;
  // 底部整体灌木
  float bottomBush = 1.0 - smoothstep(-0.01, 0.035, h + (blobs - 0.5) * 0.09);
  treeMask = max(treeMask, bottomBush * smoothstep(0.3, 0.62, fbm2(vec2(lon * 5.2, h * 12.0) + 3.0, 4)) * 0.95);
  // 右侧大树
  float rightFoliage = smoothstep(0.42, 0.62, blobs) * smoothstep(0.12, 0.42, 0.5 + 0.5 * sin(lon + PI * 0.5 - 0.62)) * smoothstep(-0.08, 0.06, h) * (1.0 - smoothstep(0.2, 0.36, h + (blobs - 0.5) * 0.24));
  // 左侧低矮树丛
  float leftFoliage = smoothstep(0.46, 0.68, blobs) * smoothstep(0.2, 0.5, 0.5 + 0.5 * sin(lon + PI * 0.5 + 0.95)) * smoothstep(-0.08, 0.04, h) * (1.0 - smoothstep(0.1, 0.22, h + (blobs - 0.5) * 0.2)) * 0.9;
  treeMask = max(treeMask, max(rightFoliage, leftFoliage));

  float leafFine = fbm2(vec2(lon * 18.0, h * 38.0) + 7.0, 4);
  float litLeaf = clamp(smoothstep(0.35, 0.8, leafFine) * (0.35 + 0.85 * pow(sunDot, 2.0)), 0.0, 1.0);
  vec3 leafDark = vec3(0.012, 0.06, 0.01);
  vec3 leafMid = vec3(0.1, 0.28, 0.035);
  vec3 leafSun = vec3(0.42, 0.56, 0.08);
  vec3 leafCol = mix(leafDark, leafMid, smoothstep(0.25, 0.7, leafFine));
  leafCol = mix(leafCol, leafSun, litLeaf * 0.75);
  // 树冠体积感
  leafCol *= 0.7 + 0.45 * smoothstep(0.15, 0.85, blobs);
  col = mix(col, leafCol, treeMask);

  // 右侧与底部压暗
  col *= 0.86 + 0.14 * smoothstep(-0.95, -0.35, h);
  return col;
}
`
  },
  {
    id: 12,
    key: "brightLoft",
    name: "白昼挑高厅",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 col = vec3(0.0);

  // 暖色木地板
  if (h < -0.045) {
    float t = 1.0 / max(-h, 0.035);
    vec2 p = d.xz * t * 1.15;
    // 直条橡木地板（沿纵深方向的木板与木纹）
    float px = p.x * 2.6;
    float plankId = floor(px);
    float plank = fract(px);
    float plankTone = hash11(plankId * 1.73 + 4.0);
    vec3 wood = mix(vec3(0.22, 0.115, 0.048), vec3(0.38, 0.205, 0.082), plankTone);
    wood *= 0.82 + 0.3 * fbm2(vec2(p.x * 26.0, p.y * 1.8) + 3.0, 3);
    wood *= 0.9 + 0.1 * smoothstep(0.0, 0.06, plank);
    // 板缝（细暗线）
    float seam = 1.0 - smoothstep(0.0, 0.035, min(plank, 1.0 - plank));
    wood *= 1.0 - seam * 0.28;
    // 木板端头短接缝
    float endSeam = 1.0 - smoothstep(0.0, 0.025, abs(fract(p.y * 0.55 + plankTone * 3.0) - 0.5) - 0.47);
    wood *= 1.0 - endSeam * 0.22;
    // 窗光反射高光（冷白）与暖色反光
    float sheen = pow(max(dot(d, normalize(vec3(-0.1, 0.4, 0.9))), 0.0), 5.0);
    wood += vec3(0.3, 0.32, 0.34) * sheen * 0.55;
    wood += vec3(0.16, 0.12, 0.07) * exp(-abs(h + 0.1) * 16.0) * 0.45;
    // 中央深灰绒面地毯
    float rugR = length((p - vec2(0.0, 1.9)) * vec2(1.0, 0.92));
    float rug = 1.0 - smoothstep(0.92, 0.99, rugR);
    vec3 rugCol = vec3(0.062, 0.067, 0.076) * (0.85 + 0.3 * fbm2(p * 5.0, 3));
    rugCol = mix(rugCol, vec3(0.15, 0.16, 0.18), smoothstep(0.78, 0.85, rugR) * (1.0 - smoothstep(0.87, 0.92, rugR)) * 0.65);
    wood = mix(wood, rugCol, rug * 0.92);
    wood *= 0.62 + 0.38 * smoothstep(0.0, -0.5, h);
    col = horizonFog(wood, h, 0.26, vec3(0.5, 0.48, 0.44), 10.0);
  }

  // 墙面：落地大窗（窗外蓝天）+ 白色立柱与横梁 + 绿植家具
  if (h >= -0.045 && h < 0.33) {
    float u = lon / TAU * 9.0;
    float cell = floor(u);
    float f = fract(u);
    float colW = 0.055;
    float isColumn = 1.0 - smoothstep(colW, colW + 0.018, min(f, 1.0 - f));
    // 窗外天空
    float wy = clamp((h + 0.045) / 0.34, 0.0, 1.0);
    vec2 wp = vec2(lon * 2.2 + 4.0, h * 3.2);
    float wcl = fbm2(wp * 1.6 + fbm2(wp * 0.7 + 2.0, 4) * 0.8, 4);
    vec3 winSky = mix(vec3(1.05, 1.08, 1.12), vec3(0.5, 0.7, 0.95), smoothstep(0.05, 0.95, wy));
    winSky = mix(winSky, vec3(1.35, 1.36, 1.36), smoothstep(0.52, 0.78, wcl) * 0.8);
    // 窗外远景树线
    float farLine = 0.03 + periodicFbm(lon, 2.5, 3.5, 4) * 0.045;
    float farHill = 1.0 - smoothstep(farLine - 0.012, farLine + 0.015, h);
    winSky = mix(winSky, vec3(0.18, 0.3, 0.16) * (0.8 + 0.4 * wcl), farHill * 0.85);

    // 窗框
    float paneMask = smoothstep(colW, colW + 0.014, min(f, 1.0 - f));
    float mullV = 1.0 - smoothstep(0.008, 0.02, abs(f - 0.5));
    float mullH = 1.0 - smoothstep(0.007, 0.017, min(abs(h - 0.085), abs(h - 0.21)));
    vec3 frameCol = vec3(0.075, 0.082, 0.09);
    vec3 wall = mix(winSky, frameCol, max(mullV, mullH) * 0.94);
    // 窗下矮墙与顶梁
    float sill = 1.0 - smoothstep(-0.045, -0.02, h);
    wall = mix(wall, vec3(0.44, 0.45, 0.46), sill * 0.95);
    float header = smoothstep(0.3, 0.315, h);
    wall = mix(wall, vec3(0.56, 0.57, 0.59) * (0.86 + 0.2 * smoothstep(0.33, 0.3, h)), header);
    // 立柱（有明暗面的白色柱）
    float colShade = 0.72 + 0.32 * smoothstep(0.0, colW, min(f, 1.0 - f)) + 0.12 * smoothstep(colW, 0.0, f);
    vec3 columnCol = vec3(0.62, 0.64, 0.66) * colShade;
    wall = mix(wall, columnCol, isColumn);
    col = wall;

    // 深色家具剪影（靠近地平线，环绕分布）
    for (int i = 0; i < 5; i++) {
      float a = -PI * 0.5 + (float(i) - 2.0) * 0.72 + 0.16;
      vec3 fd = vec3(cos(a), 0.0, sin(a));
      vec2 lp = localTangent(d, fd);
      float w = 0.2 + 0.07 * hash11(float(i) * 3.7 + 1.0);
      float top = 0.055 + 0.07 * hash11(float(i) * 5.1 + 2.0);
      float rect = (1.0 - smoothstep(w * 0.82, w, abs(lp.x))) * smoothstep(-0.26, -0.2, lp.y) * (1.0 - smoothstep(top * 0.7, top, lp.y));
      // 顶部与侧面高光
      float edgeLit = smoothstep(0.35, 0.95, 1.0 - abs(lp.x) / w) * 0.5 + 0.5;
      vec3 furn = vec3(0.022, 0.024, 0.03) * edgeLit;
      furn += vec3(0.07, 0.075, 0.085) * smoothstep(top * 0.35, top, lp.y) * 0.8;
      wall = mix(wall, furn, rect);
      // 椅子上的一抹暖色靠垫
      if (i == 1 || i == 3) {
        vec2 cp = lp - vec2(0.0, top * 0.4);
        float cushion = 1.0 - smoothstep(0.03, 0.06, length(cp * vec2(0.8, 1.5)));
        wall = mix(wall, vec3(0.32, 0.14, 0.05), cushion * 0.9);
      }
    }
    // 绿植
    for (int i = 0; i < 2; i++) {
      float a = -PI * 0.5 + (i == 0 ? -1.05 : 0.95);
      vec3 pd = vec3(cos(a), 0.0, sin(a));
      vec2 lp = localTangent(d, pd);
      float blob = 1.0 - smoothstep(0.05, 0.11, abs(lp.x) + 0.04 * sin(lp.y * 55.0));
      float inH = smoothstep(-0.03, 0.0, lp.y) * (1.0 - smoothstep(0.14, 0.2, lp.y));
      float leaf = fbm2(lp * 18.0 + float(i) * 5.0, 3);
      vec3 leafCol = mix(vec3(0.02, 0.07, 0.02), vec3(0.14, 0.3, 0.06), smoothstep(0.3, 0.8, leaf));
      wall = mix(wall, leafCol, blob * inH * smoothstep(0.25, 0.55, leaf));
    }
    col = wall;
  }

  // 顶棚：灰白挑高屋顶 + 钢梁 + 天窗亮带
  if (h >= 0.33) {
    float v = (h - 0.33) / 0.67;
    float u = lon / TAU * 9.0;
    float f = fract(u);
    vec3 ceilCol = mix(vec3(0.48, 0.5, 0.53), vec3(0.82, 0.84, 0.86), smoothstep(0.0, 0.65, v));
    ceilCol *= 0.9 + 0.16 * fbm2(vec2(lon * 3.0, v * 4.0), 3);
    // 深色钢梁（横向与纵向）
    float beamL = 1.0 - smoothstep(0.025, 0.06, min(f, 1.0 - f));
    float beamR = 1.0 - smoothstep(0.012, 0.028, abs(v - 0.12));
    ceilCol = mix(ceilCol, vec3(0.1, 0.11, 0.13), max(beamL, beamR * 0.9) * 0.9);
    // 天窗：蓝天亮带 + 窗格
    float skyMask = smoothstep(0.24, 0.3, f) * (1.0 - smoothstep(0.7, 0.76, f)) * smoothstep(0.2, 0.26, v) * (1.0 - smoothstep(0.62, 0.7, v));
    vec3 skyGlass = mix(vec3(0.72, 0.88, 1.12), vec3(0.95, 1.05, 1.22), v) * (0.9 + 0.18 * fbm2(vec2(lon * 5.0, v * 8.0), 3));
    float skyBar = max(1.0 - smoothstep(0.008, 0.02, abs(f - 0.5)), 1.0 - smoothstep(0.008, 0.022, abs(v - 0.42)));
    ceilCol = mix(ceilCol, mix(skyGlass, vec3(0.14, 0.15, 0.17), skyBar * 0.92), skyMask);
    // 天窗边缘光晕
    float halo = exp(-abs(v - 0.42) * 9.0) * smoothstep(0.12, 0.3, f) * (1.0 - smoothstep(0.72, 0.9, f));
    ceilCol += vec3(0.16, 0.17, 0.18) * halo * 0.6;
    col = ceilCol;
  }

  // 柔和天光
  col += vec3(0.2, 0.21, 0.22) * pow(max(dot(d, normalize(vec3(-0.2, 0.35, -0.92))), 0.0), 8.0) * 0.6;
  col = mix(col, vec3(0.72, 0.75, 0.78), 0.025);
  return col;
}
`
  },
  {
    id: 13,
    key: "snowyMountainPass",
    name: "雪山晴日",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 sunDir = normalize(vec3(-0.46, 0.3, -0.84));

  // 蓝天
  vec3 sky = verticalGradient(
    h,
    vec3(0.38, 0.62, 0.92),
    vec3(0.055, 0.24, 0.68),
    vec3(0.01, 0.07, 0.36),
    0.45
  );
  float sunDot = max(dot(d, sunDir), 0.0);
  float ang = angularDist(d, sunDir);
  sky += vec3(0.35, 0.62, 0.95) * pow(sunDot, 5.0) * 0.8;
  sky += vec3(0.65, 0.95, 1.15) * pow(sunDot, 26.0) * 1.2;
  // 太阳
  float disc = 1.0 - smoothstep(0.03, 0.05, ang);
  sky = mix(sky, vec3(8.0, 7.8, 7.2), disc);
  sky += vec3(1.5, 1.8, 2.0) * pow(sunDot, 200.0);

  vec3 col = sky;

  // 远处雪山
  float ridgeBase = periodicFbm(lon, 1.6, 2.4, 5);
  float ridgePeak = ridged2(vec2(cos(lon), sin(lon)) * 2.2 + 4.0, 4);
  float mountainH = 0.03 + ridgeBase * 0.12 + ridgePeak * 0.11;
  if (h > -0.02 && h < mountainH) {
    float snowLine = mountainH * 0.45;
    float snow = smoothstep(snowLine - 0.02, snowLine + 0.03, h + (ridgePeak - 0.5) * 0.04);
    // 山体明暗（朝太阳方向偏亮）
    float slopeLit = clamp(0.45 + 0.55 * cos((lon - atan(sunDir.z, sunDir.x)) * 1.0), 0.0, 1.0);
    vec3 rock = mix(vec3(0.02, 0.035, 0.06), vec3(0.1, 0.13, 0.17), slopeLit);
    vec3 snowCol = mix(vec3(0.32, 0.46, 0.72), vec3(1.05, 1.12, 1.26), slopeLit);
    vec3 mountCol = mix(rock, snowCol, snow);
    col = mix(col, mountCol, 0.96);
  }

  // 雪地
  if (h < 0.012) {
    float t = 1.0 / max(-h + 0.018, 0.018);
    vec2 g = d.xz * t;
    float drift = fbm2(g * 1.4 + 2.0, 5);
    float ripple = fbm2(g * 5.5 + 7.0, 4);
    float sparkle = pow(vnoise2(g * 46.0), 8.0);
    vec3 snowShade = vec3(0.22, 0.34, 0.62);
    vec3 snowLit = vec3(0.95, 1.02, 1.15);
    // 朝向太阳方向更亮
    float facing = clamp(0.4 + 0.6 * (-d.x * 0.6 - d.z * 0.75) * 0.9, 0.0, 1.0);
    vec3 snow = mix(snowShade, snowLit, smoothstep(0.3, 0.72, drift) * 0.65 + 0.25 + facing * 0.25);
    snow = mix(snow, snowShade * 1.15, smoothstep(0.55, 0.85, ripple) * 0.4);
    snow += vec3(0.35, 0.42, 0.55) * sparkle * 0.8;
    // 蓝色阴影带
    snow *= 0.82 + 0.3 * smoothstep(0.35, 0.7, fbm2(g * 0.8 + 9.0, 4));
    snow = horizonFog(snow, h, 0.55, vec3(0.62, 0.74, 0.9), 11.0);
    col = snow;
  } else if (h < 0.03) {
    col = mix(col, vec3(0.62, 0.74, 0.9), exp(-h * 60.0) * 0.5);
  }

  // 右侧雪松林（自远及近）
  for (int i = 0; i < 4; i++) {
    float off = 0.16 + float(i) * 0.24 + 0.04 * sin(float(i) * 2.7);
    float a = -PI * 0.5 + off;
    vec3 fd = normalize(vec3(cos(a), 0.0, sin(a)));
    if (dot(d, fd) > 0.2) {
      vec2 lp = localTangent(d, fd);
      float H = 0.34 + 0.12 * float(i) + 0.08 * hash11(float(i) * 3.3 + 1.0);
      float b = -0.07;
      float y = (lp.y - b) / H;
      float w = 0.1 + 0.028 * float(i) + 0.03 * hash11(float(i) * 5.7 + 2.0);
      float tier = sin(y * 32.0 + float(i) * 2.1);
      float halfW = w * (1.0 - y) * 0.95 + 0.032 * tier * (1.0 - y * 0.4);
      float tree = (1.0 - smoothstep(halfW * 0.72, halfW + 0.005, abs(lp.x))) * step(0.0, y) * (1.0 - smoothstep(0.93, 1.0, y));
      float trunk = (1.0 - smoothstep(0.012, 0.024, abs(lp.x))) * smoothstep(-0.05, -0.01, lp.y) * (1.0 - smoothstep(0.12, 0.2, y));
      float fine = fbm2(vec2(lp.x * 30.0, lp.y * 44.0) + float(i) * 3.0, 4);
      vec3 pine = mix(vec3(0.025, 0.075, 0.05), vec3(0.13, 0.24, 0.15), smoothstep(0.35, 0.82, fine));
      float snowCap = smoothstep(0.3, 0.78, fine) * 0.72 + smoothstep(0.4, 0.9, 1.0 - abs(lp.x) / max(halfW, 0.001)) * 0.4;
      vec3 frost = mix(pine, vec3(0.86, 0.92, 1.04), clamp(snowCap, 0.0, 1.0));
      frost *= 0.7 + 0.42 * smoothstep(-0.04, 0.05, lp.x) * 0.5 + 0.21;
      col = mix(col, frost, tree);
      col = mix(col, vec3(0.07, 0.045, 0.03), trunk * 0.9);
    }
  }

  // 树影投射到雪地上
  float treeShadow = smoothstep(0.55, 0.9, periodicFbm(lon, 5.0, 7.0, 4)) * smoothstep(0.55, 0.25, abs(sin(lon + PI * 0.5 - 0.5)));
  if (h < -0.02) col *= 1.0 - treeShadow * 0.28;

  return col;
}
`
  },
  {
    id: 14,
    key: "abandonedRoom",
    name: "废弃旧屋",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 col = vec3(0.0);

  // 破旧地面
  if (h < -0.06) {
    float t = 1.0 / max(-h, 0.04);
    vec2 p = d.xz * t * 1.25;
    float base = fbm2(p * 1.3 + 3.0, 5);
    float rubble = ridged2(p * 3.2 + 7.0, 4);
    vec3 dirt = mix(vec3(0.085, 0.075, 0.062), vec3(0.22, 0.19, 0.15), smoothstep(0.3, 0.72, base));
    dirt = mix(dirt, vec3(0.05, 0.045, 0.038), smoothstep(0.62, 0.9, rubble) * 0.7);
    dirt *= 0.75 + 0.45 * vnoise2(p * 14.0);
    // 木板残片
    float plank = step(0.7, vnoise2(vec2(p.x * 2.0, p.y * 8.0) + 11.0));
    dirt = mix(dirt, vec3(0.2, 0.15, 0.09), plank * 0.35);
    // 门口透进来的光
    vec3 doorDir = normalize(vec3(0.1, 0.0, -0.99));
    float spill = pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), doorDir), 0.0), 5.0);
    dirt += vec3(0.2, 0.19, 0.17) * spill * (0.5 + 0.5 * base);
    dirt *= 0.55 + 0.45 * smoothstep(0.0, -0.45, h);
    col = horizonFog(dirt, h, 0.3, vec3(0.16, 0.15, 0.13), 8.0);
  }

  // 斑驳墙面与窗户
  if (h >= -0.06 && h < 0.22) {
    float u = lon / TAU * 8.0;
    float cell = floor(u);
    float f = fract(u);
    float stain = fbm2(vec2(lon * 3.5, h * 11.0) + 2.0, 5);
    float peel = fbm2(vec2(lon * 12.0, h * 30.0) + 7.0, 4);
    vec3 wall = mix(vec3(0.16, 0.135, 0.1), vec3(0.34, 0.3, 0.23), smoothstep(0.3, 0.72, stain));
    wall = mix(wall, vec3(0.08, 0.065, 0.05), smoothstep(0.62, 0.88, peel) * 0.65);
    // 墙板竖缝
    float post = 1.0 - smoothstep(0.05, 0.1, min(f, 1.0 - f));
    wall = mix(wall, vec3(0.09, 0.075, 0.055), post * 0.6);
    // 下部踢脚
    wall = mix(wall, vec3(0.1, 0.085, 0.065), 1.0 - smoothstep(-0.06, -0.015, h));
    // 窗户（多数墙面有）
    float winExist = step(0.2, hash11(cell * 5.71 + 1.0));
    float winH = smoothstep(0.02, 0.045, h) * (1.0 - smoothstep(0.155, 0.18, h));
    float winW = smoothstep(0.2, 0.25, f) * (1.0 - smoothstep(0.72, 0.77, f));
    float win = winExist * winH * winW;
    // 窗棂与破损
    float mullion = max(1.0 - smoothstep(0.01, 0.02, abs(f - 0.485)), 1.0 - smoothstep(0.008, 0.018, abs(h - 0.1)));
    float broken = step(0.35, fbm2(vec2(f * 8.0, h * 20.0) + cell, 3));
    vec3 skyThrough = mix(vec3(0.42, 0.56, 0.72), vec3(0.9, 1.0, 1.12), smoothstep(0.03, 0.17, h));
    col = wall;
    col = mix(col, skyThrough, win * (1.0 - mullion * 0.85) * broken);
    // 窗框边
    float winFrame = winExist * smoothstep(0.16, 0.2, f) * (1.0 - smoothstep(0.77, 0.81, f)) * smoothstep(0.012, 0.02, h) * (1.0 - smoothstep(0.18, 0.19, h)) * (1.0 - win);
    col = mix(col, vec3(0.07, 0.06, 0.05), winFrame * 0.8);
    // 砖砌壁炉
    float fireLon = PI * 0.5 - 0.55;
    float dev = atan(sin(lon - fireLon), cos(lon - fireLon));
    float fire = (1.0 - smoothstep(0.2, 0.24, abs(dev * 1.1))) * smoothstep(-0.05, 0.0, h) * (1.0 - smoothstep(0.15, 0.185, h + abs(dev) * 0.2));
    vec3 brick = vec3(0.3, 0.13, 0.075) * (0.72 + 0.45 * vnoise2(vec2(dev * 80.0, h * 90.0)));
    col = mix(col, brick, fire * 0.9);
    float fireHole = (1.0 - smoothstep(0.07, 0.1, abs(dev * 1.1))) * smoothstep(-0.05, -0.02, h) * (1.0 - smoothstep(0.07, 0.1, h));
    col = mix(col, vec3(0.015, 0.013, 0.012), fireHole * 0.92);
  }

  // 弧形旧顶棚
  if (h >= 0.22) {
    float v = (h - 0.22) / 0.78;
    float n1 = fbm2(vec2(lon * 2.6, v * 5.0) + 3.0, 5);
    float n2 = ridged2(vec2(lon * 4.0, v * 7.0) + 9.0, 4);
    vec3 ceilCol = mix(vec3(0.14, 0.12, 0.095), vec3(0.3, 0.26, 0.2), smoothstep(0.3, 0.72, n1));
    ceilCol = mix(ceilCol, vec3(0.075, 0.065, 0.052), smoothstep(0.58, 0.88, n2) * 0.6);
    // 弧形梁
    float u = lon / TAU * 8.0;
    float f = fract(u);
    float beam = 1.0 - smoothstep(0.04, 0.09, min(f, 1.0 - f));
    ceilCol = mix(ceilCol, vec3(0.07, 0.06, 0.048), beam * 0.75);
    // 弓形顶曲率明暗
    ceilCol *= 0.72 + 0.36 * smoothstep(0.0, 0.5, v) * (1.0 - smoothstep(0.55, 1.0, v) * 0.5);
    col = ceilCol;
  }

  // 顶棚破洞透光
  float hole = smoothstep(0.66, 0.74, fbm2(vec2(lon * 2.2, h * 4.5) + 13.0, 4)) * smoothstep(0.25, 0.4, h) * 0.35;
  col = mix(col, vec3(0.5, 0.58, 0.68), hole);

  // 灰尘氛围
  col = mix(col, vec3(0.14, 0.13, 0.11), 0.08);
  col *= 0.72 + 0.28 * smoothstep(-0.95, -0.4, h);
  return col;
}
`
  },
  {
    id: 15,
    key: "woodenHall",
    name: "木质礼堂",
    shader: `
vec3 renderScene(vec3 d) {
  float h = d.y;
  float lon = atan(d.z, d.x);
  vec3 col = vec3(0.0);

  // 绿色地毯
  if (h < -0.075) {
    float t = 1.0 / max(-h, 0.05);
    vec2 p = d.xz * t * 1.2;
    float n = fbm2(p * 2.0 + 3.0, 4);
    float fine = vnoise2(p * 40.0);
    vec3 carpet = mix(vec3(0.025, 0.075, 0.022), vec3(0.085, 0.19, 0.05), smoothstep(0.3, 0.72, n));
    carpet *= 0.76 + 0.4 * fine;
    // 地毯暗纹格
    vec2 cg = abs(fract(p * 1.6) - 0.5);
    carpet *= 0.86 + 0.14 * smoothstep(0.42, 0.48, max(cg.x, cg.y));
    // 顶部射灯在地毯上的暖光池
    float pool = pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(-0.08, 0.0, -0.99))), 0.0), 3.0);
    carpet += vec3(0.16, 0.17, 0.06) * pool * 0.75;
    carpet *= 0.55 + 0.45 * smoothstep(0.0, -0.5, h);
    col = horizonFog(carpet, h, 0.3, vec3(0.12, 0.09, 0.05), 8.0);
  }

  // 木饰墙面：护墙板、拱窗、门洞与暖色壁灯
  if (h >= -0.075 && h < 0.15) {
    float u = lon / TAU * 10.0;
    float cell = floor(u);
    float f = fract(u);
    float grain = fbm2(vec2(lon * 16.0, h * 5.0) + 2.0, 4);
    vec3 wall = mix(vec3(0.1, 0.045, 0.016), vec3(0.3, 0.145, 0.048), smoothstep(0.3, 0.75, grain));
    // 墙板分格与木柱
    float post = 1.0 - smoothstep(0.035, 0.09, min(f, 1.0 - f));
    wall = mix(wall, vec3(0.045, 0.02, 0.008), post * 0.88);
    float panelLine = 1.0 - smoothstep(0.005, 0.014, abs(h - 0.025));
    wall *= 1.0 - panelLine * 0.4;
    float topBand = smoothstep(0.125, 0.14, h);
    wall = mix(wall, vec3(0.075, 0.035, 0.012), topBand * 0.85);

    // 拱顶高窗（亮天光）
    float winExist = step(0.42, hash11(cell * 6.3 + 1.0));
    float winArch = sqrt(max(1.0 - pow((f - 0.5) / 0.19, 2.0), 0.0));
    float winTop = 0.1 + 0.055 * winArch;
    float win = winExist * smoothstep(0.31, 0.34, f) * (1.0 - smoothstep(0.66, 0.69, f)) * smoothstep(0.01, 0.03, h) * (1.0 - smoothstep(winTop - 0.012, winTop, h));
    float wMull = max(1.0 - smoothstep(0.006, 0.016, abs(f - 0.5)), 1.0 - smoothstep(0.005, 0.013, abs(h - 0.075)));
    vec3 winCol = mix(vec3(0.85, 0.88, 0.82), vec3(1.28, 1.26, 1.1), smoothstep(0.02, 0.14, h));
    wall = mix(wall, vec3(0.04, 0.018, 0.007), winExist * smoothstep(0.29, 0.31, f) * (1.0 - smoothstep(0.69, 0.71, f)) * smoothstep(0.0, 0.015, h) * (1.0 - smoothstep(winTop, winTop + 0.014, h)) * 0.9);
    wall = mix(wall, winCol, win * (1.0 - wMull * 0.9));

    // 暗门洞
    float doorExist = step(0.62, hash11(cell * 7.9 + 2.0));
    float door = doorExist * smoothstep(0.28, 0.32, f) * (1.0 - smoothstep(0.68, 0.72, f)) * smoothstep(-0.06, -0.045, h) * (1.0 - smoothstep(0.06, 0.08, h));
    wall = mix(wall, vec3(0.018, 0.01, 0.006), door * 0.92);

    // 暖色壁灯
    float sconce = pow(0.5 + 0.5 * cos(lon * 20.0), 24.0) * exp(-abs(h - 0.095) * 26.0);
    wall += vec3(0.65, 0.36, 0.12) * sconce * 0.75;
    col = wall;

    // 木环雕塑（前偏右）
    vec3 ringDir = normalize(vec3(0.28, 0.04, -0.96));
    if (dot(d, ringDir) > 0.35) {
      vec2 lp = localTangent(d, ringDir);
      float r = length(lp);
      float angR = atan(lp.y, lp.x);
      // 圆形暗色背板（让木环从木墙中跳出来）
      float back = 1.0 - smoothstep(0.245, 0.27, r);
      float ringOuter = 1.0 - smoothstep(0.225, 0.25, r);
      float ringInner = 1.0 - smoothstep(0.13, 0.155, r);
      float ring = ringOuter * (1.0 - ringInner);
      float ring2 = (1.0 - smoothstep(0.085, 0.105, r)) * (1.0 - smoothstep(0.03, 0.05, r));
      float woodRing = 0.72 + 0.32 * sin(angR * 14.0 + r * 42.0) * 0.62 + 0.28 * smoothstep(-0.05, 0.22, lp.x);
      vec3 ringCol = vec3(0.85, 0.46, 0.14) * woodRing;
      vec3 innerCol = vec3(0.03, 0.017, 0.009) + vec3(0.1, 0.058, 0.025) * smoothstep(0.35, 0.75, fbm2(lp * 9.0 + 2.0, 4));
      col = mix(col, vec3(0.035, 0.02, 0.011) * (0.8 + 0.4 * fbm2(lp * 6.0 + 5.0, 3)), back * 0.94);
      col = mix(col, innerCol, (1.0 - smoothstep(0.13, 0.155, r)) * 0.92);
      col = mix(col, ringCol, ring * 0.98);
      col = mix(col, vec3(0.5, 0.27, 0.08) * woodRing, ring2 * 0.9);
    }
  }

  // 木质拱顶
  if (h >= 0.15) {
    float v = (h - 0.15) / 0.85;
    float u = lon / TAU * 10.0;
    float f = fract(u);
    float cell = floor(u);
    float center = abs(f - 0.5);
    // 木纹
    float grain = fbm2(vec2(lon * 14.0, v * 4.0) + cell * 2.0, 4);
    vec3 vault = mix(vec3(0.14, 0.06, 0.015), vec3(0.42, 0.2, 0.05), smoothstep(0.25, 0.78, grain));
    // 拱形曲面明暗
    float archShade = 0.72 + 0.36 * sin(center * PI) * (1.0 - v * 0.35) + 0.22 * smoothstep(0.0, 0.42, v);
    vault *= archShade;
    // 拱肋
    float rib = 1.0 - smoothstep(0.03, 0.08, min(f, 1.0 - f));
    vault = mix(vault, vec3(0.075, 0.032, 0.01), rib * 0.9);
    // 环向木梁
    float ringBeam = 1.0 - smoothstep(0.012, 0.034, abs(v - 0.3 - 0.05 * sin(f * TAU)));
    vault = mix(vault, vec3(0.09, 0.04, 0.012), ringBeam * 0.8);
    // 木板横缝
    float seam = 1.0 - smoothstep(0.004, 0.01, abs(fract(v * 22.0) - 0.5) - 0.48);
    vault *= 0.86 + 0.14 * seam;
    // 顶部暖光
    vault += vec3(0.38, 0.2, 0.06) * smoothstep(0.35, 0.95, v) * 0.45;
    col = vault;
  }

  // 前上方双联天窗（两块并列玻璃天窗）
  vec3 skyDir = normalize(vec3(-0.12, 0.48, -0.87));
  if (dot(d, skyDir) > 0.3) {
    vec2 lp = localTangent(d, skyDir);
    for (int i = 0; i < 2; i++) {
      float ox = (float(i) - 0.5) * 0.135;
      vec2 sp = vec2(abs(lp.x - ox), abs(lp.y));
      float frame = (1.0 - smoothstep(0.052, 0.064, sp.x)) * (1.0 - smoothstep(0.1, 0.115, sp.y));
      float glass = (1.0 - smoothstep(0.042, 0.052, sp.x)) * (1.0 - smoothstep(0.088, 0.102, sp.y));
      float bar = max(1.0 - smoothstep(0.005, 0.012, sp.x), 1.0 - smoothstep(0.005, 0.012, abs(lp.y))) * glass;
      vec3 glassCol = mix(vec3(1.0, 1.06, 1.12), vec3(1.55, 1.52, 1.36), smoothstep(0.1, 0.0, sp.y));
      glassCol *= 0.9 + 0.15 * fbm2(vec2(lp.x * 18.0, lp.y * 18.0) + 3.0, 3);
      col += vec3(0.35, 0.3, 0.2) * (1.0 - smoothstep(0.06, 0.22, max(sp.x, sp.y * 0.6))) * 0.45;
      col = mix(col, vec3(0.06, 0.028, 0.01), frame * 0.95);
      col = mix(col, mix(glassCol, vec3(0.1, 0.05, 0.02), bar * 0.9), glass);
    }
  }

  // 顶棚暖色射灯（两圈）
  for (int i = 0; i < 12; i++) {
    float a = (float(i) + 0.5) / 12.0 * TAU;
    float elev = (i % 2 == 0) ? 0.62 : 0.8;
    vec3 ld = normalize(vec3(cos(a) * cos(elev), sin(elev), sin(a) * cos(elev)));
    float dd = max(dot(d, ld), 0.0);
    col += vec3(2.6, 1.6, 0.7) * pow(dd, 480.0);
    col += vec3(0.42, 0.23, 0.08) * pow(dd, 26.0) * 0.65;
  }

  // 暖色氛围
  col = mix(col, vec3(0.2, 0.11, 0.035), 0.045);
  col *= 0.85 + 0.15 * smoothstep(-0.95, -0.4, h);
  return col;
}
`
  }
];

/**
 * 构建完整片元着色器
 * @param {Object} scene 场景配置
 * @returns {String} 片元着色器源码
 */
export function buildSkyFragmentShader(scene) {
  return `${COMMON_GLSL}
${scene.shader}

void main() {
  vec3 dir = normalize(equirectDir(vUv));
  vec3 col = renderScene(dir);
  if (uThumb > 0.5) col = thumbnailEncode(col);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;
}