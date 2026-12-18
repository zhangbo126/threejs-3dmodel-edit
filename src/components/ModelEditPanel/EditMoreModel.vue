<template>
  <div class="more-panel">
    <!-- 顶部标题栏 -->
    <div class="more-topbar">
      <div class="topbar-title">
        <span class="title">多模型配置</span>
        <span class="count-chip">{{ manyModelList.length ? `${manyModelList.length} 个模型` : "暂无模型" }}</span>
      </div>
    </div>

    <el-scrollbar class="more-scroll">
      <div class="more-list">
        <!-- 多模型列表 -->
        <section class="more-card is-on" style="--accent: #38bdf8">
          <header class="card-head static">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><Files /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">多模型列表</div>
                <div class="head-desc">点击切换场景中需要编辑的模型</div>
              </div>
            </div>
            <div class="head-right">
              <span class="type-chip">{{ selectedModelName }}</span>
            </div>
          </header>

          <div class="card-body list-body">
            <el-scrollbar v-if="manyModelList.length" class="model-scroll" max-height="200px">
              <div class="model-list">
                <div
                  v-for="item in manyModelList"
                  :key="item.uuid"
                  class="model-item"
                  :class="{ 'is-active': chooseModelUuid == item.uuid }"
                  @click="onChangeManyModel(item)"
                >
                  <span class="model-icon">
                    <el-icon :size="13"><Box /></el-icon>
                  </span>
                  <span class="model-name">{{ item.name }}</span>
                  <el-icon v-if="chooseModelUuid == item.uuid" class="model-check" :size="14">
                    <Check />
                  </el-icon>
                  <el-tooltip content="删除该模型" placement="top" :show-after="350">
                    <button
                      v-show="chooseModelUuid == item.uuid"
                      type="button"
                      class="icon-btn danger"
                      @click.stop="onDeleteManyModel(item.uuid)"
                    >
                      <el-icon :size="14"><Delete /></el-icon>
                    </button>
                  </el-tooltip>
                </div>
              </div>
            </el-scrollbar>

            <div v-else class="empty-card compact">
              <span class="empty-icon">
                <el-icon :size="20"><Files /></el-icon>
              </span>
              <div class="empty-title">暂无多模型</div>
              <div class="empty-desc">切换多模型“场景”并拖拽添加模型后，可在这里选择并编辑</div>
            </div>
          </div>
        </section>

        <!-- 模型编辑 -->
        <section class="more-card" :class="{ 'is-on': !!chooseModelUuid }" style="--accent: #22c55e">
          <header class="card-head static">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><Setting /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">模型编辑</div>
                <div class="head-desc">
                  {{ chooseModelUuid ? "调整当前模型的轴旋转、位置与缩放" : "选择模型后可调整轴旋转、位置与缩放" }}
                </div>
              </div>
            </div>
            <div class="head-right">
              <span class="type-chip">{{ chooseModelUuid ? selectedModelName : "未选择" }}</span>
            </div>
          </header>

          <div class="card-body">
            <template v-if="chooseModelUuid">
              <!-- 模型轴旋转 -->
              <div class="group-title">
                <span>模型轴旋转</span>
                <i class="group-line"></i>
                <button type="button" class="reset-link" @click="onResultModelRotate">
                  <el-icon :size="12"><Refresh /></el-icon>
                  <span>重置</span>
                </button>
              </div>
              <div class="axis-list">
                <div v-for="axis in AXIS_LIST" :key="axis.key" class="axis-row">
                  <span class="axis-tag">
                    <i class="axis-dot" :class="`axis-${axis.key}`"></i>
                    <span :class="`axis-text-${axis.key}`">{{ axis.label }}</span>
                  </span>
                  <div class="axis-actions">
                    <button
                      type="button"
                      class="axis-btn"
                      @click="onSetManyModelRotation(axis.key, 'left')"
                    >
                      <el-icon :size="12"><RefreshLeft /></el-icon>
                      <span>负向 90°</span>
                    </button>
                    <button
                      type="button"
                      class="axis-btn"
                      @click="onSetManyModelRotation(axis.key, 'right')"
                    >
                      <el-icon :size="12"><RefreshRight /></el-icon>
                      <span>正向 90°</span>
                    </button>
                  </div>
                </div>
              </div>

              <!-- 模型位置 -->
              <div class="group-title">
                <span>模型位置</span>
                <i class="group-line"></i>
                <button type="button" class="reset-link" @click="onResultModelPosition">
                  <el-icon :size="12"><Refresh /></el-icon>
                  <span>重置</span>
                </button>
              </div>
              <div v-for="row in POSITION_ROWS" :key="row.key" class="more-row">
                <div class="row-label">
                  <i class="axis-dot" :class="`axis-${row.key}`"></i>
                  <span>{{ row.label }}</span>
                  <el-tooltip :content="row.tip" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <el-slider
                  class="row-slider"
                  v-model="config.position[row.key]"
                  :min="-10"
                  :max="10"
                  :step="0.1"
                  :show-tooltip="false"
                  @input="onSetModelPosition"
                />
                <div class="num-box">
                  <button type="button" class="num-btn" @click="nudgePosition(row.key, -1)">−</button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(config.position[row.key], 0.1)"
                    min="-10"
                    max="10"
                    step="0.1"
                    @change="e => onPositionInput(row.key, e)"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button type="button" class="num-btn" @click="nudgePosition(row.key, 1)">+</button>
                </div>
              </div>

              <!-- 模型缩放 -->
              <div class="group-title">
                <span>模型缩放</span>
                <i class="group-line"></i>
              </div>
              <div class="more-row">
                <div class="row-label">
                  <span>缩放值</span>
                  <el-tooltip content="当前模型的整体缩放比例，范围 0.01 ~ 5" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <el-slider
                  class="row-slider"
                  v-model="config.scale"
                  :min="0.01"
                  :max="5"
                  :step="0.01"
                  :show-tooltip="false"
                  @input="onSetModelScale"
                />
                <div class="num-box">
                  <button type="button" class="num-btn" @click="nudgeScale(-1)">−</button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(config.scale, 0.01)"
                    min="0.01"
                    max="5"
                    step="0.01"
                    @change="onScaleInput"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button type="button" class="num-btn" @click="nudgeScale(1)">+</button>
                </div>
              </div>
            </template>

            <div v-else class="empty-card compact">
              <span class="empty-icon">
                <el-icon :size="20"><Setting /></el-icon>
              </span>
              <div class="empty-title">未选择模型</div>
              <div class="empty-desc">点击上方列表中的模型后，可在这里编辑其轴旋转、位置与缩放</div>
            </div>
          </div>
        </section>

        <div class="foot-note">修改会实时作用到当前模型；删除模型后需重新选择。</div>
      </div>
    </el-scrollbar>
  </div>
</template>
<script setup>
import { ref, reactive, computed } from "vue";
import { useMeshEditStore } from "@/store/meshEditStore";
import { ElMessage } from "element-plus";
import { Refresh, RefreshLeft, RefreshRight } from "@element-plus/icons-vue";

const store = useMeshEditStore();
// 当前选择的模型
const chooseModelUuid = ref(null);

// 配置字段与旧版本保持完全一致，确保保存/预览/嵌入代码兼容
const config = reactive({
  position: {
    x: 0,
    y: 0,
    z: 0
  },
  scale: 0
});

const manyModelList = computed(() => {
  const manyModelGroup = store.modelApi.manyModelGroup;
  const manyList = manyModelGroup.children.map(v => {
    return {
      name: v.name,
      uuid: v.uuid
    };
  });
  return manyList;
});

const selectedModelName = computed(() => {
  const target = manyModelList.value.find(v => v.uuid == chooseModelUuid.value);
  return target ? target.name : "未选择";
});

const AXIS_LIST = [
  { key: "x", label: "X 轴" },
  { key: "y", label: "Y 轴" },
  { key: "z", label: "Z 轴" }
];
const POSITION_ROWS = [
  { key: "x", label: "X 轴", tip: "模型在 X 轴方向的位置" },
  { key: "y", label: "Y 轴", tip: "模型在 Y 轴方向的位置" },
  { key: "z", label: "Z 轴", tip: "模型在 Z 轴方向的位置" }
];

// 选择模型
const onChangeManyModel = item => {
  chooseModelUuid.value = item.uuid;
  const data = store.modelApi.chooseManyModel(item.uuid) || {};
  Object.assign(config, {
    position: data.position || config.position,
    scale: data.scale ?? config.scale
  });
};

// 删除模型
const onDeleteManyModel = () => {
  store.modelApi.deleteManyModel(chooseModelUuid.value);
  ElMessage.success("删除成功");
  chooseModelUuid.value = null;
};

// 设置模型轴旋转
const onSetManyModelRotation = (type, direction) => {
  const flag = direction == "right" ? true : false;
  store.modelApi.setManyModelRotation(type, flag, chooseModelUuid.value);
};

// 重置模型轴配置
const onResultModelRotate = () => {
  store.modelApi.initManyModelRotation(chooseModelUuid.value);
};

// 修改模型位置
const onSetModelPosition = () => {
  store.modelApi.setManyModelPosition(config.position, chooseModelUuid.value);
};

// 重置当前模型位置
const onResultModelPosition = () => {
  const initPosition = store.modelApi.initManyModelPosition(chooseModelUuid.value);
  Object.assign(config, {
    position: initPosition
  });
};

// 设置模型缩放
const onSetModelScale = () => {
  store.modelApi.setManyModelScale(chooseModelUuid.value, config.scale);
};

// ============ 数值步进辅助 ============
const formatNum = (value, step = 0.1) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0";
  const precision = step >= 0.1 ? 2 : Math.min(String(step).split(".")[1]?.length || 0, 3);
  return num.toFixed(precision);
};

const commitPosition = (axis, raw) => {
  let num = Number(raw);
  if (raw === "" || raw === null || raw === undefined || !Number.isFinite(num)) {
    num = Number(config.position[axis]) || 0;
  }
  num = Math.min(10, Math.max(-10, num));
  config.position[axis] = Math.round(num * 10) / 10;
  onSetModelPosition();
};
const nudgePosition = (axis, direction) => {
  const current = Number(config.position[axis]) || 0;
  commitPosition(axis, current + direction * 0.1);
};
const onPositionInput = (axis, event) => {
  commitPosition(axis, event.target.value);
  event.target.value = formatNum(config.position[axis], 0.1);
};

const commitScale = raw => {
  let num = Number(raw);
  if (raw === "" || raw === null || raw === undefined || !Number.isFinite(num)) {
    num = Number(config.scale) || 0;
  }
  num = Math.min(5, Math.max(0.01, num));
  config.scale = Math.round(num * 100) / 100;
  onSetModelScale();
};
const nudgeScale = direction => {
  const current = Number(config.scale) || 0;
  commitScale(current + direction * 0.01);
};
const onScaleInput = event => {
  commitScale(event.target.value);
  event.target.value = formatNum(config.scale, 0.01);
};
</script>

<style lang="scss" scoped>
.more-panel {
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

.more-topbar {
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

.more-scroll {
  flex: 1;
  min-height: 0;

  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.more-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 12px 20px;
}

.more-card {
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

// ============ 模型列表 ============
.list-body {
  padding: 8px 10px 10px 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.045);

  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.model-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 2px;
}

.model-item {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 6px 0 8px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: rgba(255, 255, 255, 0.028);
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.06);
  }

  &.is-active {
    background: rgba(56, 189, 248, 0.12);
    border-color: rgba(56, 189, 248, 0.38);
    box-shadow: inset 2px 0 0 #38bdf8;

    .model-name {
      color: #f1f3fb;
      font-weight: 600;
    }

    .model-icon {
      color: #7dd3fc;
      background: rgba(56, 189, 248, 0.16);
    }
  }
}

.model-icon {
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

.model-name {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  color: #c9cee0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.model-check {
  flex-shrink: 0;
  color: #38bdf8;
}

.icon-btn {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #7f85a0;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.08);
    color: #dfe3f2;
  }

  &.danger:hover {
    background: rgba(248, 113, 113, 0.14);
    color: #f87171;
  }
}

// ============ 分组标题 / 重置 ============
.group-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 28px;
  margin: 10px 0 2px;
  font-size: 11px;
  letter-spacing: 0.5px;
  color: #6c7188;

  &:first-child {
    margin-top: 2px;
  }

  .group-line {
    flex: 1;
    height: 1px;
    background: linear-gradient(90deg, rgba(255, 255, 255, 0.08), transparent);
  }
}

.reset-link {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 9px;
  border-radius: 999px;
  border: 1px solid #2e3247;
  background: rgba(255, 255, 255, 0.03);
  color: #9ba1ba;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    color: #ffffff;
    border-color: rgba(124, 108, 246, 0.6);
    background: rgba(124, 108, 246, 0.16);
  }

  &:active {
    transform: scale(0.97);
  }
}

// ============ 轴旋转 ============
.axis-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 6px;
}

.axis-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 34px;
  padding: 0 8px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.028);
  border: 1px solid rgba(255, 255, 255, 0.045);
}

.axis-tag {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.axis-text-x {
  color: #f87171;
}

.axis-text-y {
  color: #4ade80;
}

.axis-text-z {
  color: #60a5fa;
}

.axis-dot {
  flex-shrink: 0;
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #7c6cf6;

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

.axis-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.axis-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 26px;
  padding: 0 9px;
  border-radius: 7px;
  border: 1px solid #2e3247;
  background: #0e0f15;
  color: #b5bacd;
  font-size: 11.5px;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    color: #ffffff;
    border-color: #22c55e;
    background: rgba(34, 197, 94, 0.12);
  }

  &:active {
    transform: scale(0.96);
  }
}

// ============ 参数行 ============
.more-row {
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

  &:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.08);
    color: #ffffff;
  }

  &:active:not(:disabled) {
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

// ============ 空状态 / 脚注 ============
.empty-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 24px 16px;
  border-radius: 10px;
  border: 1px dashed #2a2e42;
  background: rgba(255, 255, 255, 0.015);
  text-align: center;
}

.empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin-bottom: 2px;
  border-radius: 12px;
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
  max-width: 246px;
  font-size: 11.5px;
  line-height: 1.6;
  color: #6c7188;
}

.foot-note {
  padding: 2px 4px 0;
  font-size: 11px;
  line-height: 1.6;
  color: #5c6076;
  text-align: center;
}
</style>