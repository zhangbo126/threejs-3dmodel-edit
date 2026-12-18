<template>
  <div class="attr-panel">
    <!-- 顶部标题栏 -->
    <div class="attr-topbar">
      <div class="topbar-title">
        <span class="title">辅助线/轴配置</span>
        <span class="count-chip">{{ config.visible ? "预览生效" : "预览隐藏" }}</span>
      </div>
      <el-tooltip
        content="关闭后，预览时将不应用辅助线以及模型位置/旋转配置"
        placement="bottom"
        :show-after="300"
      >
        <el-switch v-model="config.visible" @change="onChangeAttributeSwitch" />
      </el-tooltip>
    </div>

    <el-scrollbar class="attr-scroll">
      <div class="attr-list">
        <!-- 模型轴旋转 -->
        <section class="attr-card" :class="{ 'is-on': config.visible }" style="--accent: #7c6cf6">
          <header class="card-head static">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><Setting /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">模型轴旋转</div>
                <div class="head-desc">每次绕所选坐标轴旋转 90°</div>
              </div>
            </div>
            <div class="head-right">
              <button type="button" class="reset-link" :disabled="!config.visible" @click="onResultRotate">
                <el-icon :size="12"><Refresh /></el-icon>
                <span>重置</span>
              </button>
            </div>
          </header>

          <div class="card-body" :class="{ 'is-disabled': !!optionDisabled }">
            <div v-for="axis in AXIS_LIST" :key="axis.key" class="axis-row">
              <span class="axis-tag" :class="`axis-${axis.key}`">
                <i class="axis-dot" :class="`axis-${axis.key}`"></i>
                <span>{{ axis.label }}</span>
              </span>
              <div class="axis-btn-group">
                <button
                  type="button"
                  class="axis-btn"
                  :disabled="!!optionDisabled"
                  @click="onSetRotateOnAxis(axis.key, 'left')"
                >
                  <el-icon :size="14"><RefreshLeft /></el-icon>
                  <span>负向 90°</span>
                </button>
                <button
                  type="button"
                  class="axis-btn"
                  :disabled="!!optionDisabled"
                  @click="onSetRotateOnAxis(axis.key, 'right')"
                >
                  <el-icon :size="14"><RefreshRight /></el-icon>
                  <span>正向 90°</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- 模型位置 -->
        <section class="attr-card" :class="{ 'is-on': config.visible }" style="--accent: #38bdf8">
          <header class="card-head static">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><Location /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">模型位置</div>
                <div class="head-desc">以场景坐标为基准调整模型位置偏移</div>
              </div>
            </div>
            <div class="head-right">
              <button type="button" class="reset-link" :disabled="!config.visible" @click="onResultPosition">
                <el-icon :size="12"><Refresh /></el-icon>
                <span>重置</span>
              </button>
            </div>
          </header>

          <div class="card-body" :class="{ 'is-disabled': !!optionDisabled }">
            <div v-for="row in POSITION_ROWS" :key="row.key" class="attr-row">
              <div class="row-label">
                <i class="axis-dot" :class="`axis-${row.axis}`"></i>
                <span>{{ row.label }}</span>
              </div>
              <el-slider
                class="row-slider"
                v-model="config[row.key]"
                :min="-10"
                :max="10"
                :step="0.1"
                :show-tooltip="false"
                :disabled="!!optionDisabled"
                @input="onSetPosition"
              />
              <div class="num-box">
                <button
                  type="button"
                  class="num-btn"
                  :disabled="!!optionDisabled"
                  @click="nudgeValue(row.key, -10, 10, 0.1, onSetPosition, -1)"
                >
                  −
                </button>
                <input
                  class="num-input"
                  type="number"
                  :value="formatNum(config[row.key], 0.1)"
                  :min="-10"
                  :max="10"
                  :step="0.1"
                  :disabled="!!optionDisabled"
                  @change="e => onNumberChange(row.key, -10, 10, 0.1, onSetPosition, e)"
                  @keydown.enter="e => e.target.blur()"
                />
                <button
                  type="button"
                  class="num-btn"
                  :disabled="!!optionDisabled"
                  @click="nudgeValue(row.key, -10, 10, 0.1, onSetPosition, 1)"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- 网格辅助线 -->
        <section class="attr-card" :class="{ 'is-on': config.visible && config.gridHelper }" style="--accent: #f59e0b">
          <header class="card-head" @click="onToggleGrid">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><Grid /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">网格辅助线</div>
                <div class="head-desc">设置地面参考网格的位置、尺寸与颜色</div>
              </div>
            </div>
            <div class="head-right" @click.stop>
              <el-switch v-model="config.gridHelper" :disabled="!config.visible" @change="onChangeGridHelper" />
            </div>
          </header>

          <Transition name="attr-fade">
            <div v-show="config.gridHelper" class="card-body">
              <div class="group-title">
                <span>网格位置</span>
                <i class="group-line"></i>
              </div>
              <div v-for="row in GRID_ROWS" :key="row.key" class="attr-row" :class="{ 'is-disabled': !!gridDisabled }">
                <div class="row-label">
                  <i class="axis-dot" :class="`axis-${row.axis}`"></i>
                  <span>{{ row.label }}</span>
                </div>
                <el-slider
                  class="row-slider"
                  v-model="config[row.key]"
                  :min="-2"
                  :max="4"
                  :step="0.01"
                  :show-tooltip="false"
                  :disabled="!!gridDisabled"
                  @input="onChangeGridHelper"
                />
                <div class="num-box">
                  <button
                    type="button"
                    class="num-btn"
                    :disabled="!!gridDisabled"
                    @click="nudgeValue(row.key, -2, 4, 0.01, onChangeGridHelper, -1)"
                  >
                    −
                  </button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(config[row.key], 0.01)"
                    :min="-2"
                    :max="4"
                    :step="0.01"
                    :disabled="!!gridDisabled"
                    @change="e => onNumberChange(row.key, -2, 4, 0.01, onChangeGridHelper, e)"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button
                    type="button"
                    class="num-btn"
                    :disabled="!!gridDisabled"
                    @click="nudgeValue(row.key, -2, 4, 0.01, onChangeGridHelper, 1)"
                  >
                    +
                  </button>
                </div>
              </div>

              <div class="group-title">
                <span>网格参数</span>
                <i class="group-line"></i>
              </div>
              <div class="split-row" :class="{ 'is-disabled': !!gridDisabled }">
                <div class="split-field">
                  <span class="split-label">大小</span>
                  <div class="num-box">
                    <button
                      type="button"
                      class="num-btn"
                      :disabled="!!gridDisabled"
                      @click="nudgeValue('size', 1, 40, 1, onChangeGridHelperSize, -1)"
                    >
                      −
                    </button>
                    <input
                      class="num-input"
                      type="number"
                      :value="formatNum(config.size, 1)"
                      :min="1"
                      :max="40"
                      :step="1"
                      :disabled="!!gridDisabled"
                      @change="e => onNumberChange('size', 1, 40, 1, onChangeGridHelperSize, e)"
                      @keydown.enter="e => e.target.blur()"
                    />
                    <button
                      type="button"
                      class="num-btn"
                      :disabled="!!gridDisabled"
                      @click="nudgeValue('size', 1, 40, 1, onChangeGridHelperSize, 1)"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div class="split-field">
                  <span class="split-label">分割数</span>
                  <div class="num-box">
                    <button
                      type="button"
                      class="num-btn"
                      :disabled="!!gridDisabled"
                      @click="nudgeValue('divisions', 1, 40, 1, onChangeGridHelperSize, -1)"
                    >
                      −
                    </button>
                    <input
                      class="num-input"
                      type="number"
                      :value="formatNum(config.divisions, 1)"
                      :min="1"
                      :max="40"
                      :step="1"
                      :disabled="!!gridDisabled"
                      @change="e => onNumberChange('divisions', 1, 40, 1, onChangeGridHelperSize, e)"
                      @keydown.enter="e => e.target.blur()"
                    />
                    <button
                      type="button"
                      class="num-btn"
                      :disabled="!!gridDisabled"
                      @click="nudgeValue('divisions', 1, 40, 1, onChangeGridHelperSize, 1)"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div class="attr-row color-row" :class="{ 'is-disabled': !!gridDisabled }">
                <div class="row-label">
                  <span>网格颜色</span>
                </div>
                <div class="color-controls">
                  <el-color-picker
                    size="small"
                    color-format="hex"
                    :predefine="GRID_PICKER_PRESETS"
                    v-model="gridColorHex"
                    :disabled="!!gridDisabled"
                    @change="onChangeGridHelper"
                    @active-change="activeChangeColor"
                  />
                  <span class="hex-text">{{ gridColorHex.toUpperCase() }}</span>
                  <div class="preset-dots">
                    <el-tooltip
                      v-for="c in PRESET_GRID_COLORS"
                      :key="c"
                      :content="c.toUpperCase()"
                      placement="top"
                      :show-after="400"
                    >
                      <button
                        type="button"
                        class="preset-dot"
                        :class="{ active: isSameColor(gridColorHex, c) }"
                        :style="{ backgroundColor: c }"
                        :disabled="!!gridDisabled"
                        @click="onPresetGridColor(c)"
                      ></button>
                    </el-tooltip>
                  </div>
                </div>
              </div>
            </div>
          </Transition>
        </section>

        <!-- 坐标轴辅助线 -->
        <section class="attr-card" :class="{ 'is-on': config.visible && config.axesHelper }" style="--accent: #22c55e">
          <header class="card-head" @click="onToggleAxes">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><Aim /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">坐标轴辅助线</div>
                <div class="head-desc">在模型底部原点显示 X / Y / Z 方向参考轴</div>
              </div>
            </div>
            <div class="head-right" @click.stop>
              <el-switch v-model="config.axesHelper" :disabled="!config.visible" @change="onChangeAxesHelper" />
            </div>
          </header>

          <Transition name="attr-fade">
            <div v-show="config.axesHelper" class="card-body">
              <div class="attr-row" :class="{ 'is-disabled': !!axesDisabled }">
                <div class="row-label">
                  <span>轴长度</span>
                  <el-tooltip content="坐标轴三根轴线从原点向外延伸的长度" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <el-slider
                  class="row-slider"
                  v-model="config.axesSize"
                  :min="1"
                  :max="10"
                  :step="0.2"
                  :show-tooltip="false"
                  :disabled="!!axesDisabled"
                  @input="onChangeAxesHelper"
                />
                <div class="num-box">
                  <button
                    type="button"
                    class="num-btn"
                    :disabled="!!axesDisabled"
                    @click="nudgeValue('axesSize', 1, 10, 0.2, onChangeAxesHelper, -1)"
                  >
                    −
                  </button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(config.axesSize, 0.2)"
                    :min="1"
                    :max="10"
                    :step="0.2"
                    :disabled="!!axesDisabled"
                    @change="e => onNumberChange('axesSize', 1, 10, 0.2, onChangeAxesHelper, e)"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button
                    type="button"
                    class="num-btn"
                    :disabled="!!axesDisabled"
                    @click="nudgeValue('axesSize', 1, 10, 0.2, onChangeAxesHelper, 1)"
                  >
                    +
                  </button>
                </div>
              </div>
              <div class="hint-line">坐标轴固定位于模型底部原点，显示状态会随配置保存并应用到预览。</div>
            </div>
          </Transition>
        </section>

        <div class="foot-note">关闭顶部开关后，预览将不应用辅助线及模型位置/旋转配置；网格与坐标轴可分别独立显示。</div>
      </div>
    </el-scrollbar>
  </div>
</template>

<script setup>
import { reactive, computed, onMounted, getCurrentInstance } from "vue";
import * as THREE from "three";
import { UPDATE_MODEL } from "@/config/constant";
import { useMeshEditStore } from "@/store/meshEditStore";

const store = useMeshEditStore();
const { $bus } = getCurrentInstance().proxy;

const DEFAULT_GRID_COLOR = "#c1c1c1";
// 配置字段与旧版本保持完全一致，确保保存/预览/嵌入代码兼容
const config = reactive({
  visible: true,
  gridHelper: false,
  x: 0,
  y: -0.59,
  z: -0.1,
  positionX: 0,
  positionY: -1,
  positionZ: 0,
  divisions: 18,
  size: 6,
  color: "rgb(193,193,193)",
  axesHelper: false,
  axesSize: 1.8
});

// 取色器预定义色板，仅使用合法 hex 值配合 color-format="hex"
const GRID_PICKER_PRESETS = [
  "#ffffff",
  "#c1c1c1",
  "#8c8c8c",
  "#1f1f1f",
  "#38bdf8",
  "#22c55e",
  "#7c6cf6",
  "#f59e0b",
  "#f97316",
  "#ec4899"
];
const PRESET_GRID_COLORS = ["#c1c1c1", "#ffffff", "#7c6cf6", "#38bdf8", "#22c55e", "#f59e0b"];
const AXIS_LIST = [
  { key: "x", label: "X 轴" },
  { key: "y", label: "Y 轴" },
  { key: "z", label: "Z 轴" }
];
const POSITION_ROWS = [
  { key: "positionX", label: "X 轴", axis: "x" },
  { key: "positionY", label: "Y 轴", axis: "y" },
  { key: "positionZ", label: "Z 轴", axis: "z" }
];
const GRID_ROWS = [
  { key: "x", label: "X 轴", axis: "x" },
  { key: "y", label: "Y 轴", axis: "y" },
  { key: "z", label: "Z 轴", axis: "z" }
];

const optionDisabled = computed(() => {
  return config.visible ? "" : "disabled";
});
const gridDisabled = computed(() => {
  const { visible, gridHelper } = config;
  return gridHelper && visible ? "" : "disabled";
});
const axesDisabled = computed(() => {
  const { visible, axesHelper } = config;
  return axesHelper && visible ? "" : "disabled";
});

// 网格颜色统一以 hex 供取色器展示；未修改时 config.color 仍保持原始值，兼容旧数据
const gridColorHex = computed({
  get() {
    const raw = config.color;
    if (!raw) return DEFAULT_GRID_COLOR;
    try {
      const color = new THREE.Color();
      color.set(raw);
      return `#${color.getHexString()}`;
    } catch (error) {
      return DEFAULT_GRID_COLOR;
    }
  },
  set(value) {
    if (value) config.color = value;
  }
});

onMounted(() => {
  $bus.on(UPDATE_MODEL, () => {
    // 重置辅助线数据
    Object.assign(config, {
      visible: true,
      gridHelper: false,
      x: 0,
      y: -0.59,
      z: -0.1,
      positionX: 0,
      positionY: -1,
      positionZ: 0,
      divisions: 18,
      size: 6,
      color: "rgb(193,193,193)",
      axesHelper: false,
      axesSize: 1.8
    });
  });
});
const onChangeAttributeSwitch = () => {};
// 设置模型轴角度
const onSetRotateOnAxis = (type, direction) => {
  const flag = direction == "right" ? true : false;
  store.modelApi.onSetModelRotateOnAxis(type, flag);
};

// 重置模型轴位置
const onResultRotate = () => {
  store.modelApi.onResultModelRotateOnAxis();
};

// 设置模型位置
const onSetPosition = () => {
  store.modelApi.onSetModelPosition(config);
};
// 重置模型位置
const onResultPosition = () => {
  config.positionX = 0;
  config.positionY = -1;
  config.positionZ = 0;
  store.modelApi.onResultModelPosition(config);
};

const activeChangeColor = color => {
  if (!color) return;
  config.color = color;
  store.modelApi.onSetModelGridHelper(config);
};
// 设置网格辅助线位置/颜色
const onChangeGridHelper = () => {
  store.modelApi.onSetModelGridHelper(config);
};
// 设置网格数量大小
const onChangeGridHelperSize = () => {
  store.modelApi.onSetModelGridHelperSize(config);
};
const onToggleGrid = () => {
  if (!config.visible) return;
  config.gridHelper = !config.gridHelper;
  onChangeGridHelper();
};
const isSameColor = (a, b) => String(a || "").toLowerCase() === String(b || "").toLowerCase();
const onPresetGridColor = color => {
  config.color = color;
  onChangeGridHelper();
};

//设置坐标轴辅助线
const onChangeAxesHelper = () => {
  store.modelApi.onSetModelAxesHelper(config);
};
const onToggleAxes = () => {
  if (!config.visible) return;
  config.axesHelper = !config.axesHelper;
  onChangeAxesHelper();
};

// ============ 数值步进辅助 ============
const getPrecision = step => {
  const str = String(step);
  const idx = str.indexOf(".");
  return idx === -1 ? 0 : str.length - idx - 1;
};
const formatNum = (value, step = 1) => {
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

const getAttributeConfig = () => {
  const { x, y, z } = store.modelApi.model.rotation;
  let rotationX = x;
  let rotationY = y;
  let rotationZ = z;
  return {
    ...config,
    rotationX,
    rotationY,
    rotationZ
  };
};
defineExpose({
  getAttributeConfig
});
</script>

<style lang="scss" scoped>
.attr-panel {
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

.attr-topbar {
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

.attr-scroll {
  flex: 1;
  min-height: 0;

  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.attr-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 12px 20px;
}

.attr-card {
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

.reset-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid rgba(124, 108, 246, 0.28);
  background: rgba(124, 108, 246, 0.1);
  color: #a99dfb;
  font-size: 11px;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, opacity 0.15s ease;

  &:hover:not(:disabled) {
    background: rgba(124, 108, 246, 0.2);
    border-color: rgba(124, 108, 246, 0.5);
    color: #ffffff;
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.4;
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

// ============ 模型轴旋转 ============
.axis-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 0;
}

.axis-tag {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  width: 56px;
  font-size: 12px;
  font-weight: 600;
  color: #c3c8dc;
  white-space: nowrap;
}

.axis-dot {
  flex-shrink: 0;
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #7c6cf6;
  box-shadow: 0 0 8px rgba(124, 108, 246, 0.55);

  &.axis-x {
    background: #f87171;
    box-shadow: 0 0 8px rgba(248, 113, 113, 0.55);
  }

  &.axis-y {
    background: #4ade80;
    box-shadow: 0 0 8px rgba(74, 222, 128, 0.55);
  }

  &.axis-z {
    background: #60a5fa;
    box-shadow: 0 0 8px rgba(96, 165, 250, 0.55);
  }
}

.axis-btn-group {
  flex: 1;
  min-width: 0;
  display: flex;
  gap: 6px;
}

.axis-btn {
  flex: 1;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 28px;
  padding: 0 6px;
  border-radius: 7px;
  border: 1px solid #292c3d;
  background: #0e0f15;
  color: #b6bbcf;
  font-size: 11.5px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;

  &:hover:not(:disabled) {
    border-color: rgba(124, 108, 246, 0.55);
    background: rgba(124, 108, 246, 0.1);
    color: #ffffff;
  }

  &:active:not(:disabled) {
    background: rgba(124, 108, 246, 0.18);
  }

  &:disabled {
    cursor: not-allowed;
  }
}

// ============ 滑杆 / 步进 / 颜色行 ============
.attr-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 36px;
  padding: 1px 0;
  transition: opacity 0.18s ease;

  &.is-disabled {
    opacity: 0.42;
    pointer-events: none;
  }
}

.row-label {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  width: 66px;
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

.split-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 0;
  transition: opacity 0.18s ease;

  &.is-disabled {
    opacity: 0.42;
    pointer-events: none;
  }
}

.split-field {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;

  .num-box {
    flex: 1;
    width: auto;
    min-width: 0;
  }
}

.split-label {
  flex-shrink: 0;
  font-size: 12px;
  color: #a4a9bd;
  white-space: nowrap;
}

.color-row {
  min-height: 40px;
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

.hint-line {
  margin-top: 4px;
  padding: 7px 9px;
  border-radius: 8px;
  font-size: 11px;
  line-height: 1.6;
  color: #6c7188;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.foot-note {
  padding: 2px 4px 0;
  font-size: 11px;
  line-height: 1.6;
  color: #5c6076;
  text-align: center;
}

.attr-fade-enter-active,
.attr-fade-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.attr-fade-enter-from,
.attr-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>