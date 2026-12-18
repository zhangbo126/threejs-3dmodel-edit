<template>
  <div class="bg-panel" v-zLoading="loading">
    <!-- 顶部标题栏 -->
    <div class="bg-topbar">
      <div class="topbar-title">
        <span class="title">背景</span>
        <span class="count-chip">{{ config.visible ? bgTypeLabel : "背景已隐藏" }}</span>
      </div>
      <el-tooltip content="开启或关闭场景背景显示，关闭时使用黑色背景" placement="bottom" :show-after="300">
        <el-switch v-model="config.visible" @change="onChangeBgSwitch" />
      </el-tooltip>
    </div>

    <el-scrollbar class="bg-scroll">
      <div class="bg-list">
        <!-- 图片背景 -->
        <section
          class="bg-card"
          :class="{ 'is-on': config.visible && config.type === 2, 'is-locked': !config.visible }"
          style="--accent: #38bdf8"
        >
          <header class="card-head" @click="onSelectType(2)">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><Picture /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">图片背景</div>
                <div class="head-desc">选择内置图片作为场景背景</div>
              </div>
            </div>
            <div class="head-right">
              <span class="check-dot" :class="{ active: config.visible && config.type === 2 }">
                <el-icon :size="12"><Check /></el-icon>
              </span>
            </div>
          </header>

          <Transition name="bg-fade">
            <div v-show="config.type === 2" class="card-body" :class="{ 'is-disabled': !config.visible }">
              <el-scrollbar class="bg-grid-scroll" max-height="248px">
                <div class="bg-grid">
                  <button
                    v-for="background in backgroundList"
                    :key="background.id"
                    type="button"
                    class="bg-thumb"
                    :class="{ active: activeBackgroundId == background.id }"
                    :disabled="!config.visible"
                    @click="onChangeImage(background)"
                  >
                    <el-image class="bg-thumb-img" :src="background.url" fit="cover">
                      <template #error>
                        <span class="thumb-error">暂无预览</span>
                      </template>
                    </el-image>
                    <span v-if="activeBackgroundId == background.id" class="thumb-check">
                      <el-icon :size="11"><Check /></el-icon>
                    </span>
                  </button>
                </div>
              </el-scrollbar>
            </div>
          </Transition>
        </section>

        <!-- 纯色背景 -->
        <section
          class="bg-card"
          :class="{ 'is-on': config.visible && config.type === 1, 'is-locked': !config.visible }"
          style="--accent: #f59e0b"
        >
          <header class="card-head" @click="onSelectType(1)">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><Brush /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">纯色背景</div>
                <div class="head-desc">使用自定义纯色填充场景背景</div>
              </div>
            </div>
            <div class="head-right">
              <span class="color-dot" :style="{ backgroundColor: bgColorHex }"></span>
              <span class="check-dot" :class="{ active: config.visible && config.type === 1 }">
                <el-icon :size="12"><Check /></el-icon>
              </span>
            </div>
          </header>

          <Transition name="bg-fade">
            <div v-show="config.type === 1" class="card-body" :class="{ 'is-disabled': !config.visible }">
              <div class="bg-row color-row">
                <div class="row-label">
                  <span>背景颜色</span>
                  <el-tooltip content="选择纯色背景的颜色，支持取色器与快捷色板" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <div class="color-controls">
                  <el-color-picker
                    size="small"
                    color-format="hex"
                    :predefine="BG_PICKER_PRESETS"
                    v-model="bgColorHex"
                    :disabled="!config.visible"
                    @change="onChangeColor"
                    @active-change="activeChangeColor"
                  />
                  <span class="hex-text">{{ bgColorHex.toUpperCase() }}</span>
                  <div class="preset-dots">
                    <el-tooltip
                      v-for="c in PRESET_BG_COLORS"
                      :key="c"
                      :content="c.toUpperCase()"
                      placement="top"
                      :show-after="400"
                    >
                      <button
                        type="button"
                        class="preset-dot"
                        :class="{ active: isSameColor(bgColorHex, c) }"
                        :style="{ backgroundColor: c }"
                        :disabled="!config.visible"
                        @click="onPresetColor(c)"
                      ></button>
                    </el-tooltip>
                  </div>
                </div>
              </div>
            </div>
          </Transition>
        </section>

        <!-- 全景天空 -->
        <section
          class="bg-card"
          :class="{ 'is-on': config.visible && config.type === 3, 'is-locked': !config.visible }"
          style="--accent: #7c6cf6"
        >
          <header class="card-head" @click="onSelectType(3)">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><CameraFilled /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">全景天空</div>
                <div class="head-desc">选择程序化全景或加载外部全景资源</div>
              </div>
            </div>
            <div class="head-right">
              <span class="check-dot" :class="{ active: config.visible && config.type === 3 }">
                <el-icon :size="12"><Check /></el-icon>
              </span>
            </div>
          </header>

          <Transition name="bg-fade">
            <div v-show="config.type === 3" class="card-body sky-body" :class="{ 'is-disabled': !config.visible }">
              <div class="group-title">
                <span>内置全景</span>
                <span class="group-count">{{ viewImageList.length }} 个场景</span>
                <i class="group-line"></i>
              </div>
              <el-scrollbar class="sky-scroll" max-height="236px">
                <div class="sky-grid">
                  <el-tooltip
                    v-for="view in viewImageList"
                    :key="view.id"
                    :content="view.name"
                    placement="top"
                    :show-after="350"
                  >
                    <button
                      type="button"
                      class="sky-item"
                      :class="{ active: activeViewImageId == view.id }"
                      :disabled="!config.visible"
                      @click="onChangeViewImage(view)"
                    >
                      <img
                        v-if="viewThumbnails[view.id]"
                        class="sky-img"
                        :src="viewThumbnails[view.id]"
                        :alt="view.name"
                      />
                      <span v-else class="sky-fallback">{{ view.name }}</span>
                      <span v-if="activeViewImageId == view.id" class="thumb-check">
                        <el-icon :size="11"><Check /></el-icon>
                      </span>
                    </button>
                  </el-tooltip>
                </div>
              </el-scrollbar>

              <div class="group-title">
                <span>外部资源</span>
                <span class="group-hint">仅本地预览，不参与保存</span>
                <i class="group-line"></i>
              </div>
              <div class="upload-grid">
                <el-upload
                  class="upload-uploader"
                  action=""
                  accept=".jpg,.png,.hdr"
                  :show-file-list="false"
                  :auto-upload="false"
                  :on-change="onUploadTexture"
                >
                  <div class="upload-tile" :class="{ 'is-disabled': !config.visible }">
                    <el-icon :size="22"><UploadFilled /></el-icon>
                    <span class="upload-title">加载外部全景图</span>
                    <span class="upload-sub">JPG / PNG / HDR</span>
                  </div>
                </el-upload>
                <el-upload
                  class="upload-uploader"
                  action=""
                  accept=".mp4"
                  :show-file-list="false"
                  :auto-upload="false"
                  :on-change="onUploadTextureVideo"
                >
                  <div class="upload-tile" :class="{ 'is-disabled': !config.visible }">
                    <el-icon :size="22"><VideoCameraFilled /></el-icon>
                    <span class="upload-title">加载外部视频</span>
                    <span class="upload-sub">MP4 全景视频</span>
                  </div>
                </el-upload>
              </div>

              <div class="group-title">
                <span>全景参数</span>
                <i class="group-line"></i>
              </div>
              <div class="bg-row" :class="{ 'is-row-disabled': !config.visible }">
                <div class="row-label">
                  <span>强度</span>
                  <el-tooltip content="控制全景环境背景的亮度强度" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <el-slider
                  class="row-slider"
                  v-model="config.intensity"
                  :min="0"
                  :max="1"
                  :step="0.01"
                  :show-tooltip="false"
                  :disabled="!config.visible"
                  @input="onChangeViewConfig"
                />
                <div class="num-box">
                  <button
                    type="button"
                    class="num-btn"
                    :disabled="!config.visible"
                    @click="nudgeValue('intensity', 0, 1, 0.01, onChangeViewConfig, -1)"
                  >
                    −
                  </button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(config.intensity, 0.01)"
                    :min="0"
                    :max="1"
                    :step="0.01"
                    :disabled="!config.visible"
                    @change="e => onNumberChange('intensity', 0, 1, 0.01, onChangeViewConfig, e)"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button
                    type="button"
                    class="num-btn"
                    :disabled="!config.visible"
                    @click="nudgeValue('intensity', 0, 1, 0.01, onChangeViewConfig, 1)"
                  >
                    +
                  </button>
                </div>
              </div>
              <div class="bg-row" :class="{ 'is-row-disabled': !config.visible }">
                <div class="row-label">
                  <span>模糊</span>
                  <el-tooltip content="控制全景背景的模糊程度，0 为清晰、1 为最模糊" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <el-slider
                  class="row-slider"
                  v-model="config.blurriness"
                  :min="0"
                  :max="1"
                  :step="0.01"
                  :show-tooltip="false"
                  :disabled="!config.visible"
                  @input="onChangeViewConfig"
                />
                <div class="num-box">
                  <button
                    type="button"
                    class="num-btn"
                    :disabled="!config.visible"
                    @click="nudgeValue('blurriness', 0, 1, 0.01, onChangeViewConfig, -1)"
                  >
                    −
                  </button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(config.blurriness, 0.01)"
                    :min="0"
                    :max="1"
                    :step="0.01"
                    :disabled="!config.visible"
                    @change="e => onNumberChange('blurriness', 0, 1, 0.01, onChangeViewConfig, e)"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button
                    type="button"
                    class="num-btn"
                    :disabled="!config.visible"
                    @click="nudgeValue('blurriness', 0, 1, 0.01, onChangeViewConfig, 1)"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </Transition>
        </section>

        <div class="foot-note">背景配置会随预览保存；外部上传资源仅支持本地预览。</div>
      </div>
    </el-scrollbar>
  </div>
</template>
<script setup>
import { ref, reactive, computed, watch, onBeforeUnmount } from "vue";
import * as THREE from "three";
import { useMeshEditStore } from "@/store/meshEditStore";
import { backgroundList, viewImageList } from "@/config/model.js";
import { getFileType, getAssetsFile } from "@/utils/utilityFunction";
import { getProceduralViewUrl, generateProceduralSkyThumbnailsAsync } from "@/utils/proceduralSky";
import { ElMessage } from "element-plus";

const props = defineProps({
  // 当前面板页签是否处于激活状态（未激活时不提前生成缩略图，避免占用首屏主线程）
  active: {
    type: Boolean,
    default: false
  }
});

const store = useMeshEditStore();
// 配置字段与旧版本保持完全一致，确保保存/预览/嵌入代码兼容
const config = reactive({
  visible: true,
  type: 3, //1 颜色 2 图片  3全景图
  image: getAssetsFile("image/model-bg-3.jpg"),
  // 默认全景：程序化全景（对应原 view-4 穹顶温室）
  viewImg: getProceduralViewUrl(4),
  color: "#000",
  blurriness: 1,
  intensity: 1
});

const loading = ref(false);
const activeBackgroundId = ref(3);
const activeViewImageId = ref(3);
// 程序化全景缩略图（由 GLSL 着色器实时生成）
const viewThumbnails = reactive({});
let thumbnailTask = null;
let thumbnailStarted = false;

// 仅在背景页签首次激活后，按帧渐进生成缩略图：单张生成完立即显示，不再一次性阻塞主线程
const startThumbnails = () => {
  if (thumbnailStarted) return;
  thumbnailStarted = true;
  thumbnailTask = generateProceduralSkyThumbnailsAsync(viewImageList, (sceneId, dataUrl) => {
    viewThumbnails[sceneId] = dataUrl;
  });
};

watch(
  () => props.active,
  active => {
    if (active) startThumbnails();
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  thumbnailTask?.cancel?.();
  thumbnailTask = null;
});

// 取色器预定义色板，仅使用合法 hex 值配合 color-format="hex"
const BG_PICKER_PRESETS = [
  "#000000",
  "#1f2937",
  "#1e3a8a",
  "#312e81",
  "#064e3b",
  "#ffffff",
  "#38bdf8",
  "#7c6cf6",
  "#f59e0b",
  "#ef4444"
];
const PRESET_BG_COLORS = ["#000000", "#ffffff", "#1e293b", "#312e81", "#0284c7", "#7c6cf6"];
const BG_TYPE_LABELS = {
  1: "纯色背景",
  2: "图片背景",
  3: "全景天空"
};
const bgTypeLabel = computed(() => BG_TYPE_LABELS[config.type] || "场景背景");

// 颜色统一以 hex 供取色器展示；未修改时 config.color 仍保持原始值，兼容旧数据
const bgColorHex = computed({
  get() {
    const raw = config.color || "#000";
    try {
      const color = new THREE.Color();
      color.set(raw);
      return `#${color.getHexString()}`;
    } catch (error) {
      return "#000000";
    }
  },
  set(value) {
    if (value) config.color = value;
  }
});

const isSameColor = (a, b) => String(a || "").toLowerCase() === String(b || "").toLowerCase();

//切换类型
const onChangeType = type => {
  Object.assign(config, {
    type,
    intensity: 1,
    blurriness: 1
  });
  switch (type) {
    case 1:
      store.modelApi.backgroundModules.onSetSceneColor(config.color);
      break;
    case 2:
      store.modelApi.backgroundModules.onSetSceneImage(config.image);
      break;
    case 3:
      store.modelApi.backgroundModules.onSetSceneViewImage(config);
      break;
    default:
      break;
  }
};
// 点击卡片头部切换背景类型（已选中或背景隐藏时不做处理，避免重复重置参数）
const onSelectType = type => {
  if (!config.visible || config.type === type) return;
  onChangeType(type);
};
//选择图片
const onChangeImage = ({ id, url }) => {
  config.image = url;
  activeBackgroundId.value = id;
  store.modelApi.backgroundModules.onSetSceneImage(url);
};
//选择全景图
const onChangeViewImage = async ({ id, url, viewImg }) => {
  try {
    loading.value = true;
    // 优先使用程序化全景虚拟地址，兼容旧数据结构
    config.viewImg = viewImg || url;
    activeViewImageId.value = id;
    await store.modelApi.backgroundModules.onSetSceneViewImage(config);
  } finally {
    loading.value = false;
    ElMessage.success("操作成功");
  }
};

// 上传外部图片
const onUploadTexture = async file => {
  const filePath = URL.createObjectURL(file.raw);
  // 外部资源不匹配内置列表，取消选中态
  activeViewImageId.value = -1;
  await store.modelApi.backgroundModules.onSetStorageViewImage(filePath, getFileType(file.name));
  URL.revokeObjectURL(filePath);
  ElMessage.success("操作成功");
};

//上传外部视频
const onUploadTextureVideo = async file => {
  activeViewImageId.value = -1;
  await store.modelApi.backgroundModules.onSetStorageViewVideo(file);
  ElMessage.success("操作成功");
};

// 颜色面板值发生变化
const activeChangeColor = color => {
  if (!color) return;
  config.color = color;
  store.modelApi.backgroundModules.onSetSceneColor(config.color);
};
//选择颜色
const onChangeColor = () => {
  if (!config.color) config.color = "#000000";
  store.modelApi.backgroundModules.onSetSceneColor(config.color);
};
const onPresetColor = color => {
  config.color = color;
  onChangeColor();
};

// 修改全景图配置
const onChangeViewConfig = () => {
  store.modelApi.backgroundModules.onSetSceneViewConfig(config);
};

const onChangeBgSwitch = () => {
  const { type, visible, image, viewImg } = config;
  if (!visible) return store.modelApi.backgroundModules.onSetSceneColor("#000");
  switch (type) {
    case 1:
      store.modelApi.backgroundModules.onSetSceneColor(config.color);
      break;
    case 2:
      store.modelApi.backgroundModules.onSetSceneImage(image);
      break;
    case 3:
      store.modelApi.backgroundModules.onSetSceneViewImage(config);
      break;
    default:
      break;
  }
};

// ============ 数值步进辅助 ============
const getPrecision = step => {
  const str = String(step);
  const idx = str.indexOf(".");
  return idx === -1 ? 0 : str.length - idx - 1;
};
const formatNum = (value, step = 0.01) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0";
  return num.toFixed(Math.min(getPrecision(step), 2));
};
const commitValue = (key, raw, min, max, step, handler) => {
  let num = Number(raw);
  if (raw === "" || raw === null || raw === undefined || !Number.isFinite(num)) {
    num = Number(config[key]) || 0;
  }
  num = Math.min(max, Math.max(min, num));
  const precision = Math.min(getPrecision(step), 3);
  const factor = Math.pow(10, precision);
  config[key] = Math.round(num * factor) / factor;
  handler();
};
const nudgeValue = (key, min, max, step, handler, direction) => {
  const current = Number(config[key]) || 0;
  commitValue(key, current + direction * step, min, max, step, handler);
};
const onNumberChange = (key, min, max, step, handler, event) => {
  commitValue(key, event.target.value, min, max, step, handler);
  event.target.value = formatNum(config[key], step);
};

defineExpose({
  config
});
</script>

<style lang="scss" scoped>
.bg-panel {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 88px);
  min-width: 380px;
  max-width: 380px;
  background: #12131a;
  color: #d8dbe6;
  font-size: 13px;
  user-select: none;
}

.bg-topbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 54px;
  padding: 0 14px 0 16px;
  box-sizing: border-box;
  background: linear-gradient(180deg, #1c1e2b 0%, #161822 100%);
  border-bottom: 1px solid #232637;

  .topbar-title {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .title {
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 0.5px;
    color: #f1f3fb;
  }

  .count-chip {
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    line-height: 16px;
    color: #a9b0d0;
    background: rgba(124, 108, 246, 0.14);
    border: 1px solid rgba(124, 108, 246, 0.28);
  }
}

.bg-scroll {
  flex: 1;
  min-height: 0;

  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.bg-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 12px 20px;
}

.bg-card {
  position: relative;
  border-radius: 12px;
  background: linear-gradient(180deg, #1a1c27 0%, #161822 100%);
  border: 1px solid #232637;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;

  &::before {
    content: "";
    position: absolute;
    left: 0;
    top: 14px;
    bottom: 14px;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: var(--accent, #7c6cf6);
    opacity: 0.22;
    transition: opacity 0.2s ease;
  }

  &.is-on {
    border-color: rgba(255, 255, 255, 0.1);
    box-shadow: 0 12px 28px -20px var(--accent, #7c6cf6), inset 0 1px 0 rgba(255, 255, 255, 0.04);

    &::before {
      opacity: 1;
      box-shadow: 0 0 12px var(--accent, #7c6cf6);
    }

    .head-icon {
      color: var(--accent, #7c6cf6);
      background: color-mix(in srgb, var(--accent, #7c6cf6) 14%, transparent);
      border-color: color-mix(in srgb, var(--accent, #7c6cf6) 32%, transparent);
    }
  }

  &.is-locked {
    &::before {
      opacity: 0.12;
    }

    .card-head {
      opacity: 0.55;
      pointer-events: none;
    }
  }
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 11px 14px 11px 16px;
  cursor: pointer;

  &.static {
    cursor: default;
  }
}

.head-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.head-icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  color: #8b90a8;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.06);
  transition: all 0.2s ease;
}

.head-text {
  min-width: 0;
}

.head-name {
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.3;
  color: #e8ebf5;
}

.head-desc {
  margin-top: 2px;
  font-size: 11px;
  color: #6f7489;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.head-right {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: 10px;
}

.color-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.35);
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.45);
}

.check-dot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  color: transparent;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid #303448;
  transition: all 0.2s ease;

  &.active {
    color: #0b1220;
    background: var(--accent, #7c6cf6);
    border-color: var(--accent, #7c6cf6);
    box-shadow: 0 0 10px -2px var(--accent, #7c6cf6);
  }
}

.card-body {
  padding: 4px 14px 12px 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.045);
  transition: opacity 0.18s ease;

  &.is-disabled {
    opacity: 0.42;
    pointer-events: none;
  }
}

// ============ 图片网格 ============
.bg-grid-scroll {
  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.bg-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  padding: 6px 2px 2px 0;
}

.bg-thumb {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  padding: 0;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #26293a;
  background: #0e0f15;
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;

  &:hover:not(:disabled) {
    border-color: var(--accent, #38bdf8);
    transform: translateY(-1px);
  }

  &.active {
    border-color: var(--accent, #38bdf8);
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent, #38bdf8) 45%, transparent),
      0 0 12px -4px var(--accent, #38bdf8);
  }

  &:disabled {
    cursor: not-allowed;
  }

  :deep(.el-image) {
    display: block;
    width: 100%;
    height: 100%;
  }

  :deep(img) {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
}

.thumb-error {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  font-size: 11px;
  color: #6c7188;
  background: radial-gradient(circle at 50% 35%, #242b4a 0%, #0e0f15 75%);
}

.thumb-check {
  position: absolute;
  right: 4px;
  top: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  color: #0b1220;
  background: var(--accent, #7c6cf6);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45);
}

// ============ 全景网格 ============
.sky-scroll {
  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.sky-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
  padding: 6px 2px 2px 0;
}

.sky-item {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  aspect-ratio: 1 / 1;
  padding: 0;
  border-radius: 9px;
  overflow: hidden;
  border: 1px solid #26293a;
  background: radial-gradient(circle at 50% 30%, #242b4a 0%, #0e0f15 75%);
  color: #8b90a8;
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;

  &:hover:not(:disabled) {
    border-color: var(--accent, #7c6cf6);
    transform: translateY(-1px);
  }

  &.active {
    border-color: var(--accent, #7c6cf6);
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent, #7c6cf6) 45%, transparent),
      0 0 12px -4px var(--accent, #7c6cf6);
  }

  &:disabled {
    cursor: not-allowed;
  }
}

.sky-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.sky-fallback {
  padding: 0 4px;
  font-size: 11px;
  line-height: 1.4;
  text-align: center;
  color: #8b90a8;
}

// ============ 外部资源 ============
.upload-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 6px 0 2px;
}

.upload-uploader {
  display: block;
  width: 100%;

  :deep(.el-upload) {
    display: block;
    width: 100%;
  }
}

.upload-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 86px;
  box-sizing: border-box;
  border-radius: 10px;
  border: 1px dashed #343850;
  background: rgba(255, 255, 255, 0.02);
  color: #8b90a8;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;

  &:hover {
    border-color: #7c6cf6;
    background: rgba(124, 108, 246, 0.08);
    color: #dfe3f2;

    .upload-title {
      color: #ffffff;
    }
  }

  &.is-disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
}

.upload-title {
  font-size: 12px;
  color: #c3c8dc;
  white-space: nowrap;
}

.upload-sub {
  font-size: 10px;
  color: #5f6480;
}

// ============ 参数行 ============
.bg-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 36px;
  padding: 1px 0;
  transition: opacity 0.18s ease;

  &.is-row-disabled {
    opacity: 0.42;
    pointer-events: none;
  }
}

.color-row {
  min-height: 40px;
}

.row-label {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  width: 76px;
  font-size: 12px;
  color: #a4a9bd;
  white-space: nowrap;
}

.tip-icon {
  font-size: 12px;
  color: #5f6480;
  cursor: help;

  &:hover {
    color: var(--accent, #7c6cf6);
  }
}

.group-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 10px 0 2px;
  font-size: 11px;
  letter-spacing: 0.5px;
  color: #6c7188;

  &:first-child {
    margin-top: 4px;
  }

  .group-line {
    flex: 1;
    height: 1px;
    background: linear-gradient(90deg, rgba(255, 255, 255, 0.08), transparent);
  }
}

.group-count {
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10px;
  color: #a9b0d0;
  background: rgba(124, 108, 246, 0.12);
  border: 1px solid rgba(124, 108, 246, 0.22);
}

.group-hint {
  font-size: 10.5px;
  color: #5f6480;
}

.row-slider {
  flex: 1;
  min-width: 0;
  margin: 0 2px;

  :deep(.el-slider__runway) {
    height: 4px;
    background-color: #2b2e3f;
  }

  :deep(.el-slider__bar) {
    height: 4px;
    background-color: var(--accent, #7c6cf6);
  }

  :deep(.el-slider__button-wrapper) {
    top: -11px;
    width: 26px;
    height: 26px;
  }

  :deep(.el-slider__button) {
    width: 12px;
    height: 12px;
    border: 2px solid var(--accent, #7c6cf6);
    background-color: #ffffff;
    box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.35);
  }
}

.num-box {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  width: 92px;
  height: 26px;
  border-radius: 7px;
  background: #0e0f15;
  border: 1px solid #26293a;
  overflow: hidden;
  transition: border-color 0.15s ease;

  &:focus-within {
    border-color: var(--accent, #7c6cf6);
  }
}

.num-btn {
  flex-shrink: 0;
  width: 20px;
  height: 100%;
  padding: 0;
  border: none;
  outline: none;
  background: transparent;
  color: #8b90a8;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background-color 0.15s ease, color 0.15s ease;

  &:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.08);
    color: #ffffff;
  }

  &:active:not(:disabled) {
    background: rgba(255, 255, 255, 0.14);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
}

.num-input {
  flex: 1;
  min-width: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  border: none;
  outline: none;
  background: transparent;
  color: #dfe3f2;
  font-size: 12px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  appearance: textfield;
  -moz-appearance: textfield;

  &::-webkit-outer-spin-button,
  &::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  &:disabled {
    cursor: not-allowed;
  }
}

.color-controls {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;

  :deep(.el-color-picker__trigger) {
    width: 28px;
    height: 26px;
    padding: 2px;
    border-radius: 7px;
    border: 1px solid #303448;
    background: #0e0f15;
    transition: border-color 0.15s ease;
  }

  :deep(.el-color-picker__trigger:hover) {
    border-color: var(--accent, #7c6cf6);
  }

  :deep(.el-color-picker__color) {
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: 4px;
  }

  :deep(.el-color-picker__color-inner) {
    border-radius: 3px;
  }

  :deep(.el-color-picker__icon) {
    display: none;
  }
}

.hex-text {
  flex-shrink: 0;
  width: 58px;
  font-size: 11px;
  color: #8a90a8;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.preset-dots {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 5px;
}

.preset-dot {
  width: 15px;
  height: 15px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.28);
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;

  &:hover:not(:disabled) {
    transform: scale(1.15);
  }

  &.active {
    box-shadow: 0 0 0 2px #12131a, 0 0 0 3.5px var(--accent, #7c6cf6);
  }

  &:disabled {
    cursor: not-allowed;
  }
}

.foot-note {
  padding: 2px 4px 0;
  font-size: 11px;
  line-height: 1.6;
  color: #5c6076;
  text-align: center;
}

.bg-fade-enter-active,
.bg-fade-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.bg-fade-enter-from,
.bg-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>