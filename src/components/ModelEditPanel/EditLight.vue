<template>
  <div class="light-panel">
    <!-- 顶部标题栏 -->
    <div class="light-topbar">
      <div class="topbar-title">
        <span class="title">灯光控制</span>
        <span class="count-chip">{{ enabledCount }}/{{ panels.length }} 已启用</span>
      </div>
      <el-tooltip content="恢复默认灯光参数" placement="bottom" :show-after="300">
        <el-button type="primary" size="small" round :icon="Refresh" @click="onInitialize">重置</el-button>
      </el-tooltip>
    </div>

    <el-scrollbar class="light-scroll">
      <div class="light-list">
        <section
          v-for="panel in panels"
          :key="panel.key"
          class="light-card"
          :class="{ 'is-on': config[panel.enableKey] }"
          :style="{ '--accent': panel.accent }"
        >
          <!-- 卡片头部：点击空白处也可快速开关 -->
          <header class="card-head" @click="onToggleCard(panel)">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><component :is="panel.icon" /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">{{ panel.name }}</div>
                <div class="head-desc">{{ panel.desc }}</div>
              </div>
            </div>
            <div class="head-right" @click.stop>
              <span class="color-dot" :style="{ backgroundColor: config[panel.colorKey] }"></span>
              <el-switch v-model="config[panel.enableKey]" @change="panel.handler()" />
            </div>
          </header>

          <!-- 卡片内容：关闭时自动收起 -->
          <Transition name="light-fade">
            <div v-show="config[panel.enableKey]" class="card-body">
              <template v-for="(row, rIdx) in panel.rows" :key="rIdx">
                <!-- 分组标题 -->
                <div v-if="row.type === 'group'" class="group-title">
                  <span>{{ row.label }}</span>
                  <i class="group-line"></i>
                </div>

                <!-- 光源颜色 -->
                <div v-else-if="row.type === 'color'" class="light-row color-row">
                  <span class="row-label">光源颜色</span>
                  <div class="color-controls">
                    <el-color-picker
                      size="small"
                      color-format="hex"
                      :predefine="predefineColors"
                      v-model="config[panel.colorKey]"
                      @change="panel.handler()"
                      @active-change="val => onActiveColor(panel, val)"
                    />
                    <span class="hex-text">{{ (config[panel.colorKey] || "").toUpperCase() }}</span>
                    <div class="preset-dots">
                      <el-tooltip
                        v-for="c in PRESET_LIGHT_COLORS"
                        :key="c"
                        :content="c.toUpperCase()"
                        placement="top"
                        :show-after="400"
                      >
                        <button
                          type="button"
                          class="preset-dot"
                          :class="{ active: isSameColor(config[panel.colorKey], c) }"
                          :style="{ backgroundColor: c }"
                          @click="onPresetColor(panel, c)"
                        ></button>
                      </el-tooltip>
                    </div>
                  </div>
                </div>

                <!-- 滑杆 + 数值步进 -->
                <div v-else-if="row.type === 'slider'" class="light-row">
                  <div class="row-label">
                    <span>{{ row.label }}</span>
                    <el-tooltip v-if="row.tip" :content="row.tip" placement="top" :show-after="300">
                      <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                    </el-tooltip>
                  </div>
                  <el-slider
                    class="row-slider"
                    v-model="config[row.key]"
                    :min="row.min"
                    :max="row.max"
                    :step="row.step"
                    :show-tooltip="false"
                    @input="panel.handler()"
                  />
                  <div class="num-box">
                    <button type="button" class="num-btn" @click="nudgeValue(panel, row, -1)">−</button>
                    <input
                      class="num-input"
                      type="number"
                      :value="formatNum(config[row.key], row.step)"
                      :min="row.min"
                      :max="row.max"
                      :step="row.step"
                      @change="e => onNumberChange(panel, row, e)"
                      @keydown.enter="e => e.target.blur()"
                    />
                    <button type="button" class="num-btn" @click="nudgeValue(panel, row, 1)">+</button>
                  </div>
                </div>

                <!-- 开关组 -->
                <div
                  v-else-if="row.type === 'toggles'"
                  class="toggle-grid"
                  :class="{ 'is-single': row.items.length === 1 }"
                >
                  <div v-for="t in row.items" :key="t.key" class="toggle-tile">
                    <div class="toggle-text">
                      <el-icon :size="13"><component :is="t.icon" /></el-icon>
                      <span>{{ t.label }}</span>
                    </div>
                    <el-switch size="small" v-model="config[t.key]" @change="panel.handler()" />
                  </div>
                </div>
              </template>
            </div>
          </Transition>
        </section>

        <div class="foot-note">开启光源后可实时调节参数；关闭开关即可关闭对应光源。</div>
      </div>
    </el-scrollbar>
  </div>
</template>

<script setup>
import { reactive, computed, onMounted, getCurrentInstance } from "vue";
import { useMeshEditStore } from "@/store/meshEditStore";
import { PREDEFINE_COLORS, UPDATE_MODEL } from "@/config/constant";
import { Refresh } from "@element-plus/icons-vue";

const store = useMeshEditStore();
const { $bus } = getCurrentInstance().proxy;

// 配置字段与旧版本保持完全一致，确保保存/预览/嵌入代码兼容
const config = reactive({
  //环境光
  ambientLight: true,
  ambientLightColor: "#fff",
  ambientLightIntensity: 0.8,
  //平行光
  directionalLight: false,
  directionalLightHelper: true,
  directionalLightColor: "#fff",
  directionalLightIntensity: 5,
  directionalHorizontal: -1.26,
  directionalVertical: -3.85,
  directionalSistine: 2.98,
  directionShadow: true,
  //点光源
  pointLight: false,
  pointLightHelper: true,
  pointLightColor: "#1E90FF",
  pointLightIntensity: 10,
  pointHorizontal: -4.21,
  pointVertical: -4.1,
  pointDistance: 2.53,
  //聚光灯
  spotLight: false,
  spotLightColor: "#00BABD",
  spotLightIntensity: 900,
  spotHorizontal: -3.49,
  spotVertical: -4.37,
  spotSistine: 4.09,
  spotAngle: 0.5,
  spotPenumbra: 1,
  spotFocus: 1,
  spotCastShadow: true,
  spotLightHelper: true,
  spotDistance: 20
});

const predefineColors = PREDEFINE_COLORS;
// 常用光源色快捷色板
const PRESET_LIGHT_COLORS = ["#ffffff", "#ffe6bf", "#ffd166", "#ff9f43", "#ff6b6b", "#4fc3f7", "#3ddc97"];

const state = reactive({
  modelApi: computed(() => store.modelApi)
});

onMounted(() => {
  $bus.on(UPDATE_MODEL, () => {
    initLightData();
  });
});

// ============ 光照参数提交 ============
const changeAmbientLightColor = ambientLightColor => {
  config.ambientLightColor = ambientLightColor;
  state.modelApi.lightModules.onSetModelAmbientLight(config);
};
const onChangeAmbientLight = () => {
  state.modelApi.lightModules.onSetModelAmbientLight(config);
};

const changeDirectionalLightColor = directionalLightColor => {
  config.directionalLightColor = directionalLightColor;
  state.modelApi.lightModules.onSetModelDirectionalLight(config);
};
const onChangeDirectionalLight = () => {
  state.modelApi.lightModules.onSetModelDirectionalLight(config);
};

const changePointLightColor = pointLightColor => {
  config.pointLightColor = pointLightColor;
  state.modelApi.lightModules.onSetModelPointLight(config);
};
const onChangePointLight = () => {
  state.modelApi.lightModules.onSetModelPointLight(config);
};

const changeSpotLightColor = spotLightColor => {
  config.spotLightColor = spotLightColor;
  state.modelApi.lightModules.onSetModelSpotLight(config);
};
const onChangeSpotLight = () => {
  state.modelApi.lightModules.onSetModelSpotLight(config);
};

// ============ 面板结构描述（仅用于界面渲染） ============
const panels = [
  {
    key: "ambient",
    name: "环境光",
    desc: "均匀照亮整个场景的基础光",
    icon: "Odometer",
    accent: "#f59e0b",
    enableKey: "ambientLight",
    colorKey: "ambientLightColor",
    handler: onChangeAmbientLight,
    colorHandler: changeAmbientLightColor,
    rows: [
      { type: "color" },
      { type: "slider", label: "光照强度", key: "ambientLightIntensity", min: -5, max: 5, step: 0.01 }
    ]
  },
  {
    key: "directional",
    name: "平行光",
    desc: "模拟太阳等远距离平行光源",
    icon: "Sunny",
    accent: "#fbbf24",
    enableKey: "directionalLight",
    colorKey: "directionalLightColor",
    handler: onChangeDirectionalLight,
    colorHandler: changeDirectionalLightColor,
    rows: [
      { type: "color" },
      { type: "slider", label: "光照强度", key: "directionalLightIntensity", min: -5, max: 15, step: 0.01 },
      {
        type: "toggles",
        items: [
          { label: "投射阴影", key: "directionShadow", icon: "MoonNight" },
          { label: "显示辅助线", key: "directionalLightHelper", icon: "Aim" }
        ]
      },
      { type: "group", label: "光源位置" },
      {
        type: "slider",
        label: "水平方向",
        key: "directionalHorizontal",
        min: -10,
        max: 10,
        step: 0.01,
        tip: "控制光源绕场景水平旋转的角度（弧度）"
      },
      {
        type: "slider",
        label: "垂直方向",
        key: "directionalVertical",
        min: -10,
        max: 10,
        step: 0.01,
        tip: "控制光源上下俯仰的角度（弧度）"
      },
      {
        type: "slider",
        label: "光源距离",
        key: "directionalSistine",
        min: 0,
        max: 10,
        step: 0.01,
        tip: "光源到场景中心的距离"
      }
    ]
  },
  {
    key: "point",
    name: "点光源",
    desc: "从一点向四周发散的局部光源",
    icon: "Place",
    accent: "#3b82f6",
    enableKey: "pointLight",
    colorKey: "pointLightColor",
    handler: onChangePointLight,
    colorHandler: changePointLightColor,
    rows: [
      { type: "color" },
      { type: "slider", label: "光照强度", key: "pointLightIntensity", min: -20, max: 60, step: 0.1 },
      {
        type: "toggles",
        items: [{ label: "显示辅助线", key: "pointLightHelper", icon: "Aim" }]
      },
      { type: "group", label: "光源位置" },
      {
        type: "slider",
        label: "水平方向",
        key: "pointHorizontal",
        min: -10,
        max: 10,
        step: 0.11,
        tip: "控制光源绕场景水平旋转的角度（弧度）"
      },
      {
        type: "slider",
        label: "垂直方向",
        key: "pointVertical",
        min: -10,
        max: 10,
        step: 0.1,
        tip: "控制光源上下俯仰的角度（弧度）"
      },
      {
        type: "slider",
        label: "光源距离",
        key: "pointDistance",
        min: 0,
        max: 10,
        step: 0.1,
        tip: "光源到场景中心的距离"
      }
    ]
  },
  {
    key: "spot",
    name: "聚光灯",
    desc: "带锥形光束的定向聚光，适合突出主体",
    icon: "Aim",
    accent: "#22d3ee",
    enableKey: "spotLight",
    colorKey: "spotLightColor",
    handler: onChangeSpotLight,
    colorHandler: changeSpotLightColor,
    rows: [
      { type: "color" },
      { type: "slider", label: "光照强度", key: "spotLightIntensity", min: 0, max: 2000, step: 0.1 },
      {
        type: "toggles",
        items: [
          { label: "投射阴影", key: "spotCastShadow", icon: "MoonNight" },
          { label: "显示辅助线", key: "spotLightHelper", icon: "Aim" }
        ]
      },
      { type: "group", label: "光源位置" },
      {
        type: "slider",
        label: "水平方向",
        key: "spotHorizontal",
        min: -10,
        max: 10,
        step: 0.1,
        tip: "控制光源绕场景水平旋转的角度（弧度）"
      },
      {
        type: "slider",
        label: "垂直方向",
        key: "spotVertical",
        min: -10,
        max: 10,
        step: 0.1,
        tip: "控制光源上下俯仰的角度（弧度）"
      },
      {
        type: "slider",
        label: "光源距离",
        key: "spotSistine",
        min: 0,
        max: 10,
        step: 0.1,
        tip: "光源到场景中心的距离"
      },
      { type: "group", label: "光束参数" },
      {
        type: "slider",
        label: "照射范围",
        key: "spotAngle",
        min: 0,
        max: 2,
        step: 0.01,
        tip: "聚光灯锥形光束的张角，数值越大照射范围越广（弧度）"
      },
      {
        type: "slider",
        label: "边缘聚光度",
        key: "spotPenumbra",
        min: 0,
        max: 1,
        step: 0.01,
        tip: "光束边缘由亮到暗的过渡柔和程度，0 为硬边缘、1 为最柔和"
      },
      {
        type: "slider",
        label: "投影聚焦度",
        key: "spotFocus",
        min: 0,
        max: 3,
        step: 0.01,
        tip: "阴影贴图的聚焦程度，数值越大阴影边缘越清晰"
      },
      {
        type: "slider",
        label: "照射距离",
        key: "spotDistance",
        min: 1,
        max: 500,
        step: 1,
        tip: "聚光灯能够照亮的最远距离"
      }
    ]
  }
];

const enabledCount = computed(() => panels.filter(panel => config[panel.enableKey]).length);

// ============ 界面交互辅助 ============
// 点击卡片头部快速开关光源
const onToggleCard = panel => {
  config[panel.enableKey] = !config[panel.enableKey];
  panel.handler();
};

const isSameColor = (a, b) => String(a || "").toLowerCase() === String(b || "").toLowerCase();

// 取色器拖动过程中的实时回调
const onActiveColor = (panel, color) => {
  if (!color) return;
  config[panel.colorKey] = color;
  panel.colorHandler(color);
};

// 快捷色板取色
const onPresetColor = (panel, color) => {
  config[panel.colorKey] = color;
  panel.colorHandler(color);
};

// 步长对应的小数位数
const getPrecision = step => {
  const str = String(step);
  const idx = str.indexOf(".");
  return idx === -1 ? 0 : str.length - idx - 1;
};

const formatNum = (value, step) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0";
  return num.toFixed(Math.min(getPrecision(step), 2));
};

const commitValue = (panel, row, raw) => {
  let num = Number(raw);
  if (!Number.isFinite(num)) num = Number(config[row.key]) || 0;
  num = Math.min(row.max, Math.max(row.min, num));
  const precision = Math.min(getPrecision(row.step), 3);
  const factor = Math.pow(10, precision);
  config[row.key] = Math.round(num * factor) / factor;
  panel.handler();
};

const nudgeValue = (panel, row, direction) => {
  const current = Number(config[row.key]) || 0;
  commitValue(panel, row, current + direction * row.step);
};

const onNumberChange = (panel, row, event) => {
  commitValue(panel, row, event.target.value);
  // 输入非法值时回显当前合法值
  event.target.value = formatNum(config[row.key], row.step);
};

// ============ 重置 ============
const initLightData = () => {
  Object.assign(config, {
    //环境光
    ambientLight: true,
    ambientLightColor: "#fff",
    ambientLightIntensity: 0.8,
    //平行光
    directionalLight: false,
    directionalLightHelper: true,
    directionalLightColor: "#fff",
    directionalLightIntensity: 5,
    directionalHorizontal: -1.26,
    directionalVertical: -3.85,
    directionalSistine: 2.98,
    directionShadow: true,
    //点光源
    pointLight: false,
    pointLightHelper: true,
    pointLightColor: "#1E90FF",
    pointLightIntensity: 10,
    pointHorizontal: -4.21,
    pointVertical: -4.1,
    pointDistance: 2.53,
    //聚光灯
    spotLight: false,
    spotLightColor: "#00BABD",
    spotLightIntensity: 900,
    spotHorizontal: -3.49,
    spotVertical: -4.37,
    spotSistine: 4.09,
    spotAngle: 0.5,
    spotPenumbra: 1,
    spotFocus: 1,
    spotCastShadow: true,
    spotLightHelper: true,
    spotDistance: 20
  });
};

const onInitialize = () => {
  initLightData();
  state.modelApi.lightModules.onResettingLight({ ambientLight: true });
};

defineExpose({
  config
});
</script>

<style lang="scss" scoped>
.light-panel {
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

.light-topbar {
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

.light-scroll {
  flex: 1;
  min-height: 0;

  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.light-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 12px 20px;
}

.light-card {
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
  }

  :deep(.el-switch) {
    --el-switch-on-color: var(--accent, #22c55e);
    --el-switch-off-color: #3a3e52;
  }
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 11px 14px 11px 16px;
  cursor: pointer;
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

  .is-on & {
    color: var(--accent, #7c6cf6);
    background: color-mix(in srgb, var(--accent, #7c6cf6) 14%, transparent);
    border-color: color-mix(in srgb, var(--accent, #7c6cf6) 32%, transparent);
  }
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
  gap: 9px;
  margin-left: 10px;
}

.color-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.35);
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.45);
}

.card-body {
  padding: 4px 14px 12px 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.045);
}

.light-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 36px;
  padding: 1px 0;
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

  &:hover {
    background: rgba(255, 255, 255, 0.08);
    color: #ffffff;
  }

  &:active {
    background: rgba(255, 255, 255, 0.14);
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

.group-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 10px 0 2px;
  font-size: 11px;
  letter-spacing: 0.5px;
  color: #6c7188;

  .group-line {
    flex: 1;
    height: 1px;
    background: linear-gradient(90deg, rgba(255, 255, 255, 0.08), transparent);
  }
}

.toggle-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 6px 0 2px;

  &.is-single {
    grid-template-columns: 1fr;
  }
}

.toggle-tile {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 6px 8px 6px 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.028);
  border: 1px solid rgba(255, 255, 255, 0.055);
  font-size: 12px;
  color: #b6bbcf;
}

.toggle-text {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;

  .el-icon {
    flex-shrink: 0;
    color: #7f85a0;
  }
}

.foot-note {
  padding: 2px 4px 0;
  font-size: 11px;
  line-height: 1.6;
  color: #5c6076;
  text-align: center;
}

.light-fade-enter-active,
.light-fade-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.light-fade-enter-from,
.light-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>