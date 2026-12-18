<template>
  <div class="material-panel" v-zLoading="loading">
    <!-- 顶部标题栏 -->
    <div class="material-topbar">
      <div class="topbar-title">
        <span class="title">材质控制</span>
        <span class="count-chip">{{ state.modelMaterialList.length }} 个材质</span>
      </div>
      <el-tooltip content="恢复模型默认材质、属性与贴图" placement="bottom" :show-after="300">
        <el-button type="primary" size="small" round :icon="Refresh" @click="onInitialize">重置</el-button>
      </el-tooltip>
    </div>

    <el-scrollbar class="material-scroll">
      <div class="material-list">
        <!-- 材质类型 -->
        <section class="material-card is-on" style="--accent: #7c6cf6">
          <header class="card-head static">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><MagicStick /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">材质类型</div>
                <div class="head-desc">一键切换全部网格的着色材质</div>
              </div>
            </div>
            <span class="type-chip">全局</span>
          </header>
          <div class="card-body">
            <el-select
              v-model="activeMeshType"
              class="type-select"
              popper-class="material-select-popper"
              placeholder="请选择材质类型"
              @change="onChangeMeshType"
            >
              <el-option
                v-for="item in meshTypeList"
                :key="item.type"
                :label="item.type ? `${item.describe} · ${item.type}` : `${item.describe}（模型原材质）`"
                :value="item.type"
              />
            </el-select>
          </div>
        </section>

        <!-- 材质对象列表 -->
        <section class="material-card is-on" style="--accent: #38bdf8">
          <header class="card-head static">
            <div class="head-left">
              <span class="head-icon">
                <el-icon :size="17"><CollectionTag /></el-icon>
              </span>
              <div class="head-text">
                <div class="head-name">材质对象</div>
                <div class="head-desc">选择要编辑的网格，眼睛图标切换显隐</div>
              </div>
            </div>
            <span class="type-chip">{{ state.modelMaterialList.length }} 项</span>
          </header>
          <div class="mesh-body">
            <el-scrollbar v-if="state.modelMaterialList.length" max-height="188px">
              <div class="mesh-list">
                <div
                  v-for="mesh in state.modelMaterialList"
                  :key="mesh.uuid"
                  class="mesh-item"
                  :class="{ 'is-active': state.selectMeshUuid == mesh.uuid, 'is-hidden': !mesh.visible }"
                  @click.stop="onChangeMaterialType(mesh)"
                >
                  <span class="mesh-dot" :style="{ backgroundColor: meshColor(mesh) }"></span>
                  <span class="mesh-name" :title="mesh.name">{{ mesh.name }}</span>
                  <el-icon v-if="state.selectMeshUuid == mesh.uuid" class="mesh-check" :size="15">
                    <Check />
                  </el-icon>
                  <el-tooltip :content="mesh.visible ? '隐藏该材质' : '显示该材质'" placement="top" :show-after="300">
                    <button
                      type="button"
                      class="eye-btn"
                      :class="{ 'is-off': !mesh.visible }"
                      @click.stop="onSetMeshVisible(mesh)"
                    >
                      <el-icon :size="15">
                        <component :is="mesh.visible ? ViewIcon : HideIcon" />
                      </el-icon>
                    </button>
                  </el-tooltip>
                </div>
              </div>
            </el-scrollbar>
            <div v-else class="mesh-empty">暂无可编辑材质</div>
          </div>
        </section>

        <template v-if="hasSelectedMaterial">
          <!-- 材质属性 -->
          <section class="material-card is-on" style="--accent: #22c55e">
            <header class="card-head static">
              <div class="head-left">
                <span class="head-icon">
                  <el-icon :size="17"><SetUp /></el-icon>
                </span>
                <div class="head-text">
                  <div class="head-name">材质属性</div>
                  <div class="head-desc">{{ selectedMaterialTitle }}</div>
                </div>
              </div>
              <span class="type-chip" :title="selectedMaterialType">{{ selectedMaterialType || "未知材质" }}</span>
            </header>
            <div class="card-body">
              <div v-if="showBasicMaterialHint" class="basic-hint">
                当前材质类型不支持金属度、粗糙度等物理属性，切换为「标准网格材质」可启用完整参数。
              </div>

              <!-- 基础外观 -->
              <div class="group-title">
                <span>基础外观</span>
                <i class="group-line"></i>
              </div>
              <div class="material-row color-row">
                <div class="row-label">材质颜色</div>
                <div class="color-controls">
                  <el-color-picker
                    size="small"
                    color-format="hex"
                    :predefine="COLOR_PICKER_PRESETS"
                    v-model="config.color"
                    @change="onChangeMaterial"
                  />
                  <span class="hex-text">{{ (config.color || "").toUpperCase() }}</span>
                  <div class="preset-dots">
                    <el-tooltip
                      v-for="c in PRESET_MATERIAL_COLORS"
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

              <div v-for="row in basicRows" :key="row.key" class="material-row">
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
                  @input="onChangeMaterial"
                />
                <div class="num-box">
                  <button type="button" class="num-btn" @click="nudgeValue(row, -1)">−</button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(config[row.key], row.step)"
                    :min="row.min"
                    :max="row.max"
                    :step="row.step"
                    @change="e => onNumberChange(row, e)"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button type="button" class="num-btn" @click="nudgeValue(row, 1)">+</button>
                </div>
              </div>

              <!-- 自发光 -->
              <template v-if="capabilities.emissive">
                <div class="group-title">
                  <span>自发光</span>
                  <i class="group-line"></i>
                </div>
                <div class="material-row color-row">
                  <div class="row-label">发光颜色</div>
                  <div class="color-controls">
                    <el-color-picker
                      size="small"
                      color-format="hex"
                      :predefine="EMISSIVE_COLOR_PRESETS"
                      v-model="config.emissive"
                      @change="onChangeMaterial"
                    />
                    <span class="hex-text">{{ (config.emissive || "").toUpperCase() }}</span>
                    <span class="color-hint">设置非黑色后配合强度发光</span>
                  </div>
                </div>
                <div v-for="row in emissiveRows" :key="row.key" class="material-row">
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
                    @input="onChangeMaterial"
                  />
                  <div class="num-box">
                    <button type="button" class="num-btn" @click="nudgeValue(row, -1)">−</button>
                    <input
                      class="num-input"
                      type="number"
                      :value="formatNum(config[row.key], row.step)"
                      :min="row.min"
                      :max="row.max"
                      :step="row.step"
                      @change="e => onNumberChange(row, e)"
                      @keydown.enter="e => e.target.blur()"
                    />
                    <button type="button" class="num-btn" @click="nudgeValue(row, 1)">+</button>
                  </div>
                </div>
              </template>

              <!-- 反射与着色 -->
              <div class="group-title">
                <span>反射与着色</span>
                <i class="group-line"></i>
              </div>
              <div v-for="row in surfaceRows" :key="row.key" class="material-row">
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
                  @input="onChangeMaterial"
                />
                <div class="num-box">
                  <button type="button" class="num-btn" @click="nudgeValue(row, -1)">−</button>
                  <input
                    class="num-input"
                    type="number"
                    :value="formatNum(config[row.key], row.step)"
                    :min="row.min"
                    :max="row.max"
                    :step="row.step"
                    @change="e => onNumberChange(row, e)"
                    @keydown.enter="e => e.target.blur()"
                  />
                  <button type="button" class="num-btn" @click="nudgeValue(row, 1)">+</button>
                </div>
              </div>

              <div class="material-row">
                <div class="row-label">
                  <span>渲染面</span>
                  <el-tooltip content="控制网格哪一面参与渲染，双面适合薄片与镂空模型" placement="top" :show-after="300">
                    <el-icon class="tip-icon"><QuestionFilled /></el-icon>
                  </el-tooltip>
                </div>
                <div class="seg-group">
                  <button
                    v-for="opt in SIDE_OPTIONS"
                    :key="opt.value"
                    type="button"
                    class="seg-btn"
                    :class="{ active: config.side === opt.value }"
                    @click="onChangeSide(opt.value)"
                  >
                    {{ opt.label }}
                  </button>
                </div>
              </div>

              <div class="toggle-grid" :class="{ 'is-single': surfaceToggles.length === 1 }">
                <el-tooltip
                  v-for="t in surfaceToggles"
                  :key="t.key"
                  :content="t.tip"
                  placement="top"
                  :show-after="300"
                >
                  <div class="toggle-tile">
                    <div class="toggle-text">
                      <el-icon :size="13"><component :is="t.icon" /></el-icon>
                      <span>{{ t.label }}</span>
                    </div>
                    <el-switch size="small" v-model="config[t.key]" @change="onChangeMaterial" />
                  </div>
                </el-tooltip>
              </div>
            </div>
          </section>

          <!-- 当前材质自带贴图 -->
          <section class="material-card is-on" style="--accent: #f59e0b">
            <header class="card-head static">
              <div class="head-left">
                <span class="head-icon">
                  <el-icon :size="17"><Picture /></el-icon>
                </span>
                <div class="head-text">
                  <div class="head-name">当前材质自带贴图</div>
                  <div class="head-desc">点击缩略图可恢复模型原始贴图</div>
                </div>
              </div>
              <span v-if="activeMeshMap && activeMeshMap.url" class="type-chip">原图</span>
            </header>
            <div class="card-body texture-body">
              <div class="texture-row">
                <div
                  v-if="activeMeshMap && activeMeshMap.url"
                  class="texture-thumb"
                  :class="{ 'is-active': activeMapId == activeMeshMap.mapId }"
                  @click="onChangeModelMap(activeMeshMap)"
                >
                  <el-image :src="activeMeshMap.url" fit="cover" class="texture-img" />
                  <span v-if="activeMapId == activeMeshMap.mapId" class="texture-check">
                    <el-icon :size="13"><Check /></el-icon>
                  </span>
                </div>
                <div v-else class="texture-empty">
                  <el-icon :size="20"><Picture /></el-icon>
                  <span>暂无自带贴图</span>
                </div>
                <div class="texture-actions">
                  <el-upload
                    action=""
                    accept=".jpg,.png,.hdr"
                    :show-file-list="false"
                    :auto-upload="false"
                    :on-change="onUploadTexture"
                  >
                    <el-tooltip effect="dark" content="该功能仅作预览，自定义贴图数据无法保存" placement="top">
                      <el-button type="primary" size="small" round :icon="UploadFilled">加载外部贴图</el-button>
                    </el-tooltip>
                  </el-upload>
                  <span class="texture-tip">支持 JPG / PNG / HDR 格式，仅作当前预览</span>
                </div>
              </div>
            </div>
          </section>

          <!-- 系统贴图 -->
          <section class="material-card is-on" style="--accent: #38bdf8">
            <header class="card-head static">
              <div class="head-left">
                <span class="head-icon">
                  <el-icon :size="17"><PictureFilled /></el-icon>
                </span>
                <div class="head-text">
                  <div class="head-name">系统贴图</div>
                  <div class="head-desc">点击替换当前材质贴图，支持保存与预览</div>
                </div>
              </div>
              <span class="type-chip">{{ mapImageList.length }} 张</span>
            </header>
            <div class="map-grid">
              <div
                v-for="map in mapImageList"
                :key="map.id"
                class="map-cell"
                :class="{ 'is-active': activeMapId == map.id }"
                @click="onChangeSystemModelMap(map)"
              >
                <el-image :src="map.url" fit="cover" class="map-img" />
                <span v-if="activeMapId == map.id" class="map-check">
                  <el-icon :size="12"><Check /></el-icon>
                </span>
              </div>
            </div>
          </section>
        </template>

        <!-- 空状态 -->
        <div v-else class="empty-card">
          <span class="empty-icon">
            <el-icon :size="24"><Box /></el-icon>
          </span>
          <div class="empty-title">请选择材质</div>
          <div class="empty-desc">从上方材质列表或直接点击模型网格开始编辑</div>
        </div>

        <div class="foot-note">材质参数实时生效；线框、深度写入等属性仅用于当前预览，不参与模型导出。</div>
      </div>
    </el-scrollbar>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, getCurrentInstance, watch } from "vue";
import { useMeshEditStore } from "@/store/meshEditStore";
import { meshTypeList, UPDATE_MODEL } from "@/config/constant";
import { getFileType } from "@/utils/utilityFunction";
import { mapImageList } from "@/config/model";
import {
  Refresh,
  MagicStick,
  CollectionTag,
  Check,
  View as ViewIcon,
  Hide as HideIcon,
  SetUp,
  Picture,
  PictureFilled,
  UploadFilled,
  QuestionFilled,
  Grid as GridIcon,
  Crop,
  Lock,
  Unlock,
  Box
} from "@element-plus/icons-vue";
import * as THREE from "three";
import { ElMessage } from "element-plus";

const store = useMeshEditStore();
const { $bus } = getCurrentInstance().proxy;

// 颜色预设：面板内统一使用 hex，保存/预览仍由 THREE.Color 解析，兼容旧的 rgb() 数据
const COLOR_PICKER_PRESETS = [
  "#ffffff",
  "#d9d9d9",
  "#8c8c8c",
  "#1f1f1f",
  "#ff6b6b",
  "#f59e0b",
  "#22c55e",
  "#38bdf8",
  "#7c6cf6",
  "#ec4899"
];
const PRESET_MATERIAL_COLORS = ["#ffffff", "#b8bcc8", "#4b5563", "#111827", "#f97316", "#38bdf8"];
const EMISSIVE_COLOR_PRESETS = ["#000000", "#ffffff", "#ff4500", "#ffd700", "#22c55e", "#38bdf8", "#7c6cf6", "#ec4899"];
const SIDE_OPTIONS = [
  { label: "双面", value: "DoubleSide" },
  { label: "正面", value: "FrontSide" },
  { label: "背面", value: "BackSide" }
];
const SIDE_NAME_MAP = {
  [THREE.FrontSide]: "FrontSide",
  [THREE.BackSide]: "BackSide",
  [THREE.DoubleSide]: "DoubleSide"
};

// 默认材质配置：在原有字段基础上扩展金属度/粗糙度/自发光/环境反射/渲染面等可编辑项
const DEFAULT_CONFIG = {
  meshName: null,
  color: "#ffffff",
  wireframe: false,
  depthWrite: true,
  depthTest: true,
  opacity: 1,
  metalness: 0,
  roughness: 1,
  emissive: "#000000",
  emissiveIntensity: 1,
  envMapIntensity: 1,
  flatShading: false,
  side: "DoubleSide"
};
const config = reactive({ ...DEFAULT_CONFIG });

const loading = ref(false);
const activeMeshType = ref("");
const activeMeshMap = ref(null);
const activeMapId = ref(null);
const selectedMaterialType = ref("");
let lastSyncUuid = null;

// 当前材质类型支持的可编辑能力（不同材质类属性不同，如 MeshBasicMaterial 不支持金属度）
const capabilities = reactive({
  metalness: false,
  roughness: false,
  emissive: false,
  envMapIntensity: false,
  flatShading: false
});

const state = reactive({
  modelMaterialList: computed(() => store.modelApi.modelMaterialList),
  originalMaterials: computed(() => store.modelApi.originalMaterials),
  modelApi: computed(() => store.modelApi),
  selectMeshUuid: computed(() => store.selectMeshUuid)
});

const hasSelectedMaterial = computed(() => {
  return state.modelMaterialList.some(v => v.uuid == state.selectMeshUuid);
});

const selectedMaterialTitle = computed(() => {
  return config.meshName ? `当前编辑：${config.meshName}` : "实时调节选中材质的各项属性";
});

// 读取 THREE 材质当前状态，转为面板使用的可序列化数据
const getMaterialPanelState = material => {
  const toHex = color => (color ? "#" + new THREE.Color(color).getHexString() : "");
  return {
    color: toHex(material?.color) || "#ffffff",
    wireframe: !!material?.wireframe,
    depthWrite: material?.depthWrite !== false,
    depthTest: material?.depthTest !== false,
    opacity: typeof material?.opacity === "number" ? material.opacity : 1,
    metalness: typeof material?.metalness === "number" ? material.metalness : 0,
    roughness: typeof material?.roughness === "number" ? material.roughness : 1,
    emissive: toHex(material?.emissive) || "#000000",
    emissiveIntensity: typeof material?.emissiveIntensity === "number" ? material.emissiveIntensity : 1,
    envMapIntensity: typeof material?.envMapIntensity === "number" ? material.envMapIntensity : 1,
    flatShading: !!material?.flatShading,
    side: SIDE_NAME_MAP[material?.side] || "DoubleSide"
  };
};

// 面板内动态展示的属性行
const basicRows = computed(() => {
  const rows = [{ key: "opacity", label: "不透明度", min: 0, max: 1, step: 0.01, tip: "调整材质透明程度，小于 1 时生效" }];
  if (capabilities.metalness) {
    rows.push({ key: "metalness", label: "金属度", min: 0, max: 1, step: 0.01, tip: "值越高越接近金属反射质感" });
  }
  if (capabilities.roughness) {
    rows.push({ key: "roughness", label: "粗糙度", min: 0, max: 1, step: 0.01, tip: "值越小表面越光滑、高光越清晰" });
  }
  return rows;
});

const emissiveRows = computed(() => [
  { key: "emissiveIntensity", label: "发光强度", min: 0, max: 5, step: 0.05, tip: "配合非黑色发光颜色，让材质自发光" }
]);

const surfaceRows = computed(() => {
  const rows = [];
  if (capabilities.envMapIntensity) {
    rows.push({ key: "envMapIntensity", label: "环境反射", min: 0, max: 3, step: 0.05, tip: "控制环境贴图对材质的反射强度" });
  }
  return rows;
});

const surfaceToggles = computed(() => {
  const items = [{ key: "wireframe", label: "线框模式", icon: GridIcon, tip: "注意：线框属性不支持模型“导出”" }];
  if (capabilities.flatShading) {
    items.push({ key: "flatShading", label: "平面着色", icon: Crop, tip: "按三角面片着色，呈现低多边形质感" });
  }
  items.push(
    { key: "depthWrite", label: "深度写入", icon: Lock, tip: "注意：深度写入属性不支持模型“导出”" },
    { key: "depthTest", label: "深度测试", icon: Unlock, tip: "关闭后材质可能始终显示在最前方" }
  );
  return items;
});

const showBasicMaterialHint = computed(() => {
  return !capabilities.metalness && !capabilities.roughness && !capabilities.emissive;
});

onMounted(() => {
  $bus.on(UPDATE_MODEL, () => {
    // 切换模型后重置面板状态
    Object.assign(config, DEFAULT_CONFIG);
    activeMapId.value = null;
    activeMeshMap.value = null;
    lastSyncUuid = null;
  });
});

// 材质对象列表点击
const onChangeMaterialType = mesh => {
  const activeMesh = store.modelApi.materialModules.onChangeModelMaterial(mesh.name);
  if (!activeMesh) return;
  lastSyncUuid = mesh.uuid;
  syncConfigFromMesh(mesh, activeMesh);
};

// 3D 画布点击或列表选择联动
watch(
  () => store.selectMeshUuid,
  val => {
    if (!val) {
      activeMapId.value = null;
      activeMeshMap.value = null;
      lastSyncUuid = null;
      return;
    }
    const mesh = state.modelMaterialList.find(v => v.uuid == val);
    if (!mesh) {
      activeMeshMap.value = null;
      activeMapId.value = null;
      return;
    }
    if (val === lastSyncUuid) return;
    lastSyncUuid = val;
    syncConfigFromMesh(mesh);
  }
);

// 根据材质对象同步面板配置、能力项与贴图缩略图
function syncConfigFromMesh(mesh, activeMesh = null) {
  if (!mesh) return;
  const sceneMesh =
    activeMesh ||
    store.modelApi.scene?.getObjectByProperty("uuid", mesh.uuid) ||
    (mesh.isMesh ? mesh : null);
  let material = sceneMesh?.material;
  if (Array.isArray(material)) material = material[0];
  if (!material || !material.isMaterial) material = mesh.material?.isMaterial ? mesh.material : null;
  if (!material) return;

  Object.assign(config, { meshName: mesh.name }, getMaterialPanelState(material));
  updateCapabilities(material);

  const originMaterial = state.originalMaterials.get(mesh.uuid);
  activeMapId.value = mesh.mapId;
  if (mesh.mapId) {
    activeMeshMap.value = {
      url: getModelMaps(mesh),
      name: mesh.name,
      mapId: originMaterial?.userData?.mapId ?? mesh.mapId,
      material: originMaterial || material
    };
  } else {
    activeMeshMap.value = null;
  }
}

const updateCapabilities = material => {
  capabilities.metalness = !!material && "metalness" in material;
  capabilities.roughness = !!material && "roughness" in material;
  capabilities.emissive = !!material && !!material.emissive;
  capabilities.envMapIntensity = !!material && "envMapIntensity" in material;
  capabilities.flatShading = !!material && "flatShading" in material;
  selectedMaterialType.value = material?.type || "";
};

// 切换材质类型
const onChangeMeshType = e => {
  const activeMesh = meshTypeList.find(v => v.type == e);
  store.modelApi.materialModules.onChangeModelMeshType(activeMesh);
  // 新材质类型支持的能力项可能不同，刷新当前材质面板
  const mesh = state.modelMaterialList.find(v => v.uuid == store.selectMeshUuid);
  if (mesh) syncConfigFromMesh(mesh);
};

// 获取模型自带贴图（仅用于缩略图预览，限制到 200px 以内再导出）
const getModelMaps = mesh => {
  const originMaterial = state.originalMaterials.get(mesh.uuid);
  if (!originMaterial) return undefined;
  const materials = Array.isArray(originMaterial) ? originMaterial : [originMaterial];
  let textureMapUrl;
  materials.forEach(texture => {
    if (texture.map && texture.map.image) {
      const image = texture.map.image;
      const sourceWidth = image.width || 200;
      const sourceHeight = image.height || 200;
      const scale = Math.min(1, 200 / Math.max(sourceWidth, sourceHeight, 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(sourceWidth * scale));
      canvas.height = Math.max(1, Math.round(sourceHeight * scale));
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      textureMapUrl = canvas.toDataURL("image/png", 0.5);
      canvas.remove();
    }
  });
  return textureMapUrl;
};

const onChangeMaterial = () => {
  if (!store.selectMeshUuid) return;
  store.modelApi.materialModules.onSetModelMaterial(config);
};

// ============ 数值步进 ============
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

const commitValue = (row, raw) => {
  let num = Number(raw);
  if (!Number.isFinite(num)) num = Number(config[row.key]) || 0;
  num = Math.min(row.max, Math.max(row.min, num));
  const precision = Math.min(getPrecision(row.step), 3);
  const factor = Math.pow(10, precision);
  config[row.key] = Math.round(num * factor) / factor;
  onChangeMaterial();
};

const nudgeValue = (row, direction) => {
  const current = Number(config[row.key]) || 0;
  commitValue(row, current + direction * row.step);
};

const onNumberChange = (row, event) => {
  commitValue(row, event.target.value);
  // 输入非法值时回显当前合法值
  event.target.value = formatNum(config[row.key], row.step);
};

// ============ 颜色与渲染面 ============
const isSameColor = (a, b) => {
  if (!a || !b) return false;
  try {
    return new THREE.Color(a).getHex() === new THREE.Color(b).getHex();
  } catch (error) {
    return false;
  }
};

const onPresetColor = color => {
  config.color = color;
  onChangeMaterial();
};

const onChangeSide = side => {
  if (config.side === side) return;
  config.side = side;
  onChangeMaterial();
};

// 根据材质当前颜色生成列表色点（兼容 Color 对象与 rgb()/hex 字符串）
const meshColor = mesh => {
  const color = mesh?.material?.color;
  if (!color) return "#3a3e52";
  try {
    return "#" + new THREE.Color(color).getHexString();
  } catch (error) {
    return "#3a3e52";
  }
};

// 设置材质显隐
const onSetMeshVisible = mesh => {
  mesh.visible = !mesh.visible;
  store.modelApi.materialModules.onSetMeshVisible(mesh);
};

// 修改当前材质贴图（恢复原始贴图）
const onChangeModelMap = map => {
  if (!map) return;
  activeMapId.value = map.mapId;
  store.modelApi.materialModules.onSetModelMap({ mapId: map.mapId, meshName: map.name });
  ElMessage.success("当前材质贴图修改成功");
  // 恢复原始贴图会重建材质，同步刷新属性面板
  const mesh = state.modelMaterialList.find(v => v.uuid == store.selectMeshUuid);
  if (mesh) {
    mesh.mapId = map.mapId;
    syncConfigFromMesh(mesh);
    activeMapId.value = map.mapId;
  }
};

// 修改当前材质贴图（系统贴图）
const onChangeSystemModelMap = async map => {
  try {
    loading.value = true;
    activeMapId.value = map.id;
    // 修改当前材质列表的贴图ID
    const mesh = state.modelMaterialList.find(v => v.uuid == store.selectMeshUuid) || {};
    mesh.mapId = map.id;
    await store.modelApi.materialModules.onSetSystemModelMap(map);
    ElMessage.success("当前材质贴图修改成功");
  } finally {
    loading.value = false;
  }
};

// 上传外部贴图
const onUploadTexture = async file => {
  const filePath = URL.createObjectURL(file.raw);
  await store.modelApi.materialModules.onSetStorageModelMap(filePath, getFileType(file.name));
  URL.revokeObjectURL(filePath);
  ElMessage.success("当前材质贴图修改成功");
};

// 重置数据
const onInitialize = () => {
  Object.assign(config, DEFAULT_CONFIG);
  activeMeshType.value = "";
  activeMapId.value = null;
  activeMeshMap.value = null;
  lastSyncUuid = null;
  store.modelApi.materialModules.initModelMaterial();
};

const getMeshConfig = () => {
  return {
    materialType: activeMeshType.value,
    meshList: store.modelApi.materialModules.onGetEditMeshList()
  };
};
defineExpose({
  getMeshConfig
});
</script>

<style lang="scss" scoped>
.material-panel {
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

.material-topbar {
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

.material-scroll {
  flex: 1;
  min-height: 0;

  :deep(.el-scrollbar__wrap) {
    overflow-x: hidden;
  }
}

.material-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 12px 20px;
}

.material-card {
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
  color: var(--accent, #7c6cf6);
  background: color-mix(in srgb, var(--accent, #7c6cf6) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--accent, #7c6cf6) 32%, transparent);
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

.type-chip {
  flex-shrink: 0;
  max-width: 140px;
  margin-left: 8px;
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
  padding: 6px 14px 12px 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.045);
}

// ============ 材质类型下拉 ============
.type-select {
  width: 100%;

  :deep(.el-select__wrapper) {
    min-height: 32px;
    padding: 0 10px;
    border-radius: 8px;
    background: #0e0f15;
    box-shadow: 0 0 0 1px #26293a inset;
    transition: box-shadow 0.15s ease;

    &.is-focused {
      box-shadow: 0 0 0 1px #7c6cf6 inset;
    }
  }

  :deep(.el-select__placeholder),
  :deep(.el-select__selected-item) {
    font-size: 12.5px;
    color: #dfe3f2;
  }

  :deep(.el-select__placeholder) {
    color: #6f7489;
  }

  :deep(.el-select__caret) {
    color: #7f85a0;
  }
}

// ============ 材质对象列表 ============
.mesh-body {
  padding: 8px 10px 10px 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.045);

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
  height: 34px;
  padding: 0 8px 0 10px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: rgba(255, 255, 255, 0.028);
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;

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
  }

  &.is-hidden {
    .mesh-name,
    .mesh-dot {
      opacity: 0.4;
    }
  }
}

.mesh-dot {
  flex-shrink: 0;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.35);
  box-shadow: 0 0 6px rgba(0, 0, 0, 0.4);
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

.eye-btn {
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
  color: #38bdf8;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.08);
  }

  &.is-off {
    color: #6b7088;

    &:hover {
      color: #aab0c8;
    }
  }
}

.mesh-empty {
  padding: 18px 0;
  text-align: center;
  font-size: 12px;
  color: #6c7188;
}

// ============ 材质属性 ============
.material-row {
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
    color: var(--accent, #22c55e);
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
    background-color: var(--accent, #22c55e);
  }

  :deep(.el-slider__button-wrapper) {
    top: -11px;
    width: 26px;
    height: 26px;
  }

  :deep(.el-slider__button) {
    width: 12px;
    height: 12px;
    border: 2px solid var(--accent, #22c55e);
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
    border-color: var(--accent, #22c55e);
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
    border-color: var(--accent, #22c55e);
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

.color-hint {
  flex: 1;
  min-width: 0;
  font-size: 10.5px;
  color: #5f6480;
  text-align: right;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
    box-shadow: 0 0 0 2px #12131a, 0 0 0 3.5px var(--accent, #22c55e);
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

.basic-hint {
  margin: 4px 0 2px;
  padding: 7px 9px;
  border-radius: 8px;
  font-size: 11px;
  line-height: 1.6;
  color: #8d93ad;
  background: rgba(245, 158, 11, 0.08);
  border: 1px solid rgba(245, 158, 11, 0.2);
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

  &:hover {
    color: #dfe3f2;
  }

  &.active {
    background: color-mix(in srgb, var(--accent, #22c55e) 18%, transparent);
    color: #f1fff6;
    font-weight: 600;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent, #22c55e) 40%, transparent);
  }
}

.toggle-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 8px 0 2px;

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

// ============ 贴图 ============
.texture-body {
  padding-top: 12px;
}

.texture-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.texture-thumb {
  position: relative;
  flex-shrink: 0;
  width: 88px;
  height: 88px;
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  background: #0e0f15;
  border: 1px solid #2a2d40;
  opacity: 0.8;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease, transform 0.15s ease;

  &:hover {
    opacity: 1;
    border-color: #f59e0b;
    transform: translateY(-1px);
  }

  &.is-active {
    opacity: 1;
    border-color: #22c55e;
    box-shadow: 0 0 0 1px rgba(34, 197, 94, 0.4), 0 0 14px -4px rgba(34, 197, 94, 0.55);
  }

  :deep(img) {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
}

.texture-img {
  width: 100%;
  height: 100%;
  display: block;
}

.texture-check {
  position: absolute;
  right: 5px;
  bottom: 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #22c55e;
  color: #08120c;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
}

.texture-empty {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 88px;
  height: 88px;
  box-sizing: border-box;
  border-radius: 10px;
  border: 1px dashed #2f3348;
  background: rgba(255, 255, 255, 0.02);
  color: #5f6480;
  font-size: 11px;
}

.texture-actions {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.texture-tip {
  font-size: 10.5px;
  line-height: 1.5;
  color: #6c7188;
}

.map-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  padding: 12px 14px 14px 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.045);
}

.map-cell {
  position: relative;
  aspect-ratio: 1 / 1;
  border-radius: 9px;
  overflow: hidden;
  cursor: pointer;
  background: #0e0f15;
  border: 1px solid #26293a;
  opacity: 0.72;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease, transform 0.15s ease;

  &:hover {
    opacity: 1;
    border-color: #38bdf8;
    transform: translateY(-1px);
  }

  &.is-active {
    opacity: 1;
    border-color: #22c55e;
    box-shadow: 0 0 0 1px rgba(34, 197, 94, 0.4), 0 0 12px -4px rgba(34, 197, 94, 0.55);
  }

  :deep(img) {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
}

.map-img {
  width: 100%;
  height: 100%;
  display: block;
}

.map-check {
  position: absolute;
  right: 4px;
  top: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #22c55e;
  color: #08120c;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45);
}

// ============ 空状态 & 脚注 ============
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
}

.empty-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  margin-bottom: 4px;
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

:deep(.el-button--primary) {
  --el-button-bg-color: #6d5dfc;
  --el-button-border-color: #6d5dfc;
  --el-button-hover-bg-color: #7f71ff;
  --el-button-hover-border-color: #7f71ff;
  --el-button-active-bg-color: #5b4be0;
  --el-button-active-border-color: #5b4be0;
}
</style>

<style lang="scss">
.material-select-popper.el-popper {
  border-radius: 10px !important;
  border: 1px solid #2a2d40 !important;
  background: #171923 !important;
  box-shadow: 0 14px 34px rgba(0, 0, 0, 0.55) !important;

  .el-popper__arrow::before {
    background: #171923 !important;
    border-color: #2a2d40 !important;
  }

  .el-select-dropdown__list {
    padding: 6px;
  }

  .el-select-dropdown__item {
    height: 32px;
    line-height: 32px;
    padding: 0 10px;
    margin: 2px 0;
    border-radius: 7px;
    font-size: 12px;
    color: #c3c8dc;

    &.is-hovering {
      background: rgba(124, 108, 246, 0.14);
      color: #ffffff;
    }

    &.is-selected {
      color: #a99dfb;
      font-weight: 600;
      background: rgba(124, 108, 246, 0.16);
    }
  }
}
</style>