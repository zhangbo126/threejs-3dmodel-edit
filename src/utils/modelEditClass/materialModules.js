/**
 * @file 材质管理模块
 * @description 提供场景中各种材质的控制方法，包括材质属性设置、贴图管理、材质切换等功能
 */

import * as THREE from "three";
import { toRaw } from "vue";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { findObjectInScene } from "@/utils/utilityFunction.js";
import { useMeshEditStore } from "@/store/meshEditStore";

const store = useMeshEditStore();

// 材质渲染面：配置中保存名称，运行时映射为 THREE 常量（保证保存/预览数据可读且稳定）
const MATERIAL_SIDE_NAMES = {
  [THREE.FrontSide]: "FrontSide",
  [THREE.BackSide]: "BackSide",
  [THREE.DoubleSide]: "DoubleSide"
};
const MATERIAL_SIDE_VALUES = {
  FrontSide: THREE.FrontSide,
  BackSide: THREE.BackSide,
  DoubleSide: THREE.DoubleSide
};

/**
 * 读取材质当前可编辑属性（含扩展属性），返回纯数据对象
 * @param {THREE.Material} material - 材质对象
 * @returns {Object} 可编辑属性集合
 */
function getMaterialEditableState(material) {
  return {
    color: material?.color ? new THREE.Color(material.color).getStyle() : "#ffffff",
    wireframe: !!material?.wireframe,
    depthWrite: material?.depthWrite !== false,
    depthTest: material?.depthTest !== false,
    opacity: typeof material?.opacity === "number" ? material.opacity : 1,
    metalness: typeof material?.metalness === "number" ? material.metalness : 0,
    roughness: typeof material?.roughness === "number" ? material.roughness : 1,
    emissive: material?.emissive ? new THREE.Color(material.emissive).getStyle() : "#000000",
    emissiveIntensity: typeof material?.emissiveIntensity === "number" ? material.emissiveIntensity : 1,
    envMapIntensity: typeof material?.envMapIntensity === "number" ? material.envMapIntensity : 1,
    flatShading: !!material?.flatShading,
    side: MATERIAL_SIDE_NAMES[material?.side] || "DoubleSide"
  };
}

/**
 * 将可编辑属性写回 THREE 材质，自动跳过当前材质类型不支持的属性
 * @param {THREE.Material} material - 目标材质
 * @param {Object} state - 可编辑属性集合
 */
function applyMaterialEditableState(material, state) {
  if (!material || !state) return;

  if (state.color !== undefined && material.color) material.color.set(new THREE.Color(state.color));
  if (state.wireframe !== undefined) material.wireframe = !!state.wireframe;
  if (state.depthWrite !== undefined) material.depthWrite = !!state.depthWrite;
  if (state.depthTest !== undefined) material.depthTest = !!state.depthTest;
  if (state.opacity !== undefined) material.opacity = Number(state.opacity);

  // 标准/物理材质专属属性：按能力写入，避免给其它材质类型添加无效字段
  if (state.metalness !== undefined && "metalness" in material) material.metalness = Number(state.metalness);
  if (state.roughness !== undefined && "roughness" in material) material.roughness = Number(state.roughness);
  if (state.emissive !== undefined && material.emissive) material.emissive.set(new THREE.Color(state.emissive));
  if (state.emissiveIntensity !== undefined && "emissiveIntensity" in material) {
    material.emissiveIntensity = Number(state.emissiveIntensity);
  }
  if (state.envMapIntensity !== undefined && "envMapIntensity" in material) {
    material.envMapIntensity = Number(state.envMapIntensity);
  }

  let needsUpdate = false;
  if (state.flatShading !== undefined && "flatShading" in material) {
    const flatShading = !!state.flatShading;
    if (material.flatShading !== flatShading) {
      material.flatShading = flatShading;
      needsUpdate = true;
    }
  }
  if (state.side !== undefined) {
    const side = MATERIAL_SIDE_VALUES[state.side];
    if (side !== undefined && material.side !== side) {
      material.side = side;
      needsUpdate = true;
    }
  }
  // 平面着色/渲染面属于着色器编译参数，仅在发生变化时标记重编译，避免拖动滑杆时每帧重编译
  if (needsUpdate) material.needsUpdate = true;
}

export default class MaterialModules {
  /**
   * 获取当前模型材质列表
   * @throws {Error} 获取材质列表失败时抛出错误
   */
  getModelMaterialList() {
    try {
      store.modelApi.modelMaterialList = [];
      store.modelApi.model.traverse((v, i) => {
        if (!v.isMesh || !v.material) return;

        v.castShadow = true;
        // 普通网格恢复视锥剔除（仅蒙皮网格关闭，避免动画时被误剔除），减少相机拉近后的无效绘制
        v.frustumCulled = !v.isSkinnedMesh;

        if (Array.isArray(v.material)) {
          v.material = v.material[0];
        }
        this.setMaterialMeshParams(v, i);
      });
    } catch (error) {
      console.error("获取模型材质列表失败:", error);
      throw error;
    }
  }

  /**
   * 处理材质参数
   * @param {Object} mesh - 网格对象
   * @param {Number} index - 索引
   * @throws {Error} 处理材质参数失败时抛出错误
   */
  setMaterialMeshParams(mesh, index) {
    try {
      const newMesh = mesh.clone();
      mesh.userData = {
        ...mesh.userData,
        rotation: newMesh.rotation,
        scale: newMesh.scale,
        position: newMesh.position
      };

      const newMaterial = mesh.material.clone();
      mesh.mapId = `${mesh.name}_${index}`;
      mesh.material = newMaterial;

      const { mapId, uuid, userData, type, name, isMesh, visible } = mesh;

      const meshData = {
        mapId,
        uuid,
        userData,
        type,
        name,
        isMesh,
        visible,
        material: getMaterialEditableState(mesh.material)
      };

      store.modelApi.modelMaterialList.push(meshData);

      const cloneMaterial = mesh.material.clone();
      cloneMaterial.userData.mapId = `${mesh.name}_${index}`;
      store.modelApi.originalMaterials.set(mesh.uuid, cloneMaterial);
    } catch (error) {
      console.error("处理材质参数失败:", error);
      throw error;
    }
  }
  /**
   * 设置模型位置和大小
   * @throws {Error} 设置模型位置和大小失败时抛出错误
   */
  setModelPositionSize() {
    try {
      store.modelApi.model.updateMatrixWorld();
      const box = new THREE.Box3().setFromObject(store.modelApi.model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());

      const maxSize = Math.max(size.x, size.y, size.z);
      const scale = 2.5 / (maxSize > 1 ? maxSize : 0.5);

      store.modelApi.model.scale.setScalar(scale);
      store.modelApi.model.position.sub(center.multiplyScalar(scale));

      // 统一缩放范围，避免不同模型因原始尺寸差异导致可缩放区间不一致
      store.modelApi.camera.position.set(0, 2, 6);
      store.modelApi.camera.up.set(0, 1, 0);
      store.modelApi.camera.updateProjectionMatrix();

      // 记录页面初始加载时的相机与控制器状态，供重置恢复
      if (store.modelApi.controls) {
        store.modelApi.controls.target.set(0, 0, 0);
        store.modelApi.controls.update();
      }
      store.modelApi.initialCameraPosition = { x: 0, y: 2, z: 6 };
      store.modelApi.initialControlsTarget = { x: 0, y: 0, z: 0 };
    } catch (error) {
      console.error("设置模型位置和大小失败:", error);
      throw error;
    }
  }

  /**
   * 获取模型自带贴图
   * @param {Array} materials - 材质数组
   * @returns {Object} 贴图数据
   * @throws {Error} 获取模型贴图失败时抛出错误
   */
  getModelMaps(materials) {
    try {
      for (const texture of materials) {
        if (!texture.map?.image) continue;
        const image = texture.map.image;
        const sourceWidth = image.width || 200;
        const sourceHeight = image.height || 200;
        // 缩略图仅用于列表预览：先缩放到 200px 以内再导出，避免 1K/2K 大图每次转码卡顿
        const scale = Math.min(1, 200 / Math.max(sourceWidth, sourceHeight, 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(sourceWidth * scale));
        canvas.height = Math.max(1, Math.round(sourceHeight * scale));

        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        const textureMap = {
          url: canvas.toDataURL("image/png", 0.5)
        };

        canvas.remove();
        return textureMap;
      }
      return {};
    } catch (error) {
      console.error("获取模型贴图失败:", error);
      throw error;
    }
  }

  /**
   * 设置材质属性
   * @param {Object} config - 材质配置
   * @throws {Error} 设置材质属性失败时抛出错误
   */
  onSetModelMaterial(config) {
    try {
      const state = JSON.parse(JSON.stringify(config));
      const uuid = store.selectMesh.uuid;
      const mesh = store.modelApi.scene.getObjectByProperty("uuid", uuid);

      if (mesh?.material) {
        const { name, map } = mesh.material;
        mesh.material.map = map;
        mesh.material.name = name;
        // 保持原有编辑行为：编辑透明度时自动开启透明通道
        mesh.material.transparent = true;
        applyMaterialEditableState(mesh.material, state);

        const listMesh = store.modelApi.modelMaterialList.find(v => v.uuid === uuid);
        // 模型材质的列表项只保存轻量数据副本；几何体网格的列表项就是 Mesh 本身，无需覆盖
        if (listMesh && listMesh.material && !listMesh.material.isMaterial) {
          listMesh.material = getMaterialEditableState(mesh.material);
        }
      }
    } catch (error) {
      console.error("设置材质属性失败:", error);
      throw error;
    }
  }

  /**
   * 设置材质显隐
   * @param {Object} config - 配置参数
   * @param {string} config.uuid - 网格UUID
   * @param {boolean} config.visible - 是否可见
   * @throws {Error} 设置材质显隐失败时抛出错误
   */
  onSetMeshVisible({ uuid, visible }) {
    try {
      const mesh = store.modelApi.scene.getObjectByProperty("uuid", uuid);
      if (mesh) mesh.visible = visible;
    } catch (error) {
      console.error("设置材质显隐失败:", error);
      throw error;
    }
  }

  /**
   * 设置模型自带贴图
   * @param {Object} params - 贴图参数
   * @param {string} params.mapId - 贴图ID
   * @param {string} params.meshName - 网格名称
   * @throws {Error} 设置模型贴图失败时抛出错误
   */
  onSetModelMap({ mapId, meshName }) {
    try {
      const uuid = store.selectMesh.uuid;
      const mesh = store.modelApi.scene.getObjectByProperty("uuid", uuid);
      if (!mesh) return;

      const originMaterial = store.modelApi.originalMaterials.get(uuid);
      mesh.material = originMaterial.clone();
      mesh.mapId = mapId;
      mesh.meshFrom = meshName;
    } catch (error) {
      console.error("设置模型贴图失败:", error);
      throw error;
    }
  }

  /**
   * 设置系统贴图
   * @param {Object} params - 贴图参数
   * @param {string} params.id - 贴图ID
   * @param {string} params.url - 贴图URL
   * @returns {Promise} 设置结果
   * @throws {Error} 设置系统贴图失败时抛出错误
   */
  onSetSystemModelMap({ id, url }) {
    return new Promise((resolve, reject) => {
      try {
        const uuid = store.selectMesh.uuid;
        const mesh = store.modelApi.scene.getObjectByProperty("uuid", uuid);
        if (!mesh) {
          resolve();
          return;
        }

        const texture = new THREE.TextureLoader().load(url);
        const newMaterial = mesh.material.clone();

        Object.assign(texture, {
          wrapS: THREE.MirroredRepeatWrapping,
          wrapT: THREE.MirroredRepeatWrapping,
          flipY: false,
          colorSpace: THREE.SRGBColorSpace,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter
        });

        newMaterial.map = texture;
        mesh.material = newMaterial;
        mesh.mapId = id;
        mesh.meshFrom = id;

        texture.dispose();
        resolve();
      } catch (error) {
        console.error("设置系统贴图失败:", error);
        reject(error);
      }
    });
  }

  /**
   * 设置外部贴图
   * @param {String} url - 贴图URL
   * @param {String} type - 贴图类型
   * @returns {Promise} 设置结果
   * @throws {Error} 设置外部贴图失败时抛出错误
   */
  onSetStorageModelMap(url, type) {
    return new Promise(async (resolve, reject) => {
      try {
        const uuid = store.selectMesh.uuid;
        const mesh = store.modelApi.scene.getObjectByProperty("uuid", uuid);
        if (!mesh) {
          resolve();
          return;
        }

        const loader = type === "hdr" ? new RGBELoader() : new THREE.TextureLoader();
        const texture = await loader.loadAsync(url);
        const newMaterial = mesh.material.clone();

        Object.assign(texture, {
          wrapS: THREE.MirroredRepeatWrapping,
          wrapT: THREE.MirroredRepeatWrapping,
          flipY: false,
          colorSpace: THREE.SRGBColorSpace,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter
        });

        newMaterial.map = texture;
        mesh.material = newMaterial;
        texture.dispose();
        resolve();
      } catch (error) {
        console.error("设置外部贴图失败:", error);
        reject(error);
      }
    });
  }

  /**
   * 选择材质
   * @param {String} name - 材质名称
   * @returns {Object|null} 选中的网格对象
   * @throws {Error} 选择材质失败时抛出错误
   */
  onChangeModelMaterial(name) {
    try {
      const mesh = store.modelApi.model.getObjectByName(name);
      if (!mesh) return null;

      store.modelApi.outlinePass.selectedObjects = [toRaw(mesh)];
      store.selectMeshAction(mesh);
      return mesh;
    } catch (error) {
      console.error("选择材质失败:", error);
      throw error;
    }
  }

  /**
   * 模型点击事件处理
   * @param {Event} event - 点击事件
   * @returns {boolean} 是否处理了点击事件
   * @throws {Error} 处理点击事件失败时抛出错误
   */
  onMouseClickModel(event) {
    try {
      const { clientHeight, clientWidth, offsetLeft, offsetTop } = store.modelApi.container;
      const { mouse, geometryGroup, raycaster, camera, outlinePass, transformControls } = store.modelApi;
      mouse.x = ((event.clientX - offsetLeft) / clientWidth) * 2 - 1;
      mouse.y = -((event.clientY - offsetTop) / clientHeight) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);

      let model = store.modelApi.model;
      if (geometryGroup.children.length) {
        model = geometryGroup;
      }
      if (!model) return false;

      const intersects = raycaster
        .intersectObjects(toRaw(model.children), true)
        .filter(item => item.object.isMesh && item.object.material);

      if (intersects.length > 0) {
        const intersectedObject = intersects[0].object;

        Object.assign(outlinePass, {
          visibleEdgeColor: new THREE.Color("#FF8C00"),
          hiddenEdgeColor: new THREE.Color("#8a90f3"),
          selectedObjects: [intersectedObject]
        });

        store.selectMeshAction(intersectedObject);

        if (transformControls) {
          const boundingBox = new THREE.Box3().setFromObject(intersectedObject);
          const { dragPosition } = intersectedObject.userData;

          const position = dragPosition || boundingBox.getCenter(new THREE.Vector3());
          if (!dragPosition) {
            intersectedObject.userData.dragPosition = position;
          }
          const transformControlsPlane = findObjectInScene(store.modelApi.scene, { type: "TransformControlsPlane" });
          transformControlsPlane.position.copy(position);
          transformControls.attach(intersectedObject);
        }
      } else if (!transformControls) {
        outlinePass.selectedObjects = [];
        store.selectMeshAction({});
      }
    } catch (error) {
      console.error("处理点击事件失败:", error);
      throw error;
    }
  }

  /**
   * 获取最新材质信息列表
   * @returns {Array} 材质列表
   * @throws {Error} 获取材质信息列表失败时抛出错误
   */
  onGetEditMeshList() {
    try {
      const meshList = [];
      store.modelApi.model.traverse(v => {
        if (!v.isMesh || !v.material) return;

        const { type } = v.material;
        meshList.push({
          meshName: v.name,
          meshFrom: v.meshFrom,
          ...getMaterialEditableState(v.material),
          visible: v.visible,
          type
        });
      });
      return meshList;
    } catch (error) {
      console.error("获取材质信息列表失败:", error);
      throw error;
    }
  }

  /**
   * 切换材质类型
   * @param {Object} activeMesh - 当前材质
   * @throws {Error} 切换材质类型失败时抛出错误
   */
  onChangeModelMeshType(activeMesh) {
    try {
      store.modelApi.model.traverse(v => {
        if (!v.isMesh || !v.material) return;

        // 记录切换前的完整可编辑属性，切换材质类型后尽量保留
        const sourceMaterial = v.material;
        const materialState = getMaterialEditableState(sourceMaterial);
        const { name, map } = sourceMaterial;

        // 源材质不支持的扩展属性（如基础材质没有金属度）不覆盖目标材质的自身默认值
        const transferState = { ...materialState };
        if (!("metalness" in sourceMaterial)) delete transferState.metalness;
        if (!("roughness" in sourceMaterial)) delete transferState.roughness;
        if (!sourceMaterial.emissive) delete transferState.emissive;
        if (!("emissiveIntensity" in sourceMaterial)) delete transferState.emissiveIntensity;
        if (!("envMapIntensity" in sourceMaterial)) delete transferState.envMapIntensity;
        if (!("flatShading" in sourceMaterial)) delete transferState.flatShading;

        if (activeMesh.type) {
          v.material = new THREE[activeMesh.type]({
            map,
            transparent: true,
            color: materialState.color,
            name
          });
        } else {
          v.material = store.modelApi.originalMaterials.get(v.uuid).clone();
        }

        applyMaterialEditableState(v.material, transferState);
      });
    } catch (error) {
      console.error("切换材质类型失败:", error);
      throw error;
    }
  }

  /**
   * 设置几何体材质列表
   * @throws {Error} 设置几何体材质列表失败时抛出错误
   */
  onSetGeometryMeshList() {
    try {
      store.modelApi.modelMaterialList = [];
      store.modelApi.model.traverse(v => {
        if (!v.isMesh || !v.material) return;
        v.castShadow = true;
        v.frustumCulled = !v.isSkinnedMesh;
        store.modelApi.modelMaterialList.push(v);
        store.modelApi.originalMaterials.set(v.uuid, v.material);
        v.mapId = v.name;
      });
    } catch (error) {
      console.error("设置几何体材质列表失败:", error);
      throw error;
    }
  }

  /**
   * 重置模型材质数据
   * @throws {Error} 重置模型材质数据失败时抛出错误
   */
  initModelMaterial() {
    try {
      store.modelApi.model.traverse(v => {
        if (!v.isMesh || !v.material) return;

        const originalMaterial = store.modelApi.originalMaterials.get(v.uuid);
        v.material = originalMaterial.clone();
        v.mapId = originalMaterial.userData.mapId;
        v.visible = true;
        v.meshFrom = null;
      });

      store.modelApi.modelMaterialList.forEach(v => {
        v.visible = true;
        const originalMaterial = store.modelApi.originalMaterials.get(v.uuid);
        if (originalMaterial?.userData?.mapId !== undefined) {
          v.mapId = originalMaterial.userData.mapId;
        }
        const materialState = getMaterialEditableState(originalMaterial);
        if (v.material?.isMaterial) {
          // 几何体网格：列表项就是 Mesh 本身，v.material 是真实 THREE 材质
          applyMaterialEditableState(v.material, materialState);
        } else {
          // 模型材质：列表项是轻量数据副本
          v.material = materialState;
        }
      });

      store.selectMeshAction({});
    } catch (error) {
      console.error("重置模型材质数据失败:", error);
      throw error;
    }
  }
}
