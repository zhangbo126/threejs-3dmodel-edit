<template>
  <div class="stage-panel">
    <!-- 顶部标题栏 -->
    <div class="stage-topbar">
      <div class="topbar-title">
        <span class="title">后期/操作</span>
        <span class="count-chip">{{ config.glow ? "辉光已开启" : "辉光已关闭" }}</span>
      </div>
      <el-tooltip content="恢复默认后期与模型操作参数" placement="bottom" :show-after="300">
        <el-button type="primary" size="small" round :icon="Refresh" @click="onInitialize">重置</el-button>
      </el-tooltip>
    </div>

    <el-scrollbar class="stage-scroll">
      <div class="stage-list">
        <!-- 辉光效果 -->
        <section class="stage-card" :class="{ 'is-on': config.glow }" style="--accent: #f59e0b">
          <header class="card-head" @click="onToggleGlow">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><Sunny /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">辉光效果</div>
                <div class="head-desc">为画面中高亮区域叠加柔和泛光</div>
              </div>
            </div>
            <div class="head-right" @click.stop>
              <el-tooltip
                content="注意：辉光效果十分耗费性能，大模型文件开启会有卡顿，请谨慎使用"
                placement="top"
                :show-after="300"
              >
                <el-icon class="warn-icon"><WarnTriangleFilled /></el-icon>
              </el-tooltip>
              <el-switch v-model="config.glow" @change="onChangeFlow" />
            </div>
          </header>

          <Transition name="stage-fade">
            <div v-show="config.glow" class="card-body">
              <!-- 辉光颜色 -->
              <div class="stage-row color-row">
                <div class="row-label">
                  <span>辉光颜色</span>
                  <el-tooltip content="辉光叠加时使用的发光颜色" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <div class="color-controls">
                  <el-color-picker
                    size="small"
                    color-format="hex"
                    :predefine="GLOW_PICKER_PRESETS"
                    v-model="config.color"
                    @change="onChangeColor"
                    @active-change="activeChangeColor"
                  />
                  <span class="hex-text">{{ glowColorLabel }}</span>
                  <div class="preset-dots">
                    <el-tooltip
                      v-for="c in PRESET_GLOW_COLORS"
                      :key="c"
                      :content="c.toUpperCase()"
                      placement="top"
                      :show-after="400"
                    >
                      <button
                        type="button"
                        class="preset-dot"
                        :class="{ active: isSameColor(config.color, c) }"
                        :style="{ backgroundColor: c }"
                        @click="onPresetColor(c)"
                      ></button>
                    </el-tooltip>
                  </div>
                </div>
              </div>

              <!-- 辉光强度 -->
              <div class="stage-row">
                <div class="row-label">
                  <span>强度</span>
                  <el-tooltip content="控制辉光整体的亮度强弱，数值越大发光越强" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <el-slider
                  class="row-slider"
                  v-model="config.strength"
                  :min="0"
                  :max="8"
                  :step="0.01"
                  :show-tooltip="false"
                  @input="onChangeFlow"
                />
                <div class="num-box">
                  <button type="button" class="num-btn" @click="nudgeValue('strength', 0, 8, 0.01, onChangeFlow, -1)">−</button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(config.strength, 0.01)"
                    :min="0"
                    :max="8"
                    :step="0.01"
                    @change="e => onNumberChange('strength', 0, 8, 0.01, onChangeFlow, e)"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button type="button" class="num-btn" @click="nudgeValue('strength', 0, 8, 0.01, onChangeFlow, 1)">+</button>
                </div>
              </div>

              <!-- 辉光半径 -->
              <div class="stage-row">
                <div class="row-label">
                  <span>半径</span>
                  <el-tooltip content="控制辉光向周围扩散的范围，数值越大光晕越宽" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <el-slider
                  class="row-slider"
                  v-model="config.radius"
                  :min="0"
                  :max="5"
                  :step="0.01"
                  :show-tooltip="false"
                  @input="onChangeFlow"
                />
                <div class="num-box">
                  <button type="button" class="num-btn" @click="nudgeValue('radius', 0, 5, 0.01, onChangeFlow, -1)">−</button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(config.radius, 0.01)"
                    :min="0"
                    :max="5"
                    :step="0.01"
                    @change="e => onNumberChange('radius', 0, 5, 0.01, onChangeFlow, e)"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button type="button" class="num-btn" @click="nudgeValue('radius', 0, 5, 0.01, onChangeFlow, 1)">+</button>
                </div>
              </div>

              <!-- 辉光阈值 -->
              <div class="stage-row">
                <div class="row-label">
                  <span>阈值</span>
                  <el-tooltip content="亮度超过阈值的区域才会产生辉光，调高可减少泛光面积" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <el-slider
                  class="row-slider"
                  v-model="config.threshold"
                  :min="0"
                  :max="1"
                  :step="0.01"
                  :show-tooltip="false"
                  @input="onChangeFlow"
                />
                <div class="num-box">
                  <button type="button" class="num-btn" @click="nudgeValue('threshold', 0, 1, 0.01, onChangeFlow, -1)">−</button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(config.threshold, 0.01)"
                    :min="0"
                    :max="1"
                    :step="0.01"
                    @change="e => onNumberChange('threshold', 0, 1, 0.01, onChangeFlow, e)"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button type="button" class="num-btn" @click="nudgeValue('threshold', 0, 1, 0.01, onChangeFlow, 1)">+</button>
                </div>
              </div>
            </div>
          </Transition>
        </section>

        <!-- 色调曝光度 -->
        <section class="stage-card is-on" style="--accent: #38bdf8">
          <header class="card-head static">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><Umbrella /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">色调曝光度</div>
                <div class="head-desc">调整渲染器整体明暗，不受辉光开关影响</div>
              </div>
            </div>
          </header>
          <div class="card-body">
            <div class="stage-row">
              <div class="row-label">
                <span>曝光度</span>
                <el-tooltip content="数值越大画面整体越亮，过曝会使高光区域发白" placement="top" :show-after="300">
                  <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                </el-tooltip>
              </div>
              <el-slider
                class="row-slider"
                v-model="config.toneMappingExposure"
                :min="0.5"
                :max="10"
                :step="0.01"
                :show-tooltip="false"
                @input="onChangeFlow"
              />
              <div class="num-box">
                <button type="button" class="num-btn" @click="nudgeValue('toneMappingExposure', 0.5, 10, 0.01, onChangeFlow, -1)">−</button>
                <input
                  class="num-input"
                  type="number"
                  :value="formatNum(config.toneMappingExposure, 0.01)"
                  :min="0.5"
                  :max="10"
                  :step="0.01"
                  @change="e => onNumberChange('toneMappingExposure', 0.5, 10, 0.01, onChangeFlow, e)"
                  @keydown.enter="e => e.target.blur()"
                />
                <button type="button" class="num-btn" @click="nudgeValue('toneMappingExposure', 0.5, 10, 0.01, onChangeFlow, 1)">+</button>
              </div>
            </div>
          </div>
        </section>

        <!-- 模型操作 -->
        <section class="stage-card" :class="{ 'is-on': modelCanOperate }" style="--accent: #22c55e">
          <header class="card-head static">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><Operation /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">模型操作</div>
                <div class="head-desc">拆分模型并通过坐标轴操控位置、旋转与缩放</div>
              </div>
            </div>
            <div class="head-right">
              <el-tooltip v-if="!modelCanOperate" content="当前模型不可进行以下操作" placement="top" :show-after="300">
                <el-icon class="warn-icon"><WarnTriangleFilled /></el-icon>
              </el-tooltip>
              <span class="type-chip" :class="{ 'is-warn': !modelCanOperate }">
                {{ modelCanOperate ? "可操作" : "当前模型不支持" }}
              </span>
            </div>
          </header>

          <div class="card-body">
            <!-- 模型分解 -->
            <div class="stage-row" :class="{ 'is-disabled': !!decomposeDisable }">
              <div class="row-label">
                <span>模型分解</span>
                <el-tooltip content="将多部件模型沿各自方向拆散，数值为分解距离" placement="top" :show-after="300">
                  <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                </el-tooltip>
              </div>
              <el-slider
                class="row-slider"
                v-model="config.decompose"
                :min="0"
                :max="800"
                :step="0.01"
                :show-tooltip="false"
                :disabled="!!decomposeDisable"
                @input="onChangeDecompose"
              />
              <div class="num-box">
                <button
                  type="button"
                  class="num-btn"
                  :disabled="!!decomposeDisable"
                  @click="nudgeValue('decompose', 0, 800, 0.01, onChangeDecompose, -1)"
                >
                  −
                </button>
                <input
                  class="num-input"
                  type="number"
                  :value="formatNum(config.decompose, 0.01)"
                  :min="0"
                  :max="800"
                  :step="0.01"
                  :disabled="!!decomposeDisable"
                  @change="e => onNumberChange('decompose', 0, 800, 0.01, onChangeDecompose, e)"
                  @keydown.enter="e => e.target.blur()"
                />
                <button
                  type="button"
                  class="num-btn"
                  :disabled="!!decomposeDisable"
                  @click="nudgeValue('decompose', 0, 800, 0.01, onChangeDecompose, 1)"
                >
                  +
                </button>
              </div>
            </div>

            <!-- 模型材质操作开关 -->
            <div class="stage-row" :class="{ 'is-disabled': !!moveDisable }">
              <div class="row-label">
                <span>材质操作</span>
                <el-tooltip
                  content="开启后可在场景中拖拽、旋转或缩放模型，关闭时恢复模型初始形态"
                  placement="top"
                  :show-after="300"
                >
                  <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                </el-tooltip>
              </div>
              <div class="row-control">
                <span class="row-hint">{{ config.manageFlag ? "场景中可操控模型" : "开启后可操控模型形态" }}</span>
                <el-switch v-model="config.manageFlag" :disabled="!!moveDisable" @change="onChangeStage" />
              </div>
            </div>

            <!-- 操作方式 -->
            <div class="stage-row" :class="{ 'is-disabled': !!manageDisable }">
              <div class="row-label">
                <span>操作方式</span>
                <el-tooltip content="选择场景中变换控制器的操作类型：拖拽位移、旋转或缩放" placement="top" :show-after="300">
                  <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                </el-tooltip>
              </div>
              <div class="seg-group">
                <button
                  v-for="item in TRANSFORM_OPTIONS"
                  :key="item.value"
                  type="button"
                  class="seg-btn"
                  :class="{ active: config.transformType === item.value }"
                  :disabled="!!manageDisable"
                  @click="onSelectTransform(item.value)"
                >
                  {{ item.label }}
                </button>
              </div>
            </div>
          </div>
        </section>

        <div class="foot-note">辉光会额外消耗渲染性能，建议按需开启；模型操作仅对支持拆分的网格模型生效。</div>
      </div>
    </el-scrollbar>
  </div>
</template>

<script setup>
import { reactive, computed, getCurrentInstance, onMounted } from "vue";
import { useMeshEditStore } from "@/store/meshEditStore";
import { UPDATE_MODEL } from "@/config/constant";
import { Refresh } from "@element-plus/icons-vue";

const store = useMeshEditStore();
const { $bus } = getCurrentInstance().proxy;

// 配置字段与旧版本保持完全一致，确保保存/预览/嵌入代码兼容
const config = reactive({
  glow: false,
  threshold: 0.05,
  strength: 0.6,
  radius: 1,
  decompose: 0,
  transformType: "translate",
  manageFlag: false,
  toneMappingExposure: 2,
  color: ""
});

// 默认辉光颜色（config.color 为空时用于界面展示与开启辉光时的兜底）
const DEFAULT_GLOW_COLOR = "#ffffff";
// 取色器预定义色板，仅使用合法 hex 值配合 color-format="hex"
const GLOW_PICKER_PRESETS = [
  "#ffffff",
  "#f5f5f5",
  "#ffd166",
  "#ff9f43",
  "#ff6b6b",
  "#ec4899",
  "#a855f7",
  "#7c6cf6",
  "#38bdf8",
  "#22c55e"
];
const PRESET_GLOW_COLORS = ["#ffffff", "#7c6cf6", "#38bdf8", "#22c55e", "#f59e0b", "#ff6b6b"];
const TRANSFORM_OPTIONS = [
  { label: "拖拽", value: "translate" },
  { label: "旋转", value: "rotate" },
  { label: "缩放", value: "scale" }
];

const decomposeDisable = computed(() => {
  const modelMaterialList = store.modelApi?.modelMaterialList || [];
  const decomposeMesh = modelMaterialList.filter(v => v.type == "Mesh");
  return decomposeMesh.length <= 1 || decomposeMesh.length != modelMaterialList.length || config.manageFlag ? "disabled" : "";
});
const moveDisable = computed(() => {
  const modelMaterialList = store.modelApi?.modelMaterialList || [];
  const decomposeMesh = modelMaterialList.filter(v => v.type == "Mesh");
  return decomposeMesh.length <= 1 || decomposeMesh.length != modelMaterialList.length ? "disabled" : "";
});
const manageDisable = computed(() => {
  return config.manageFlag ? "" : "disabled";
});
// 当前模型是否支持拆分与材质操作（仅用于界面状态提示）
const modelCanOperate = computed(() => {
  const modelMaterialList = store.modelApi?.modelMaterialList || [];
  const decomposeMesh = modelMaterialList.filter(v => v.type == "Mesh");
  return decomposeMesh.length > 1 && decomposeMesh.length == modelMaterialList.length;
});

const glowColorLabel = computed(() => {
  return (config.color || DEFAULT_GLOW_COLOR).toUpperCase();
});

onMounted(() => {
  $bus.on(UPDATE_MODEL, () => {
    Object.assign(config, {
      glow: false,
      threshold: 0.05,
      strength: 0.6,
      radius: 1,
      decompose: 0,
      transformType: "translate",
      manageFlag: false,
      toneMappingExposure: 2
    });
  });
});

// ============ 辉光 / 曝光 ============
const isSameColor = (a, b) => String(a || "").toLowerCase() === String(b || "").toLowerCase();

const onChangeColor = () => {
  if (!config.color) config.color = DEFAULT_GLOW_COLOR;
  store.modelApi.onSetFlowColor(config.color);
};
const activeChangeColor = color => {
  if (!color) return;
  config.color = color;
  store.modelApi.onSetFlowColor(config.color);
};
const onPresetColor = color => {
  config.color = color;
  store.modelApi.onSetFlowColor(color);
};
const onChangeFlow = () => {
  // 开启辉光但尚未选择颜色时补充默认色，避免预览端解析空颜色
  if (config.glow && !config.color) config.color = DEFAULT_GLOW_COLOR;
  store.modelApi.onSetUnrealBloomPass(config);
};
const onToggleGlow = () => {
  config.glow = !config.glow;
  onChangeFlow();
};

// ============ 模型操作 ============
const onChangeDecompose = () => {
  store.modelApi.setModelMeshDecompose(config);
};
const onChangeStage = () => {
  config.decompose = 0;
  store.modelApi.setModelMeshDrag(config);
};
const onChangeTransform = type => {
  store.modelApi.setTransformControlsType(type);
};
const onSelectTransform = type => {
  if (config.transformType === type) return;
  config.transformType = type;
  onChangeTransform(type);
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
  // 输入非法值时回显当前合法值
  event.target.value = formatNum(config[key], step);
};

// ============ 重置 ============
const onInitialize = () => {
  Object.assign(config, {
    glow: false,
    threshold: 0.05,
    strength: 0.6,
    radius: 1,
    decompose: 0,
    transformType: "translate",
    manageFlag: false,
    toneMappingExposure: 2
  });
  store.modelApi.initStageFlow();
};

const getStageConfig = () => {
  return {
    meshPositionList: store.modelApi.getMeshDragPosition(),
    ...config
  };
};
defineExpose({
  getStageConfig
});
</script>

<style lang="scss" scoped>
.stage-panel {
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

.stage-topbar {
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

.stage-scroll {
  flex: 1;
  min-height: 0;

  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.stage-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 12px 20px;
}

.stage-card {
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

.warn-icon {
  font-size: 15px;
  color: #f59e0b;
  cursor: help;
}

.type-chip {
  flex-shrink: 0;
  max-width: 140px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  line-height: 16px;
  color: #8f95b0;
  background: rgba(255, 255, 255, 0.045);
  border: 1px solid rgba(255, 255, 255, 0.07);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  &.is-warn {
    color: #fbbf24;
    background: rgba(245, 158, 11, 0.1);
    border-color: rgba(245, 158, 11, 0.25);
  }
}

.card-body {
  padding: 4px 14px 12px 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.045);
}

.stage-row {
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

  &:hover {
    transform: scale(1.15);
  }

  &.active {
    box-shadow: 0 0 0 2px #12131a, 0 0 0 3.5px var(--accent, #7c6cf6);
  }
}

.row-control {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.row-hint {
  min-width: 0;
  font-size: 11px;
  color: #6f7489;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.seg-group {
  flex: 1;
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: 8px;
  background: #0e0f15;
  border: 1px solid #26293a;
}

.seg-btn {
  flex: 1;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #8b90a8;
  font-size: 12px;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;

  &:hover:not(:disabled) {
    color: #dfe3f2;
  }

  &.active {
    background: color-mix(in srgb, var(--accent, #22c55e) 18%, transparent);
    color: #f1fff6;
    font-weight: 600;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent, #22c55e) 40%, transparent);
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

.stage-fade-enter-active,
.stage-fade-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.stage-fade-enter-from,
.stage-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>