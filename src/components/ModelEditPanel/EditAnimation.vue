<template>
  <div class="anim-panel">
    <!-- 顶部标题栏 -->
    <div class="anim-topbar">
      <div class="topbar-title">
        <span class="title">模型动画</span>
        <span class="count-chip">{{ animationChip }}</span>
      </div>
      <el-tooltip content="开启或关闭模型内置动画播放" placement="bottom" :show-after="300">
        <el-switch v-model="config.visible" @change="onChangeAnimationSwitch" />
      </el-tooltip>
    </div>

    <el-scrollbar class="anim-scroll">
      <div class="anim-list-wrap">
        <!-- 动画列表 -->
        <section class="anim-card" :class="{ 'is-on': state.modelAnimation.length > 0 }" style="--accent: #7c6cf6">
          <header class="card-head static">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><Film /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">动画列表</div>
                <div class="head-desc">选择模型内置动画片段进行播放</div>
              </div>
            </div>
            <div class="head-right">
              <span class="type-chip">{{ config.animationName || "未选择" }}</span>
            </div>
          </header>

          <div class="card-body list-body">
            <el-scrollbar v-if="state.modelAnimation.length" class="clip-scroll" max-height="236px">
              <div class="clip-list">
                <button
                  v-for="animation in state.modelAnimation"
                  :key="animation.name"
                  type="button"
                  class="clip-item"
                  :class="{ 'is-active': config.animationName == animation.name }"
                  @click="onChangeAnimationType(animation)"
                >
                  <span class="clip-icon">
                    <el-icon :size="13"><VideoPlay /></el-icon>
                  </span>
                  <span class="clip-name">{{ animation.name }}</span>
                  <span v-if="getDuration(animation)" class="clip-duration">{{ getDuration(animation) }}</span>
                  <el-icon v-if="config.animationName == animation.name" class="clip-check" :size="15">
                    <Check />
                  </el-icon>
                </button>
              </div>
            </el-scrollbar>

            <div v-else class="empty-card">
              <span class="empty-icon">
                <el-icon :size="22"><VideoPlay /></el-icon>
              </span>
              <div class="empty-title">暂无动画</div>
              <div class="empty-desc">当前模型未包含内置动画片段，可导入带动画的 GLB / FBX 模型后重试</div>
            </div>
          </div>
        </section>

        <!-- 动画配置 -->
        <section class="anim-card" :class="{ 'is-on': config.visible }" style="--accent: #22c55e">
          <header class="card-head static">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><Switch /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">动画配置</div>
                <div class="head-desc">循环方式、播放速度与动作幅度</div>
              </div>
            </div>
            <div class="head-right">
              <span class="type-chip">{{ loopLabel }}</span>
            </div>
          </header>

          <div class="card-body">
            <div v-if="!config.visible" class="state-hint">
              <el-icon><InfoFilled /></el-icon>
              <span>开启顶部动画开关后，可调节参数并实时预览</span>
            </div>

            <div class="anim-controls" :class="{ 'is-disabled': !!optionDisabled }">
              <!-- 循环方式 -->
              <div class="anim-row">
                <div class="row-label">
                  <span>循环方式</span>
                  <el-tooltip content="控制动画播放结束后的循环行为" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <div class="seg-group">
                  <button
                    v-for="item in LOOP_OPTIONS"
                    :key="item.value"
                    type="button"
                    class="seg-btn"
                    :class="{ active: config.loop === item.value }"
                    :disabled="!!optionDisabled"
                    @click="onSelectLoop(item.value)"
                  >
                    {{ item.label }}
                  </button>
                </div>
              </div>

              <!-- 播放速度 -->
              <div class="anim-row">
                <div class="row-label">
                  <span>播放速度</span>
                  <el-tooltip content="调节动画播放速率，1 为原始速度，0 为暂停" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <el-slider
                  class="row-slider"
                  v-model="config.timeScale"
                  :min="0"
                  :max="1"
                  :step="0.01"
                  :show-tooltip="false"
                  :disabled="!!optionDisabled"
                  @change="onUpdateAnimation"
                />
                <div class="num-box">
                  <button
                    type="button"
                    class="num-btn"
                    :disabled="!!optionDisabled"
                    @click="nudgeValue('timeScale', 0, 1, 0.01, onUpdateAnimation, -1)"
                  >
                    −
                  </button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(config.timeScale, 0.01)"
                    :min="0"
                    :max="1"
                    :step="0.01"
                    :disabled="!!optionDisabled"
                    @change="e => onNumberChange('timeScale', 0, 1, 0.01, onUpdateAnimation, e)"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button
                    type="button"
                    class="num-btn"
                    :disabled="!!optionDisabled"
                    @click="nudgeValue('timeScale', 0, 1, 0.01, onUpdateAnimation, 1)"
                  >
                    +
                  </button>
                </div>
              </div>

              <!-- 动作幅度 -->
              <div class="anim-row">
                <div class="row-label">
                  <span>动作幅度</span>
                  <el-tooltip content="控制动画对模型骨骼的影响权重，1 为完整动作幅度" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <el-slider
                  class="row-slider"
                  v-model="config.weight"
                  :min="0"
                  :max="1"
                  :step="0.01"
                  :show-tooltip="false"
                  :disabled="!!optionDisabled"
                  @change="onUpdateAnimation"
                />
                <div class="num-box">
                  <button
                    type="button"
                    class="num-btn"
                    :disabled="!!optionDisabled"
                    @click="nudgeValue('weight', 0, 1, 0.01, onUpdateAnimation, -1)"
                  >
                    −
                  </button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(config.weight, 0.01)"
                    :min="0"
                    :max="1"
                    :step="0.01"
                    :disabled="!!optionDisabled"
                    @change="e => onNumberChange('weight', 0, 1, 0.01, onUpdateAnimation, e)"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button
                    type="button"
                    class="num-btn"
                    :disabled="!!optionDisabled"
                    @click="nudgeValue('weight', 0, 1, 0.01, onUpdateAnimation, 1)"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- 轴动画 -->
        <section class="anim-card" :class="{ 'is-on': config.rotationVisible }" style="--accent: #f59e0b">
          <header class="card-head" @click="onToggleRotation">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><Refresh /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">轴动画</div>
                <div class="head-desc">让模型绕指定坐标轴持续自转</div>
              </div>
            </div>
            <div class="head-right" @click.stop>
              <el-switch v-model="config.rotationVisible" @change="onRotationAnimation" />
            </div>
          </header>

          <Transition name="anim-fade">
            <div v-show="config.rotationVisible" class="card-body">
              <!-- 轴方向 -->
              <div class="anim-row" :class="{ 'is-disabled': !!optionRotation }">
                <div class="row-label">
                  <span>轴方向</span>
                  <el-tooltip content="选择模型自转所围绕的坐标轴" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <div class="seg-group">
                  <button
                    v-for="item in ROTATION_OPTIONS"
                    :key="item.value"
                    type="button"
                    class="seg-btn"
                    :class="{ active: config.rotationType === item.value }"
                    :disabled="!!optionRotation"
                    @click="onSelectRotationType(item.value)"
                  >
                    {{ item.label }}
                  </button>
                </div>
              </div>

              <!-- 旋转速度 -->
              <div class="anim-row" :class="{ 'is-disabled': !!optionRotation }">
                <div class="row-label">
                  <span>旋转速度</span>
                  <el-tooltip content="数值越大模型自转越快" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <el-slider
                  class="row-slider"
                  v-model="config.rotationSpeed"
                  :min="1"
                  :max="10"
                  :step="0.01"
                  :show-tooltip="false"
                  :disabled="!!optionRotation"
                  @input="onRotationAnimation"
                />
                <div class="num-box">
                  <button
                    type="button"
                    class="num-btn"
                    :disabled="!!optionRotation"
                    @click="nudgeValue('rotationSpeed', 1, 10, 0.01, onRotationAnimation, -1)"
                  >
                    −
                  </button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(config.rotationSpeed, 0.01)"
                    :min="1"
                    :max="10"
                    :step="0.01"
                    :disabled="!!optionRotation"
                    @change="e => onNumberChange('rotationSpeed', 1, 10, 0.01, onRotationAnimation, e)"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button
                    type="button"
                    class="num-btn"
                    :disabled="!!optionRotation"
                    @click="nudgeValue('rotationSpeed', 1, 10, 0.01, onRotationAnimation, 1)"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </Transition>
        </section>

        <div class="foot-note">模型需包含内置动画片段才可播放；轴动画独立于顶部动画开关运行。</div>
      </div>
    </el-scrollbar>
  </div>
</template>

<script setup>
import { reactive, computed, onMounted, getCurrentInstance } from "vue";
import { useMeshEditStore } from "@/store/meshEditStore";
import { UPDATE_MODEL } from "@/config/constant";

const store = useMeshEditStore();
const { $bus } = getCurrentInstance().proxy;

// 配置字段与旧版本保持完全一致，确保保存/预览/嵌入代码兼容
const config = reactive({
  visible: false,
  animationName: null, //动画名称
  loop: "LoopRepeat", // 循环方式 LoopOnce 执行一次 LoopRepeat 循环执行  LoopPingPong 来回执行
  timeScale: 1, // 播放速度
  weight: 1, // 动作幅度
  rotationVisible: false, //轴动画开关
  rotationType: "y", // 轴类型
  rotationSpeed: 1 // 旋转速度
});

const LOOP_OPTIONS = [
  { label: "只执行一次", value: "LoopOnce" },
  { label: "无限循环", value: "LoopRepeat" },
  { label: "来回循环", value: "LoopPingPong" }
];
const ROTATION_OPTIONS = [
  { label: "X 轴", value: "x" },
  { label: "Y 轴", value: "y" },
  { label: "Z 轴", value: "z" }
];

const optionDisabled = computed(() => {
  return config.visible ? "" : "disabled";
});
const optionRotation = computed(() => {
  return config.rotationVisible ? "" : "disabled";
});

const state = reactive({
  // 模型动画
  modelAnimation: computed(() => {
    if (store.modelApi) {
      return store.modelApi.modelAnimation;
    }
    return [];
  })
});

const animationChip = computed(() => {
  return state.modelAnimation.length ? `${state.modelAnimation.length} 个动画` : "暂无动画";
});
const loopLabel = computed(() => {
  return LOOP_OPTIONS.find(item => item.value === config.loop)?.label || "循环播放";
});

const getDuration = animation => {
  const duration = Number(animation?.duration);
  return Number.isFinite(duration) && duration > 0 ? `${duration.toFixed(2)}s` : "";
};

onMounted(() => {
  if (state.modelAnimation.length) {
    config.animationName = state.modelAnimation[0].name;
  }
  // 监听模型变化
  $bus.on(UPDATE_MODEL, () => {
    if (state.modelAnimation.length) {
      const animationName = state.modelAnimation[0].name;
      config.animationName = animationName;
    }
    // 重置动画数据
    Object.assign(config, {
      visible: false,
      loop: "LoopRepeat", // 循环方式 LoopOnce 执行一次 LoopRepeat 循环执行  LoopPingPong 来回执行
      timeScale: 1, // 播放速度
      weight: 1, // 动作幅度
      rotationVisible: false, //轴动画开关
      rotationType: "y", // 轴类型
      rotationSpeed: 1 // 旋转速度
    });
  });
});

// 动画开启/关闭
const onChangeAnimationSwitch = () => {
  const { visible } = config;
  if (visible) {
    onUpdateAnimation();
  } else {
    store.modelApi.onClearAnimation();
  }
};
// 选择动画
const onChangeAnimationType = ({ name }) => {
  config.animationName = name;
  store.modelApi.onStartModelAnimation(config);
};
// 更新模型状态
const onUpdateAnimation = () => {
  store.modelApi.onStartModelAnimation(config);
};

// 循环方式切换
const onSelectLoop = value => {
  if (config.loop === value) return;
  config.loop = value;
  onUpdateAnimation();
};

// 设置模型轴动画
const onRotationAnimation = () => {
  store.modelApi.onSetRotation(config);
};
// 设置模型轴动画类型
const onRotationType = () => {
  store.modelApi.onSetRotationType(config);
};
const onSelectRotationType = value => {
  if (config.rotationType === value) return;
  config.rotationType = value;
  onRotationType();
};
const onToggleRotation = () => {
  config.rotationVisible = !config.rotationVisible;
  onRotationAnimation();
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
.anim-panel {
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

.anim-topbar {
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

.anim-scroll {
  flex: 1;
  min-height: 0;

  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.anim-list-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 12px 20px;
}

.anim-card {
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
}

.card-body {
  padding: 4px 14px 12px 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.045);
}

.list-body {
  padding: 8px 10px 10px 12px;

  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.clip-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-right: 2px;
}

.clip-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 36px;
  padding: 0 10px 0 8px;
  box-sizing: border-box;
  border-radius: 8px;
  border: 1px solid transparent;
  background: rgba(255, 255, 255, 0.028);
  color: #c9cee0;
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.06);
  }

  &.is-active {
    background: rgba(124, 108, 246, 0.12);
    border-color: rgba(124, 108, 246, 0.38);
    box-shadow: inset 2px 0 0 #7c6cf6;

    .clip-name {
      color: #f1f3fb;
      font-weight: 600;
    }

    .clip-icon {
      color: #a99dfb;
      background: rgba(124, 108, 246, 0.16);
    }
  }
}

.clip-icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  color: #7f85a0;
  background: rgba(255, 255, 255, 0.05);
  transition: color 0.15s ease, background-color 0.15s ease;
}

.clip-name {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.clip-duration {
  flex-shrink: 0;
  font-size: 10.5px;
  color: #6f7489;
  font-variant-numeric: tabular-nums;
}

.clip-check {
  flex-shrink: 0;
  color: #a99dfb;
}

.empty-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 26px 16px;
  border-radius: 10px;
  border: 1px dashed #2a2e42;
  background: rgba(255, 255, 255, 0.015);
  text-align: center;
}

.empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  margin-bottom: 2px;
  border-radius: 13px;
  color: #7c6cf6;
  background: rgba(124, 108, 246, 0.12);
  border: 1px solid rgba(124, 108, 246, 0.25);
}

.empty-title {
  font-size: 13px;
  font-weight: 600;
  color: #e3e6f2;
}

.empty-desc {
  max-width: 240px;
  font-size: 11.5px;
  line-height: 1.6;
  color: #6c7188;
}

.state-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 4px 0 6px;
  padding: 7px 9px;
  border-radius: 8px;
  font-size: 11px;
  line-height: 1.5;
  color: #8d93ad;
  background: rgba(124, 108, 246, 0.08);
  border: 1px solid rgba(124, 108, 246, 0.2);

  .el-icon {
    flex-shrink: 0;
    color: #a99dfb;
  }
}

.anim-controls {
  transition: opacity 0.18s ease;

  &.is-disabled {
    opacity: 0.42;
    pointer-events: none;
  }
}

.anim-row {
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
  white-space: nowrap;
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

.anim-fade-enter-active,
.anim-fade-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.anim-fade-enter-from,
.anim-fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>