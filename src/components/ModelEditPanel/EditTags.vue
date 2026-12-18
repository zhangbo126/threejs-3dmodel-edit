<template>
  <div class="tags-panel">
    <!-- 顶部标题栏 -->
    <div class="tags-topbar">
      <div class="topbar-title">
        <span class="title">标签配置</span>
        <span class="count-chip">{{ config.dragTagList.length }} 个标签</span>
      </div>
      <el-tooltip content="清除场景中所有标签" placement="bottom" :show-after="300">
        <el-button type="primary" size="small" round :icon="Refresh" @click="onInitialize">重置</el-button>
      </el-tooltip>
    </div>

    <el-scrollbar class="tags-scroll">
      <div class="tags-list">
        <!-- 标签类型（图标库） -->
        <section class="tags-card is-on" style="--accent: #7c6cf6">
          <header class="card-head static">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><PriceTag /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">标签类型</div>
                <div class="head-desc">按住图标拖拽到场景模型上添加标签</div>
              </div>
            </div>
            <div class="head-right">
              <span class="type-chip">可拖拽添加多个</span>
            </div>
          </header>

          <div class="card-body palette-body">
            <el-scrollbar class="icon-scroll" max-height="196px">
              <div class="icon-grid">
                <div
                  v-for="tag in tagList"
                  :key="tag.name"
                  class="icon-tile"
                  draggable="true"
                  :title="tag.name"
                  @dragstart="e => onDragstart(e, tag)"
                  @drag="e => onDrag(e)"
                >
                  <el-icon :size="16">
                    <component :is="tag.name"></component>
                  </el-icon>
                </div>
              </div>
            </el-scrollbar>
            <div class="palette-hint">
              <el-icon :size="12"><InfoFilled /></el-icon>
              <span>按住图标拖到场景中的模型表面即可创建标签</span>
            </div>
          </div>
        </section>

        <!-- 标签列表 -->
        <section class="tags-card" :class="{ 'is-on': config.dragTagList.length > 0 }" style="--accent: #38bdf8">
          <header class="card-head static">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><CollectionTag /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">标签列表</div>
                <div class="head-desc">点击选择标签，可单独删除已添加的标签</div>
              </div>
            </div>
            <div class="head-right">
              <span class="type-chip">{{ config.dragTagList.length }} 项</span>
            </div>
          </header>

          <div class="card-body list-body">
            <el-scrollbar v-if="config.dragTagList.length" class="tag-scroll" max-height="190px">
              <div class="tag-items">
                <div
                  v-for="tag in config.dragTagList"
                  :key="tag.uuid"
                  class="tag-item"
                  :class="{ 'is-active': activeTag.uuid == tag.uuid }"
                  @click="onChooseTag(tag)"
                >
                  <span class="tag-item-icon">
                    <el-icon :size="13">
                      <component v-if="tag.iconName" :is="tag.iconName"></component>
                      <PriceTag v-else />
                    </el-icon>
                  </span>
                  <div class="tag-item-text">
                    <span class="tag-item-name">{{ tag.innerText || "未命名标签" }}</span>
                    <span class="tag-item-sub">
                      X {{ formatCoord(tag.positionX) }} · Y {{ formatCoord(tag.positionY) }} · Z {{ formatCoord(tag.positionZ) }}
                    </span>
                  </div>
                  <el-icon v-if="activeTag.uuid == tag.uuid" class="tag-check" :size="14">
                    <Check />
                  </el-icon>
                  <el-tooltip content="删除该标签" placement="top" :show-after="350">
                    <button type="button" class="icon-btn danger" @click.stop="onDeleteTag(tag.uuid)">
                      <el-icon :size="14"><Delete /></el-icon>
                    </button>
                  </el-tooltip>
                </div>
              </div>
            </el-scrollbar>

            <div v-else class="empty-card compact">
              <span class="empty-icon">
                <el-icon :size="20"><PriceTag /></el-icon>
              </span>
              <div class="empty-title">暂无标签</div>
              <div class="empty-desc">从上方“标签类型”中拖拽一个图标到场景模型上即可添加标签</div>
            </div>
          </div>
        </section>

        <!-- 标签编辑 -->
        <section class="tags-card" :class="{ 'is-on': !!activeTag.uuid }" style="--accent: #22c55e">
          <header class="card-head static">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><EditPen /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">标签编辑</div>
                <div class="head-desc">
                  {{ activeTag.uuid ? "实时调整标签的尺寸、位置、配色与文字" : "选择标签后可调整样式与位置" }}
                </div>
              </div>
            </div>
            <div class="head-right">
              <span class="type-chip">{{ activeTag.uuid ? activeTag.innerText || "未命名标签" : "未选择" }}</span>
            </div>
          </header>

          <div class="card-body">
            <template v-if="activeTag.uuid">
              <div class="group-title">
                <span>尺寸与文字</span>
                <i class="group-line"></i>
              </div>
              <div v-for="row in TAG_SIZE_ROWS" :key="row.key" class="tag-row">
                <div class="row-label">
                  <span>{{ row.label }}</span>
                  <el-tooltip :content="row.tip" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <el-slider
                  class="row-slider"
                  v-model="activeTag[row.key]"
                  :min="row.min"
                  :max="row.max"
                  :step="row.step"
                  :show-tooltip="false"
                  @input="onChangeTagValue"
                />
                <div class="num-box">
                  <button type="button" class="num-btn" @click="nudgeValue(row, -1)">−</button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(activeTag[row.key], row.step)"
                    :min="row.min"
                    :max="row.max"
                    :step="row.step"
                    @change="e => onNumberChange(row, e)"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button type="button" class="num-btn" @click="nudgeValue(row, 1)">+</button>
                </div>
              </div>

              <div class="group-title">
                <span>位置坐标</span>
                <i class="group-line"></i>
              </div>
              <div v-for="row in TAG_POSITION_ROWS" :key="row.key" class="tag-row">
                <div class="row-label">
                  <i class="axis-dot" :class="`axis-${row.axis}`"></i>
                  <span>{{ row.label }}</span>
                  <el-tooltip :content="row.tip" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <el-slider
                  class="row-slider"
                  v-model="activeTag[row.key]"
                  :min="row.min"
                  :max="row.max"
                  :step="row.step"
                  :show-tooltip="false"
                  @input="onChangeTagValue"
                />
                <div class="num-box">
                  <button type="button" class="num-btn" @click="nudgeValue(row, -1)">−</button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(activeTag[row.key], row.step)"
                    :min="row.min"
                    :max="row.max"
                    :step="row.step"
                    @change="e => onNumberChange(row, e)"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button type="button" class="num-btn" @click="nudgeValue(row, 1)">+</button>
                </div>
              </div>

              <div class="group-title">
                <span>颜色配置</span>
                <i class="group-line"></i>
              </div>
              <div v-for="row in TAG_COLOR_ROWS" :key="row.key" class="tag-row color-row">
                <div class="row-label">
                  <span>{{ row.label }}</span>
                  <el-tooltip :content="row.tip" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <div class="color-controls">
                  <el-color-picker
                    size="small"
                    color-format="hex"
                    :predefine="TAG_PICKER_PRESETS"
                    v-model="activeTag[row.key]"
                    @change="onTagColorChange(row)"
                  />
                  <span class="hex-text">{{ toHexPreview(activeTag[row.key]) }}</span>
                  <div class="preset-dots">
                    <el-tooltip
                      v-for="c in PRESET_TAG_COLORS"
                      :key="c"
                      :content="c.toUpperCase()"
                      placement="top"
                      :show-after="400"
                    >
                      <button
                        type="button"
                        class="preset-dot"
                        :class="{ active: toHexPreview(activeTag[row.key]) === c.toUpperCase() }"
                        :style="{ backgroundColor: c }"
                        @click="onPresetTagColor(row, c)"
                      ></button>
                    </el-tooltip>
                  </div>
                </div>
              </div>

              <div class="group-title">
                <span>标签内容</span>
                <i class="group-line"></i>
              </div>
              <div class="tag-text-block">
                <el-input
                  class="tag-textarea"
                  type="textarea"
                  :autosize="{ minRows: 3, maxRows: 3 }"
                  placeholder="请输入标签显示文字"
                  @input="onChangeTagValue"
                  v-model.trim="activeTag.innerText"
                ></el-input>
              </div>
            </template>

            <div v-else class="empty-card compact">
              <span class="empty-icon">
                <el-icon :size="20"><EditPen /></el-icon>
              </span>
              <div class="empty-title">未选择标签</div>
              <div class="empty-desc">在上方标签列表中点击一个标签，即可编辑尺寸、坐标、颜色与文字</div>
            </div>
          </div>
        </section>

        <div class="foot-note">拖拽图标到模型表面即可添加标签；标签样式修改会实时同步到场景并随配置保存。</div>
      </div>
    </el-scrollbar>
  </div>
</template>
<script setup>
import { reactive, computed } from "vue";
import { useMeshEditStore } from "@/store/meshEditStore";
import { MODEL_TYPE_ENUM } from "@/config/constant";
import * as ElementPlusIconsVue from "@element-plus/icons-vue";
import { Refresh } from "@element-plus/icons-vue";

const store = useMeshEditStore();

// 配置字段与旧版本保持完全一致，确保保存/预览/嵌入代码兼容
const config = reactive({
  dragTagList: computed(() => store.modelApi.dragTagList)
});

const tagList = computed(() => {
  const arr = [];
  for (const [key] of Object.entries(ElementPlusIconsVue)) {
    arr.push({ name: key });
  }
  return arr;
});

const activeTag = reactive({});

// 取色器预定义色板，仅使用合法 hex 值配合 color-format="hex"
const TAG_PICKER_PRESETS = [
  "#ffffff",
  "#c1c1c1",
  "#000000",
  "#f97316",
  "#f59e0b",
  "#22c55e",
  "#38bdf8",
  "#7c6cf6",
  "#ec4899",
  "#ef4444"
];
const PRESET_TAG_COLORS = ["#7c6cf6", "#38bdf8", "#22c55e", "#f59e0b", "#ef4444", "#ffffff"];

const TAG_SIZE_ROWS = [
  { key: "height", label: "容器高度", tip: "标签容器的整体高度（像素）", min: 1, max: 500, step: 1 },
  { key: "width", label: "容器宽度", tip: "标签容器的整体宽度（像素）", min: 1, max: 500, step: 1 },
  { key: "fontSize", label: "字体大小", tip: "标签文字的字号（像素）", min: 1, max: 50, step: 0.1 },
  { key: "iconSize", label: "图标大小", tip: "标签图标的尺寸（像素）", min: 1, max: 50, step: 0.1 }
];
const TAG_POSITION_ROWS = [
  { key: "positionX", label: "坐标 X", axis: "x", tip: "标签在三维场景中的 X 坐标", min: -50, max: 50, step: 0.01 },
  { key: "positionY", label: "坐标 Y", axis: "y", tip: "标签在三维场景中的 Y 坐标", min: -50, max: 50, step: 0.1 },
  { key: "positionZ", label: "坐标 Z", axis: "z", tip: "标签在三维场景中的 Z 坐标", min: -50, max: 50, step: 0.1 }
];
const TAG_COLOR_ROWS = [
  {
    key: "backgroundColor",
    label: "背景颜色",
    tip: "标签容器的背景颜色，默认带一定透明度",
    defaultVal: "rgba(0,127,127,0.42)"
  },
  { key: "iconColor", label: "图标颜色", tip: "标签图标的显示颜色", defaultVal: "#ffffff" },
  { key: "color", label: "字体颜色", tip: "标签文字的显示颜色", defaultVal: "#ffffff" }
];

// 坐标展示（保留 1 位小数）
const formatCoord = value => {
  const num = Number(value);
  return Number.isFinite(num) ? num.toFixed(1) : "--";
};

// 颜色值转换为 6 位 hex 预览
const toHexPreview = value => {
  if (!value) return "--";
  const str = String(value).trim();
  if (/^#[0-9a-f]{6}/i.test(str)) return str.slice(0, 7).toUpperCase();
  if (/^#[0-9a-f]{3}$/i.test(str)) {
    return ("#" + str[1] + str[1] + str[2] + str[2] + str[3] + str[3]).toUpperCase();
  }
  const rgb = str.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i);
  if (rgb) {
    return (
      "#" +
      rgb
        .slice(1, 4)
        .map(n => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase()
    );
  }
  return str.length > 9 ? str.slice(0, 8) + "…" : str;
};

const hexToRgba = (hex, alpha = 0.42) => {
  const raw = hex.replace("#", "");
  const r = parseInt(raw.slice(0, 2), 16);
  const g = parseInt(raw.slice(2, 4), 16);
  const b = parseInt(raw.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
};

// 拖拽标签开始
const onDragstart = (e, tag) => {
  store.modelApi.setDragTag(tag);
  store.setActiveEditModelType(MODEL_TYPE_ENUM.Tags);
};
// 拖拽中
const onDrag = event => {
  event.preventDefault();
};

// 重置数据
const onInitialize = () => {
  activeTag.uuid = null;
  store.modelApi.clearSceneTags();
};

//选择标签
const onChooseTag = tag => {
  Object.assign(activeTag, { ...tag });
};
// 删除标签
const onDeleteTag = uuid => {
  store.modelApi.deleteTag(uuid);
  activeTag.uuid = null;
};

// 修改标签配置
const onChangeTagValue = () => {
  store.modelApi.updateTagElement(activeTag);
};

// 标签颜色修改（清空颜色时恢复默认色，避免场景标签样式失效）
const onTagColorChange = row => {
  if (!activeTag[row.key]) activeTag[row.key] = row.defaultVal;
  onChangeTagValue();
};
const onPresetTagColor = (row, color) => {
  activeTag[row.key] = row.key === "backgroundColor" ? hexToRgba(color) : color;
  onChangeTagValue();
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
const commitValue = (row, raw) => {
  const { key, min, max, step } = row;
  let num = Number(raw);
  if (raw === "" || raw === null || raw === undefined || !Number.isFinite(num)) {
    num = Number(activeTag[key]) || 0;
  }
  num = Math.min(max, Math.max(min, num));
  const precision = Math.min(getPrecision(step), 3);
  const factor = Math.pow(10, precision);
  activeTag[key] = Math.round(num * factor) / factor;
  onChangeTagValue();
};
const nudgeValue = (row, direction) => {
  const current = Number(activeTag[row.key]) || 0;
  commitValue(row, current + direction * row.step);
};
const onNumberChange = (row, event) => {
  commitValue(row, event.target.value);
  event.target.value = formatNum(activeTag[row.key], row.step);
};

defineExpose({ config });
</script>

<style lang="scss" scoped>
.tags-panel {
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

.tags-topbar {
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

.tags-scroll {
  flex: 1;
  min-height: 0;

  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.tags-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 12px 20px;
}

.tags-card {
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

// ============ 图标库 ============
.palette-body {
  padding: 8px 10px 10px 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.045);
}

.icon-scroll {
  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.icon-grid {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 6px;
  padding: 2px 2px 2px 0;
}

.icon-tile {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1 / 1;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.055);
  background: rgba(255, 255, 255, 0.028);
  color: #8b90a8;
  cursor: grab;
  transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease, transform 0.1s ease;

  &:hover {
    color: #ffffff;
    background: rgba(124, 108, 246, 0.16);
    border-color: rgba(124, 108, 246, 0.45);
  }

  &:active {
    cursor: grabbing;
    transform: scale(0.94);
  }
}

.palette-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  padding: 0 2px;
  font-size: 10.5px;
  color: #5f6480;

  .el-icon {
    flex-shrink: 0;
    color: #7c6cf6;
  }
}

// ============ 标签列表 ============
.list-body {
  padding: 8px 10px 10px 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.045);

  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.tag-items {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-right: 2px;
}

.tag-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 4px 6px 4px 8px;
  box-sizing: border-box;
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

    .tag-item-name {
      color: #f1f3fb;
      font-weight: 600;
    }

    .tag-item-icon {
      color: #7dd3fc;
      background: rgba(56, 189, 248, 0.16);
    }
  }
}

.tag-item-icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  color: #7f85a0;
  background: rgba(255, 255, 255, 0.05);
  transition: color 0.15s ease, background-color 0.15s ease;
}

.tag-item-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tag-item-name {
  font-size: 12.5px;
  color: #d5d9e8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tag-item-sub {
  font-size: 10px;
  color: #6c7188;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tag-check {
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

// ============ 标签编辑 ============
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

.tag-row {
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

.axis-dot {
  flex-shrink: 0;
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 2px;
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

.tag-text-block {
  padding: 4px 0 2px;
}

.tag-textarea {
  :deep(.el-textarea__inner) {
    padding: 8px 10px;
    border: none;
    border-radius: 8px;
    background: #0e0f15;
    box-shadow: 0 0 0 1px #26293a inset;
    color: #dfe3f2;
    font-size: 12px;
    line-height: 1.6;
    resize: none;
    transition: box-shadow 0.15s ease;

    &::placeholder {
      color: #5f6480;
    }

    &:focus {
      box-shadow: 0 0 0 1px #22c55e inset;
    }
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