/**
 * @file 程序化全景天空生成器
 * @description 纯代码生成 360° 全景环境纹理与缩略图，不依赖任何图片资源。
 * 通过 `procedural://view-N` 虚拟地址与原有 viewImg 配置字段保持完全兼容：
 * - 新配置保存该虚拟地址，预览/嵌入代码/编辑器均可识别并实时生成；
 * - 旧数据中保存的图片 URL 仍沿用原有 TextureLoader 加载逻辑。
 */

import * as THREE from "three";
import { SKY_VERTEX_SHADER, PROCEDURAL_SKY_SCENES, buildSkyFragmentShader } from "./proceduralSkyShaders";

// 全景虚拟资源地址前缀（N 为 1~16，对应原 view-N）
export const PROCEDURAL_VIEW_PREFIX = "procedural://view-";

// 主纹理与缩略图尺寸
const SKY_TEXTURE_WIDTH = 2048;
const SKY_TEXTURE_HEIGHT = 1024;
const THUMB_WIDTH = 320;
const THUMB_HEIGHT = 160;

let fullscreenPlaneGeometry = null;
const thumbnailCache = new Map();

/**
 * 获取 1~16 编号对应的全景虚拟地址
 * @param {Number} index 1~16
 * @returns {String} 虚拟资源地址
 */
export function getProceduralViewUrl(index) {
  return `${PROCEDURAL_VIEW_PREFIX}${index}`;
}

/**
 * 判断 viewImg 是否为程序化全景虚拟地址
 * @param {String} viewImg 视图地址
 * @returns {Boolean}
 */
export function isProceduralView(viewImg) {
  return typeof viewImg === "string" && viewImg.indexOf(PROCEDURAL_VIEW_PREFIX) === 0;
}

/**
 * 解析 viewImg，获取对应的程序化场景配置
 * @param {String} viewImg 视图地址
 * @returns {Object|null} 场景配置
 */
export function getProceduralScene(viewImg) {
  if (!isProceduralView(viewImg)) return null;
  const index = Number(viewImg.slice(PROCEDURAL_VIEW_PREFIX.length));
  if (!Number.isFinite(index)) return null;
  return PROCEDURAL_SKY_SCENES.find(item => item.id === index - 1) || null;
}

/**
 * 获取全屏面片几何体（共享）
 * @returns {THREE.PlaneGeometry}
 */
function getFullscreenPlane() {
  if (!fullscreenPlaneGeometry) {
    fullscreenPlaneGeometry = new THREE.PlaneGeometry(2, 2);
  }
  return fullscreenPlaneGeometry;
}

/**
 * 检测渲染器是否支持半浮点渲染目标（用于保存 HDR 太阳高光）
 * @param {THREE.WebGLRenderer} renderer 渲染器
 * @returns {Boolean}
 */
function supportsHDRTarget(renderer) {
  try {
    return !!(renderer && renderer.capabilities.isWebGL2 && renderer.extensions.has("EXT_color_buffer_float"));
  } catch (error) {
    return false;
  }
}

/**
 * 将程序化全景场景渲染到指定渲染目标
 * @param {THREE.WebGLRenderer} renderer 渲染器
 * @param {Object} sceneConfig 场景配置
 * @param {THREE.WebGLRenderTarget} target 渲染目标
 * @param {Boolean} isThumbnail 是否输出缩略图（内嵌色调映射与 sRGB 编码）
 */
function renderSceneToTarget(renderer, sceneConfig, target, isThumbnail) {
  const prevTarget = renderer.getRenderTarget();
  const prevAutoClear = renderer.autoClear;

  const quadScene = new THREE.Scene();
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uThumb: { value: isThumbnail ? 1 : 0 }
    },
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: buildSkyFragmentShader(sceneConfig),
    depthTest: false,
    depthWrite: false
  });
  const quadMesh = new THREE.Mesh(getFullscreenPlane(), material);
  quadMesh.frustumCulled = false;
  quadScene.add(quadMesh);

  renderer.setRenderTarget(target);
  renderer.render(quadScene, quadCamera);
  renderer.setRenderTarget(prevTarget);
  renderer.autoClear = prevAutoClear;

  quadScene.remove(quadMesh);
  material.dispose();
}

/**
 * 创建降级用的渐变全景纹理（WebGL 不可用时兜底）
 * @returns {THREE.CanvasTexture}
 */
function createFallbackSkyTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 0, 32);
  gradient.addColorStop(0, "#0b1d4d");
  gradient.addColorStop(0.5, "#3565b0");
  gradient.addColorStop(0.52, "#20324f");
  gradient.addColorStop(1, "#0b0d12");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 32);
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  return texture;
}

/**
 * 创建程序化全景纹理（同步生成，可直接用于 scene.background / scene.environment）
 * @param {THREE.WebGLRenderer} renderer 当前渲染器
 * @param {String|Object} viewOrScene 虚拟地址（procedural://view-N）或场景配置
 * @param {Object} [options] 可选项
 * @param {Number} [options.width=2048] 纹理宽度
 * @param {Number} [options.height=1024] 纹理高度
 * @returns {THREE.Texture|null} 等距柱状全景纹理
 */
export function createProceduralSkyTexture(renderer, viewOrScene, options = {}) {
  const sceneConfig = typeof viewOrScene === "object" && viewOrScene !== null ? viewOrScene : getProceduralScene(viewOrScene);
  if (!sceneConfig) return null;

  if (!renderer) {
    return createFallbackSkyTexture();
  }

  const width = options.width || SKY_TEXTURE_WIDTH;
  const height = options.height || SKY_TEXTURE_HEIGHT;
  const useHDR = supportsHDRTarget(renderer);

  const target = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: false,
    depthBuffer: false,
    stencilBuffer: false,
    type: useHDR ? THREE.HalfFloatType : THREE.UnsignedByteType
  });

  try {
    renderSceneToTarget(renderer, sceneConfig, target, false);
  } catch (error) {
    console.error("程序化全景渲染失败，已切换为渐变兜底:", error);
    target.dispose();
    return createFallbackSkyTexture();
  }

  const texture = target.texture;
  texture.name = `procedural-sky-${sceneConfig.id + 1}`;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.needsUpdate = true;

  // 纹理释放时同步释放其渲染目标，避免显存泄漏
  const originDispose = texture.dispose.bind(texture);
  let disposed = false;
  texture.dispose = () => {
    if (disposed) return;
    disposed = true;
    originDispose();
    target.dispose();
  };

  return texture;
}

/**
 * 批量生成程序化全景缩略图（DataURL），带内存缓存
 * @param {Array} sceneList 场景配置列表
 * @returns {Object} { [sceneId]: dataURL }
 */
export function generateProceduralSkyThumbnails(sceneList = PROCEDURAL_SKY_SCENES) {
  const result = {};
  const pendingList = [];

  // 兼容传入配置列表（config/model.js 的 viewImageList 只有 id/name/url/viewImg，没有 shader）
  // 统一解析为包含 shader 源数据的程序化场景配置
  const normalizedList = (Array.isArray(sceneList) ? sceneList : [])
    .map(item => {
      if (!item) return null;
      if (item.shader) return item;
      return PROCEDURAL_SKY_SCENES.find(scene => scene.id === item.id) || null;
    })
    .filter(Boolean);

  normalizedList.forEach(scene => {
    if (thumbnailCache.has(scene.id)) {
      result[scene.id] = thumbnailCache.get(scene.id);
    } else {
      pendingList.push(scene);
    }
  });

  if (!pendingList.length) return result;

  let renderer = null;
  let target = null;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false });
    renderer.setPixelRatio(1);
    renderer.setSize(THUMB_WIDTH, THUMB_HEIGHT, false);

    target = new THREE.WebGLRenderTarget(THUMB_WIDTH, THUMB_HEIGHT, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: false,
      depthBuffer: false,
      stencilBuffer: false
    });

    const pixels = new Uint8Array(THUMB_WIDTH * THUMB_HEIGHT * 4);
    const canvas = document.createElement("canvas");
    canvas.width = THUMB_WIDTH;
    canvas.height = THUMB_HEIGHT;
    const ctx = canvas.getContext("2d");
    const rowBytes = THUMB_WIDTH * 4;

    pendingList.forEach(scene => {
      renderSceneToTarget(renderer, scene, target, true);
      renderer.readRenderTargetPixels(target, 0, 0, THUMB_WIDTH, THUMB_HEIGHT, pixels);

      // WebGL 像素原点在左下角，写入画布前做垂直翻转
      const imageData = ctx.createImageData(THUMB_WIDTH, THUMB_HEIGHT);
      for (let y = 0; y < THUMB_HEIGHT; y++) {
        const srcOffset = (THUMB_HEIGHT - 1 - y) * rowBytes;
        imageData.data.set(pixels.subarray(srcOffset, srcOffset + rowBytes), y * rowBytes);
      }
      ctx.putImageData(imageData, 0, 0);

      const dataUrl = canvas.toDataURL("image/png");
      thumbnailCache.set(scene.id, dataUrl);
      result[scene.id] = dataUrl;
    });
  } catch (error) {
    console.error("程序化全景缩略图生成失败:", error);
  } finally {
    if (target) target.dispose();
    if (renderer) {
      renderer.dispose();
      if (typeof renderer.forceContextLoss === "function") renderer.forceContextLoss();
    }
  }

  return result;
}

/**
 * 渐进式生成程序化全景缩略图（异步分帧，避免同步渲染 16 张缩略图阻塞主线程）
 * 每个缩略图单独占用一个宏任务，生成完成立即通过 onUpdate 回调交付，UI 可边生成边展示。
 * @param {Array} sceneList 场景配置列表
 * @param {Function} onUpdate (sceneId, dataURL) => void 单张生成完成回调
 * @returns {{ cancel: Function }} 可取消句柄
 */
export function generateProceduralSkyThumbnailsAsync(sceneList = PROCEDURAL_SKY_SCENES, onUpdate) {
  let cancelled = false;
  let renderer = null;
  let target = null;
  let timerId = null;

  // 与同步版本一致：兼容 config/model.js 的精简配置项
  const normalizedList = (Array.isArray(sceneList) ? sceneList : [])
    .map(item => {
      if (!item) return null;
      if (item.shader) return item;
      return PROCEDURAL_SKY_SCENES.find(scene => scene.id === item.id) || null;
    })
    .filter(Boolean);

  // 已经命中缓存的直接回调，无需进入渲染队列
  const pendingList = [];
  normalizedList.forEach(scene => {
    if (thumbnailCache.has(scene.id)) {
      onUpdate && onUpdate(scene.id, thumbnailCache.get(scene.id));
    } else {
      pendingList.push(scene);
    }
  });

  const cleanup = () => {
    if (target) {
      target.dispose();
      target = null;
    }
    if (renderer) {
      renderer.dispose();
      if (typeof renderer.forceContextLoss === "function") renderer.forceContextLoss();
      renderer = null;
    }
  };

  if (!pendingList.length) {
    return { cancel: () => {} };
  }

  let pixels = null;
  let canvas = null;
  let ctx = null;
  let rowBytes = 0;

  const ensureResources = () => {
    if (renderer) return true;
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false });
    renderer.setPixelRatio(1);
    renderer.setSize(THUMB_WIDTH, THUMB_HEIGHT, false);
    target = new THREE.WebGLRenderTarget(THUMB_WIDTH, THUMB_HEIGHT, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: false,
      depthBuffer: false,
      stencilBuffer: false
    });
    pixels = new Uint8Array(THUMB_WIDTH * THUMB_HEIGHT * 4);
    canvas = document.createElement("canvas");
    canvas.width = THUMB_WIDTH;
    canvas.height = THUMB_HEIGHT;
    ctx = canvas.getContext("2d");
    rowBytes = THUMB_WIDTH * 4;
    return true;
  };

  const step = index => {
    timerId = null;
    if (cancelled) {
      cleanup();
      return;
    }
    if (index >= pendingList.length) {
      cleanup();
      return;
    }
    try {
      ensureResources();
      const scene = pendingList[index];
      renderSceneToTarget(renderer, scene, target, true);
      renderer.readRenderTargetPixels(target, 0, 0, THUMB_WIDTH, THUMB_HEIGHT, pixels);

      // WebGL 像素原点在左下角，写入画布前做垂直翻转
      const imageData = ctx.createImageData(THUMB_WIDTH, THUMB_HEIGHT);
      for (let y = 0; y < THUMB_HEIGHT; y++) {
        const srcOffset = (THUMB_HEIGHT - 1 - y) * rowBytes;
        imageData.data.set(pixels.subarray(srcOffset, srcOffset + rowBytes), y * rowBytes);
      }
      ctx.putImageData(imageData, 0, 0);
      const dataUrl = canvas.toDataURL("image/png");
      thumbnailCache.set(scene.id, dataUrl);
      if (!cancelled && onUpdate) onUpdate(scene.id, dataUrl);
    } catch (error) {
      console.error("程序化全景缩略图生成失败:", error);
      cleanup();
      return;
    }
    if (cancelled) {
      cleanup();
      return;
    }
    // 让出主线程，下一帧再处理下一张
    timerId = setTimeout(() => step(index + 1), 0);
  };

  timerId = setTimeout(() => step(0), 0);

  return {
    cancel() {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
      timerId = null;
      cleanup();
    }
  };
}

/**
 * 获取单个程序化全景缩略图
 * @param {Number} sceneId 场景 id（0~15）
 * @returns {String|null} dataURL
 */
export function getProceduralSkyThumbnail(sceneId) {
  if (thumbnailCache.has(sceneId)) return thumbnailCache.get(sceneId);
  const scene = PROCEDURAL_SKY_SCENES.find(item => item.id === sceneId);
  if (!scene) return null;
  const result = generateProceduralSkyThumbnails([scene]);
  return result[sceneId] || null;
}

/**
 * 释放共享的几何体缓存
 */
export function disposeProceduralSkyCache() {
  if (fullscreenPlaneGeometry) {
    fullscreenPlaneGeometry.dispose();
    fullscreenPlaneGeometry = null;
  }
  thumbnailCache.clear();
}