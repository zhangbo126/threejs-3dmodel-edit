<template>
  <div class="geo-panel">
    <!-- 顶部标题栏 -->
    <div class="geo-topbar">
      <div class="topbar-title">
        <span class="title">几何体模型</span>
        <span class="count-chip">{{ disabled ? `${geometryCount} 个几何体` : "未启用" }}</span>
      </div>
    </div>

    <el-scrollbar class="geo-scroll">
      <div class="geo-list">
        <template v-if="disabled">
          <!-- 几何体列表 -->
          <section class="geo-card is-on" style="--accent: #38bdf8">
            <header class="card-head static">
              <div class="head-left">
                <span class="head-icon">
                  <el-icon :size="17"><Box /></el-icon>
                </span>
                <div class="head-text">
                  <div class="head-name">几何体列表</div>
                  <div class="head-desc">选择网格即可调整对应的几何体参数</div>
                </div>
              </div>
              <div class="head-right">
                <span class="type-chip">{{ state.modelMaterialList.length }} 项</span>
              </div>
            </header>

            <div class="card-body list-body">
              <el-scrollbar v-if="state.modelMaterialList.length" class="mesh-scroll" max-height="212px">
                <div class="mesh-list">
                  <div
                    v-for="mesh in state.modelMaterialList"
                    :key="mesh.uuid"
                    class="mesh-item"
                    :class="{ 'is-active': state.selectMeshUuid == mesh.uuid }"
                    @click="onChangeMaterialType(mesh)"
                  >
                    <span class="mesh-icon">
                      <el-icon :size="13"><Box /></el-icon>
                    </span>
                    <span class="mesh-name">{{ mesh.name }}</span>
                    <el-icon v-if="state.selectMeshUuid == mesh.uuid" class="mesh-check" :size="14">
                      <Check />
                    </el-icon>
                    <el-tooltip content="删除该几何体" placement="top" :show-after="350">
                      <button
                        type="button"
                        class="icon-btn danger"
                        @click.stop="onDeleteGeometry(mesh.uuid)"
                      >
                        <el-icon :size="14"><Delete /></el-icon>
                      </button>
                    </el-tooltip>
                  </div>
                </div>
              </el-scrollbar>
              <div v-else class="empty-inline">暂无可编辑几何体</div>
            </div>
          </section>

          <!-- 几何体参数 -->
          <section class="geo-card" :class="{ 'is-on': geometryConfigList.length > 0 }" style="--accent: #22c55e">
            <header class="card-head static">
              <div class="head-left">
                <span class="head-icon">
                  <el-icon :size="17"><Setting /></el-icon>
                </span>
                <div class="head-text">
                  <div class="head-name">几何体参数</div>
                  <div class="head-desc">实时调整尺寸与分段等参数</div>
                </div>
              </div>
              <div class="head-right">
                <span class="type-chip">{{ config.type || "未选择" }}</span>
              </div>
            </header>

            <div class="card-body">
              <template v-if="activeGeometry && geometryRows.length">
                <div
                  v-for="row in geometryRows"
                  :key="row.key"
                  class="geo-row"
                  :class="{ 'is-toggle': row.type === 'boolean' }"
                >
                  <div class="row-label">
                    <span class="label-text">{{ getGeometryLabel(row.key) }}</span>
                    <el-tooltip :content="`几何体参数：${row.key}`" placement="top" :show-after="300">
                      <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                    </el-tooltip>
                  </div>

                  <template v-if="row.type === 'number'">
                    <el-slider
                      class="row-slider"
                      v-model="activeGeometry[row.key]"
                      :min="row.range.min"
                      :max="row.range.max"
                      :step="row.range.step"
                      :show-tooltip="false"
                      @input="onSetGeometry"
                    />
                    <div class="num-box">
                      <button
                        type="button"
                        class="num-btn"
                        @click="nudgeValue(row, -1)"
                      >
                        −
                      </button>
                      <input
                        class="num-input"
                        type="number"
                        :value="formatNum(activeGeometry[row.key], row.range.step)"
                        :min="row.range.min"
                        :max="row.range.max"
                        :step="row.range.step"
                        @change="e => onNumberChange(row, e)"
                        @keydown.enter="e => e.target.blur()"
                      />
                      <button
                        type="button"
                        class="num-btn"
                        @click="nudgeValue(row, 1)"
                      >
                        +
                      </button>
                    </div>
                  </template>

                  <div v-else-if="row.type === 'boolean'" class="row-control">
                    <span class="row-hint">{{ activeGeometry[row.key] ? "已开启" : "已关闭" }}</span>
                    <el-switch v-model="activeGeometry[row.key]" @change="onSetGeometry" />
                  </div>

                  <div v-else class="geo-string-value">{{ activeGeometry[row.key] }}</div>
                </div>
              </template>

              <div v-else class="empty-card compact">
                <span class="empty-icon">
                  <el-icon :size="20"><Pointer /></el-icon>
                </span>
                <div class="empty-title">请选择几何体</div>
                <div class="empty-desc">从上方列表点击一个几何体网格，即可在这里调整尺寸与分段参数</div>
              </div>
            </div>
          </section>

          <div class="foot-note">修改参数后会实时重建几何体；删除操作不可撤销。</div>
        </template>

        <div v-else class="empty-card">
          <span class="empty-icon">
            <el-icon :size="22"><Box /></el-icon>
          </span>
          <div class="empty-title">当前模型不支持使用该功能</div>
          <div class="empty-desc">请先切换或添加几何体模型，再回到此面板调整几何体参数</div>
        </div>
      </div>
    </el-scrollbar>
  </div>
</template>
<script setup>
import { ref, reactive, computed, watch } from "vue";
import { useMeshEditStore } from "@/store/meshEditStore";
import { ElMessage } from "element-plus";

const store = useMeshEditStore();
// 配置字段与旧版本保持完全一致，确保保存/预览/嵌入代码兼容
const config = reactive({
  materialName: null,
  type: null
});

const activeGeometry = ref(null);
const geometryConfigList = ref([]);

const disabled = computed(() => {
  const geometryLen = state.modelMaterialList.filter(v => v.userData.geometry);
  return geometryLen == 0 ? false : true;
});

const state = reactive({
  modelMaterialList: computed(() => store.modelApi.modelMaterialList),
  selectMeshUuid: computed(() => store.selectMeshUuid)
});

const geometryCount = computed(() => {
  return state.modelMaterialList.filter(v => v.userData?.geometry).length;
});

watch(
  () => store.selectMeshUuid,
  val => {
    const { geometry } = state.modelMaterialList.find(v => v.uuid == val) || {};
    if (geometry) {
      const { type } = geometry;
      activeGeometry.value = {
        ...geometry.parameters
      };
      config.type = type;
      geometryConfigList.value = Object.keys(activeGeometry.value);
    } else {
      geometryConfigList.value = [];
    }
  }
);

// 几何体参数中文名（未收录的参数直接显示原字段名）
const GEOMETRY_LABELS = {
  width: "宽度",
  height: "高度",
  depth: "深度",
  widthSegments: "宽度分段",
  heightSegments: "高度分段",
  depthSegments: "深度分段",
  radius: "半径",
  radialSegments: "径向分段",
  tubularSegments: "管分段",
  capSegments: "端盖分段",
  thetaStart: "起始角度",
  thetaLength: "展开角度",
  phiStart: "起始经度",
  phiLength: "经度跨度",
  innerRadius: "内半径",
  outerRadius: "外半径",
  radiusTop: "顶部半径",
  radiusBottom: "底部半径",
  openEnded: "开口",
  arc: "圆弧角度",
  tube: "管半径",
  p: "P 值",
  q: "Q 值",
  detail: "细分级别",
  segments: "分段数",
  length: "长度",
  steps: "台阶分段",
  bevelEnabled: "倒角",
  bevelThickness: "倒角厚度",
  bevelSize: "倒角尺寸",
  bevelSegments: "倒角分段",
  curveSegments: "曲线分段"
};
const getGeometryLabel = key => GEOMETRY_LABELS[key] || key;

const geometryRows = computed(() => {
  if (!activeGeometry.value) return [];
  return geometryConfigList.value.map(key => {
    const value = activeGeometry.value[key];
    return {
      key,
      type: typeof value,
      range: inputRange(key)
    };
  });
});

// 选择材质
const onChangeMaterialType = ({ name, material, geometry }) => {
  config.materialName = material.name;
  store.modelApi.materialModules.onChangeModelMaterial(name);
};

//修改材质信息
const onSetGeometry = () => {
  store.modelApi.onSetGeometryMesh(activeGeometry.value, config.type);
};

// 删除材质
const onDeleteGeometry = uuid => {
  store.modelApi.onDeleteGeometryMesh(uuid);
  store.selectMeshAction({});
  ElMessage.success("删除成功");
};

const inputRange = key => {
  let range = {
    min: 1,
    max: 80,
    step: 0.01
  };
  if (
    [
      "width",
      "height",
      "radius",
      "length",
      "thetaLength",
      "radiusTop",
      "innerRadius",
      "radiusBottom",
      "q",
      "outerRadius",
      "arc",
      "tube",
      "p"
    ].includes(key)
  ) {
    range = {
      min: 0.1,
      max: 10,
      step: 0.01
    };
  }
  if (
    ["detail", "capSegments", "radialSegments", "thetaStart", "depthSegments", "widthSegments", "heightSegments"].includes(key)
  ) {
    range = {
      min: 0,
      max: 10,
      step: 1
    };
  }
  return range;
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
const commitValue = (row, raw) => {
  if (!activeGeometry.value) return;
  const { key, range } = row;
  let num = Number(raw);
  if (raw === "" || raw === null || raw === undefined || !Number.isFinite(num)) {
    num = Number(activeGeometry.value[key]) || 0;
  }
  num = Math.min(range.max, Math.max(range.min, num));
  const precision = Math.min(getPrecision(range.step), 3);
  const factor = Math.pow(10, precision);
  activeGeometry.value[key] = Math.round(num * factor) / factor;
  onSetGeometry();
};
const nudgeValue = (row, direction) => {
  const current = Number(activeGeometry.value?.[row.key]) || 0;
  commitValue(row, current + direction * row.range.step);
};
const onNumberChange = (row, event) => {
  commitValue(row, event.target.value);
  event.target.value = formatNum(activeGeometry.value?.[row.key], row.range.step);
};
</script>

<style lang="scss" scoped>
.geo-panel {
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

.geo-topbar {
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

.geo-scroll {
  flex: 1;
  min-height: 0;

  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.geo-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 12px 20px;
}

.geo-card {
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

.list-body {
  padding: 8px 10px 10px 12px;

  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.mesh-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 2px;
}

.mesh-item {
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

    .mesh-name {
      color: #f1f3fb;
      font-weight: 600;
    }

    .mesh-icon {
      color: #7dd3fc;
      background: rgba(56, 189, 248, 0.16);
    }
  }
}

.mesh-icon {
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

.mesh-name {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  color: #c9cee0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mesh-check {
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

.empty-inline {
  padding: 18px 0;
  text-align: center;
  font-size: 12px;
  color: #6c7188;
}

// ============ 参数行 ============
.geo-row {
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
  width: 96px;
  font-size: 12px;
  color: #a4a9bd;
  white-space: nowrap;
}

.label-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tip-icon {
  flex-shrink: 0;
  font-size: 12px;
  color: #5f6480;
  cursor: help;

  &:hover {
    color: var(--accent, #7c6cf6);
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
  font-size: 11px;
  color: #6f7489;
}

.geo-string-value {
  flex: 1;
  min-width: 0;
  padding: 5px 9px;
  border-radius: 7px;
  background: #0e0f15;
  border: 1px solid #26293a;
  color: #a4a9bd;
  font-size: 11.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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

// ============ 空状态 ============
.empty-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 34px 16px;
  border-radius: 12px;
  border: 1px dashed #2a2e42;
  background: linear-gradient(180deg, rgba(26, 28, 39, 0.72), rgba(22, 24, 34, 0.5));
  text-align: center;

  &.compact {
    padding: 24px 16px;
    border: 1px dashed #2a2e42;
    background: rgba(255, 255, 255, 0.015);
  }
}

.empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 50px;
  height: 50px;
  margin-bottom: 2px;
  border-radius: 14px;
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
  max-width: 250px;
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