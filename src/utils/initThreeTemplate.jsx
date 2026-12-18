// Vue相关
import { defineComponent, h, createApp } from "vue";
import { ElIcon, ElMessage } from "element-plus";
import * as ElementPlusIconsVue from "@element-plus/icons-vue";

// Three.js核心
import * as THREE from "three";

// Three.js控制器和加载器
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader";

// Three.js后期处理
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { OutlinePass } from "three/examples/jsm/postprocessing/OutlinePass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

// Three.js渲染器
import { CSS3DObject, CSS3DRenderer } from "three/addons/renderers/CSS3DRenderer.js";

// 项目配置和工具函数
import { vertexShader, fragmentShader } from "@/config/constant.js";
import { mapImageList } from "@/config/model";
import { lightPosition, onlyKey, debounce, getAssetsFile, getRenderPixelRatio } from "@/utils/utilityFunction";
import { isProceduralView, createProceduralSkyTexture } from "@/utils/proceduralSky";

// 辉光合成器分辨率倍率（半分辨率足以保证柔光效果，同时大幅降低 GPU 负载）
const GLOW_RENDER_SCALE = 0.5;

/**
 * @describe three.js 组件数据初始化方法
 * @param {Object} config 组件参数配置信息
 * @param {String} elementId 容器元素ID
 */
class renderModel {
  constructor(config, elementId) {
    // 基础配置
    this.config = config;
    this.container = document.querySelector("#" + elementId);
    // 场景相关
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.model = null;
    // 程序化全景背景纹理（用于销毁时释放渲染目标）
    this.backgroundTexture = null;

    // 加载器配置
    this.fileLoaderMap = {
      glb: new GLTFLoader(),
      fbx: new FBXLoader(this.loadingManager),
      gltf: new GLTFLoader(),
      obj: new OBJLoader(this.loadingManager),
      stl: new STLLoader()
    };

    // 动画相关
    this.modelAnimation = null;
    this.animationMixer = null;
    this.animationClock = new THREE.Clock();
    this.animationFrame = null;
    this.rotationAnimationFrame = null;
    this.animateClipAction = null;
    this.loopMap = {
      LoopOnce: THREE.LoopOnce,
      LoopRepeat: THREE.LoopRepeat,
      LoopPingPong: THREE.LoopPingPong
    };

    // 辅助工具
    this.gridHelper = null;
    this.axesHelper = null;
    this.planeGeometry = null;

    // 材质与贴图
    this.modelMaterialList = null;
    this.modelTextureMap = null;
    this.glowMaterialList = null;
    this.materials = {};

    // 后期处理
    this.effectComposer = null;
    this.outlinePass = null;
    this.renderAnimation = null;
    this.glowComposer = null;
    this.unrealBloomPass = null;
    this.shaderPass = null;

    // 交互相关
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.onWindowResizesListener = null;
    this.onMouseMoveListener = null;

    // CSS3D渲染
    this.css3DRenderer = null;

    // 性能相关：复用加载器、resize 节流帧
    this.dracoLoader = null;
    this.gltfLoader = null;
    this._resizeRaf = null;
  }

  async init() {
    try {
      // 初始化基础场景
      this.initRender();
      this.initCamera();
      this.initScene();
      this.initControls();

      // 加载模型
      const load = await this.loadModel(this.config.fileInfo);

      // 设置场景效果
      await Promise.all([
        this.createEffectComposer(),
        this.setSceneBackground(),
        this.setModelMaterial(),
        this.setModelLaterStage(),
        this.setSceneLight(),
        this.setModelAnimation(),
        this.setModelAxleLine(),
        this.setSceneTagsRender()
      ]);

      // 启动渲染
      this.sceneAnimation();
      this.addEvenListMouseListener();

      return load;
    } catch (error) {
      console.error("初始化3D场景失败:", error);
      throw error;
    }
  }
  // 创建渲染器
  initRender() {
    // 主画面经 EffectComposer（2x MSAA）合成，默认帧缓冲无需抗锯齿；关闭 preserveDrawingBuffer 提升合成效率
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance"
    });
    //设置屏幕像素比（高分屏限制上限，避免 2x/3x 渲染像素量暴涨）
    this.renderer.setPixelRatio(getRenderPixelRatio());
    //渲染的尺寸大小
    const { clientHeight, clientWidth } = this.container;
    this.renderer.setSize(clientWidth, clientHeight);
    //色调映射
    this.renderer.toneMapping = THREE.ReinhardToneMapping;
    this.renderer.autoClear = true;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    //曝光
    this.renderer.toneMappingExposure = 2;
    // 阴影每帧只刷新一次，描边/辉光/主渲染多次 render 复用同一张阴影贴图
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.container.appendChild(this.renderer.domElement);

    // 创建一个CSS3DRenderer
    this.css3DRenderer = new CSS3DRenderer();
    this.css3DRenderer.setSize(clientWidth, clientHeight);
    this.css3DRenderer.domElement.style.position = "absolute";
    this.css3DRenderer.domElement.style.pointerEvents = "none";
    this.css3DRenderer.domElement.style.top = 0;
  }
  // 创建相机
  initCamera() {
    const { clientHeight, clientWidth } = this.container;
    this.camera = new THREE.PerspectiveCamera(45, clientWidth / clientHeight, 0.25, 2000);
    // this.camera.near = 0.1

    const { camera } = this.config;
    if (!camera) return false;
    const { x, y, z } = camera;
    this.camera.position.set(x, y, z);
    this.camera.updateProjectionMatrix();
  }
  // 创建场景
  initScene() {
    this.scene = new THREE.Scene();
  }
  addEvenListMouseListener() {
    // 监听场景大小改变，跳转渲染尺寸
    this.onWindowResizesListener = this.onWindowResize;
    window.addEventListener("resize", this.onWindowResizesListener);
  }
  // 创建控制器
  initControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = true;
    this.controls.enableDamping = true;
    this.controls.target.set(0, 0, 0);
  }
  // 更新场景
  sceneAnimation() {
    if (!this.renderer) {
      this.renderAnimation = null;
      return;
    }
    this.renderAnimation = requestAnimationFrame(() => this.sceneAnimation());
    // 每帧只刷新一次阴影贴图，描边/辉光/主渲染的多次 render 直接复用
    this.renderer.shadowMap.needsUpdate = true;
    const { stage, tags } = this.config;
    //辉光效果开关开启时执行
    if (stage && stage.glow) {
      // 将不需要处理辉光的材质进行存储备份
      this.setMeshFlow();
    } else {
      this.effectComposer.render();
      this.controls.update();
    }

    // 3d标签渲染器
    if (tags && tags.dragTagList.length) {
      this.css3DRenderer.render(this.scene, this.camera);
    }
  }
  // 设置材质辉光
  setMeshFlow() {
    if (!this.glowComposer) return;
    const glowList = this.glowMaterialList || [];
    const scene = this.scene;
    const prevBackground = scene.background;
    const prevEnvironment = scene.environment;
    const hiddenObjects = [];

    // 隐藏不参与辉光的对象，代替每帧新建黑色材质，避免重复编译着色器与产生大量临时材质
    scene.traverse(v => {
      if (!v.visible) return;
      if (v instanceof THREE.GridHelper) {
        v.visible = false;
        hiddenObjects.push(v);
      } else if (v.isMesh && !glowList.includes(v.name)) {
        v.visible = false;
        hiddenObjects.push(v);
      }
    });

    scene.background = null;
    scene.environment = null;
    this.glowComposer.render();
    // 辉光渲染器执行完之后恢复现场
    scene.background = prevBackground;
    scene.environment = prevEnvironment;
    for (let i = 0; i < hiddenObjects.length; i++) {
      hiddenObjects[i].visible = true;
    }

    this.effectComposer.render();
    this.controls.update();
  }
  // 创建效果合成器
  createEffectComposer() {
    const { clientHeight, clientWidth } = this.container;
    const renderSize = new THREE.Vector2(clientWidth, clientHeight);

    // 主效果合成器
    this.effectComposer = new EffectComposer(
      this.renderer,
      new THREE.WebGLRenderTarget(clientWidth, clientHeight, {
        samples: 2 // 2x MSAA：配合像素比上限已足够平滑，较 4x 显著降低合成带宽
      })
    );

    // 基础渲染通道
    const renderPass = new RenderPass(this.scene, this.camera);
    this.effectComposer.addPass(renderPass);

    // 轮廓通道
    this.outlinePass = new OutlinePass(renderSize, this.scene, this.camera);
    this.configureOutlinePass();
    this.effectComposer.addPass(this.outlinePass);

    // 输出通道
    this.effectComposer.addPass(new OutputPass());

    // 说明：主合成目标已开启 2x MSAA，原先额外叠加的一层全屏 FXAA 属于重复抗锯齿，
    // 在 Retina 屏上还要多跑一遍全屏分辨率着色，这里移除该通道以降低 GPU 负载。

    // 统一按 pixelRatio 同步主合成器渲染目标尺寸，避免窗口 resize 前后分辨率跳变、像素量暴涨
    this.effectComposer.setSize(clientWidth, clientHeight);

    // 辉光通道
    this.setupBloomEffect(clientWidth, clientHeight);

    // 自定义着色器通道
    this.setupShaderPass();
  }

  configureOutlinePass() {
    this.outlinePass.visibleEdgeColor = new THREE.Color("#FF8C00");
    this.outlinePass.hiddenEdgeColor = new THREE.Color("#8a90f3");
    this.outlinePass.edgeGlow = 2.0;
    this.outlinePass.edgeThickness = 1;
    this.outlinePass.edgeStrength = 4;
    this.outlinePass.pulsePeriod = 100;
  }

  setupBloomEffect(width, height) {
    // 创建辉光通道
    this.unrealBloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0, 0, 0);

    // 辉光合成器：半分辨率、关闭 MSAA（辉光本身经过多级模糊，半分辨率即可保持视觉效果）
    const glowWidth = Math.max(1, Math.round(width * GLOW_RENDER_SCALE));
    const glowHeight = Math.max(1, Math.round(height * GLOW_RENDER_SCALE));
    const renderTarget = new THREE.WebGLRenderTarget(glowWidth, glowHeight, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      stencilBuffer: false
    });

    this.glowComposer = new EffectComposer(this.renderer, renderTarget);
    this.glowComposer.renderToScreen = false;
    this.glowComposer.addPass(new RenderPass(this.scene, this.camera));
    this.glowComposer.addPass(this.unrealBloomPass);
    this.glowComposer.setSize(glowWidth, glowHeight);
  }

  setupShaderPass() {
    this.shaderPass = new ShaderPass(
      new THREE.ShaderMaterial({
        uniforms: {
          baseTexture: { value: null },
          bloomTexture: { value: this.glowComposer.renderTarget2.texture },
          tDiffuse: { value: null },
          glowColor: { value: new THREE.Color() }
        },
        vertexShader,
        fragmentShader,
        defines: {}
      }),
      "baseTexture"
    );

    this.shaderPass.renderToScreen = true;
    this.shaderPass.needsSwap = true;
    this.effectComposer.addPass(this.shaderPass);
  }
  // 获取共享的 GLTF 加载器（避免每次加载都重新创建 DRACOLoader 与预加载解码器）
  getSharedGLTFLoader() {
    if (!this.gltfLoader) {
      const dracoLoader = new DRACOLoader();
      dracoLoader.setDecoderPath(`draco/`);
      dracoLoader.setDecoderConfig({ type: "js" });
      dracoLoader.preload();
      this.dracoLoader = dracoLoader;
      this.gltfLoader = new GLTFLoader().setDRACOLoader(dracoLoader);
    }
    return this.gltfLoader;
  }
  // 加载模型
  loadModel({ filePath, fileType, map }) {
    return new Promise((resolve, reject) => {
      let loader;
      if (["glb", "gltf"].includes(fileType)) {
        loader = this.getSharedGLTFLoader();
      } else {
        loader = this.fileLoaderMap[fileType];
      }
      loader.load(
        filePath,
        result => {
          switch (fileType) {
            case "glb":
              this.model = result.scene;
              break;
            case "fbx":
              this.model = result;
              break;
            case "gltf":
              this.model = result.scene;
              break;
            case "obj":
              this.model = result;
              break;
            case "stl":
              const material = new THREE.MeshStandardMaterial();
              const mesh = new THREE.Mesh(result, material);
              this.model = mesh;
              break;
            default:
              break;
          }
          this.getModelMaterialList(map);
          this.modelAnimation = result.animations || [];
          this.setModelPositionSize();
          this.glowMaterialList = this.modelMaterialList.map(v => v.name);
          this.scene.add(this.model);
          resolve(true);
        },
        () => {},
        err => {
          ElMessage.error("文件错误");
          console.log(err);
          reject();
        }
      );
    });
  }
  onWindowResize = () => {
    // rAF 节流：一帧内多次触发只执行一次实际尺寸更新
    if (this._resizeRaf) return;
    this._resizeRaf = requestAnimationFrame(() => {
      this._resizeRaf = null;
      this.applyWindowResize();
    });
  };
  // 实际更新窗口尺寸
  applyWindowResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    // 获取容器尺寸
    const { clientHeight, clientWidth } = this.container;

    // 更新相机参数
    this.camera.aspect = clientWidth / clientHeight;
    this.camera.updateProjectionMatrix();

    // 更新渲染器尺寸
    this.renderer.setSize(clientWidth, clientHeight);
    this.css3DRenderer?.setSize(clientWidth, clientHeight);

    // 更新后期处理效果
    if (this.effectComposer) {
      this.effectComposer.setSize(clientWidth, clientHeight);
    }

    // 更新辉光效果（半分辨率）
    if (this.glowComposer) {
      const glowWidth = Math.max(1, Math.round(clientWidth * GLOW_RENDER_SCALE));
      const glowHeight = Math.max(1, Math.round(clientHeight * GLOW_RENDER_SCALE));
      this.glowComposer.setSize(glowWidth, glowHeight);
    }
  }
  // 清除模型数据
  onClearModelData() {
    // 取消所有动画帧
    [this.rotationAnimationFrame, this.renderAnimation, this.animationFrame, this._resizeRaf].forEach(frame => {
      if (frame) cancelAnimationFrame(frame);
    });
    this._resizeRaf = null;

    // 清除场景中的网格和材质
    this.scene?.traverse(v => {
      if (v.type === "Mesh") {
        v.geometry?.dispose();
        v.material?.dispose();
      }
    });

    // 清除辅助对象
    [this.gridHelper, this.axesHelper].forEach(helper => {
      if (helper) {
        helper.clear();
        helper.dispose();
      }
    });

    // 清除渲染器和合成器
    [this.effectComposer, this.glowComposer].forEach(composer => {
      composer?.dispose();
    });
    this.outlinePass?.dispose?.();
    this.unrealBloomPass?.dispose?.();
    this.shaderPass?.dispose?.();

    // 释放程序化全景纹理（内部同时释放渲染目标）
    if (this.backgroundTexture) {
      this.backgroundTexture.dispose();
      this.backgroundTexture = null;
    }

    // 移除事件监听
    this.container?.removeEventListener("mousemove", this.onMouseMoveListener);
    window.removeEventListener("resize", this.onWindowResizesListener);

    // 清除场景和渲染器
    this.scene?.clear();
    this.renderer?.clear();
    // 释放共享加载器
    this.dracoLoader?.dispose?.();
    this.dracoLoader = null;
    this.gltfLoader = null;
    this.renderer?.dispose();
    this.camera?.clear();

    // 重置所有属性为null
    const properties = [
      "config",
      "container",
      "camera",
      "scene",
      "renderer",
      "controls",
      "model",
      "fileLoaderMap",
      "modelAnimation",
      "animationMixer",
      "animationClock",
      "animationFrame",
      "rotationAnimationFrame",
      "animateClipAction",
      "loopMap",
      "gridHelper",
      "axesHelper",
      "planeGeometry",
      "modelMaterialList",
      "effectComposer",
      "outlinePass",
      "renderAnimation",
      "raycaster",
      "mouse",
      "modelTextureMap",
      "glowComposer",
      "unrealBloomPass",
      "shaderPass",
      "glowMaterialList",
      "materials",
      "css3DRenderer",
      "backgroundTexture"
    ];

    properties.forEach(prop => {
      this[prop] = null;
    });
  }

  // 设置模型定位缩放大小
  setModelPositionSize() {
    //设置模型位置
    this.model.updateMatrixWorld();
    const box = new THREE.Box3().setFromObject(this.model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    // 计算缩放比例
    const maxSize = Math.max(size.x, size.y, size.z);
    const targetSize = 2.5; // 目标大小
    const scale = targetSize / (maxSize > 1 ? maxSize : 0.5);
    this.model.scale.set(scale, scale, scale);
    // 设置模型位置
    this.model.position.sub(center.multiplyScalar(scale));
    // 设置控制器最小缩放值
    this.controls.maxDistance = size.length() * 10;
    // 设置相机位置
    // this.camera.position.set(0, 2, 6)
    // 设置相机坐标系
    this.camera.updateProjectionMatrix();
  }
  // 获取当前模型材质
  getModelMaterialList() {
    this.modelMaterialList = [];
    this.model.traverse(v => {
      if (v.isMesh) {
        v.castShadow = true;
        // 普通网格恢复视锥剔除（仅蒙皮网格关闭，避免动画时被误剔除）
        v.frustumCulled = !v.isSkinnedMesh;
        if (v.material) {
          const newMaterial = v.material.clone();
          v.material = newMaterial;
          this.modelMaterialList.push(v);
        }
      }
    });
  }

  // 处理背景数据回填
  setSceneBackground() {
    const { background } = this.config;
    if (!background) return false;
    // 释放上一次由程序化全景创建的纹理与渲染目标
    if (this.backgroundTexture) {
      this.backgroundTexture.dispose();
      this.backgroundTexture = null;
    }
    // 设置背景
    if (background.visible) {
      const { color, image, viewImg, intensity, blurriness, type = 3 } = background;
      switch (type) {
        case 1:
          this.scene.background = new THREE.Color(color);
          break;
        case 2:
          const bgTexture = new THREE.TextureLoader().load(image);
          this.scene.background = bgTexture;
          bgTexture.dispose();
          break;
        case 3:
          // 程序化全景（procedural://view-N）：纯代码着色器生成，兼容旧图片URL配置
          if (isProceduralView(viewImg)) {
            const texture = createProceduralSkyTexture(this.renderer, viewImg);
            this.backgroundTexture = texture;
            this.scene.background = texture;
            this.scene.environment = texture;
            this.scene.backgroundIntensity = intensity;
            this.scene.backgroundBlurriness = blurriness;
          } else {
            const texture = new THREE.TextureLoader().load(viewImg);
            texture.mapping = THREE.EquirectangularReflectionMapping;
            this.scene.background = texture;
            this.scene.environment = texture;
            this.scene.backgroundIntensity = intensity;
            this.scene.backgroundBlurriness = blurriness;
            texture.dispose();
          }
          break;
        default:
          break;
      }
    } else {
      this.scene.background = new THREE.Color("#000");
    }
  }
  // 处理模型材质数据回填
  setModelMaterial() {
    const { material } = this.config;
    if (!material || !material.meshList) return false;
    const mapIdList = mapImageList.map(v => v.id);
    material.meshList.forEach(v => {
      const mesh = this.model.getObjectByProperty("name", v.meshName);
      if (!mesh) return false;
      const { color, opacity, depthWrite, depthTest, wireframe, visible, type, metalness, roughness, emissive, emissiveIntensity, envMapIntensity, flatShading, side } = v;
      const { map } = mesh?.material || {};
      if (material.materialType && map) {
        mesh.material = new THREE[type]({
          map
        });
      } else if (mesh.material) {
        mesh.material.map = map;
      }
      // 处理修改了贴图的材质
      if (v.meshFrom) {
        // 如果使用的是系统贴图
        if (mapIdList.includes(v.meshFrom)) {
          // 找到当前的系统材质
          const mapInfo = mapImageList.find(m => m.id == v.meshFrom) || {};
          // 加载系统材质贴图
          const mapTexture = new THREE.TextureLoader().load(mapInfo.url);
          mapTexture.wrapS = THREE.MirroredRepeatWrapping;
          mapTexture.wrapT = THREE.MirroredRepeatWrapping;
          mapTexture.flipY = false;
          mapTexture.colorSpace = THREE.SRGBColorSpace;
          mapTexture.minFilter = THREE.LinearFilter;
          mapTexture.magFilter = THREE.LinearFilter;
          // 如果当前模型的材质类型被修改了，则使用用新的材质type
          if (material.materialType) {
            mesh.material = new THREE[type]({
              map: mapTexture
            });
          } else {
            mesh.material.map = mapTexture;
          }
          mapTexture.dispose();
        } else {
          // 如果是当前模型材质自身贴图
          const meshFrom = this.model.getObjectByProperty("name", v.meshFrom);
          const { map } = meshFrom.material;
          // 如果当前模型的材质类型被修改了，则使用用新的材质type
          if (material.materialType) {
            mesh.material = new THREE[type]({
              map
            });
          } else {
            mesh.material.map = map;
          }
        }
      }
      // 设置材质显隐
      mesh.material.visible = visible;
      //设置材质颜色
      mesh.material.color.set(new THREE.Color(color));
      //设置网格
      mesh.material.wireframe = wireframe;
      // 设置深度写入
      mesh.material.depthWrite = depthWrite;
      //设置透明度
      mesh.material.transparent = true;
      mesh.material.opacity = opacity;
      // ===== 扩展材质属性（兼容旧保存数据：字段缺失时保持材质默认值） =====
      const materialState = mesh.material;
      if (depthTest !== undefined) materialState.depthTest = depthTest;
      if (metalness !== undefined && "metalness" in materialState) materialState.metalness = metalness;
      if (roughness !== undefined && "roughness" in materialState) materialState.roughness = roughness;
      if (emissive !== undefined && materialState.emissive) materialState.emissive.set(new THREE.Color(emissive));
      if (emissiveIntensity !== undefined && "emissiveIntensity" in materialState) {
        materialState.emissiveIntensity = emissiveIntensity;
      }
      if (envMapIntensity !== undefined && "envMapIntensity" in materialState) {
        materialState.envMapIntensity = envMapIntensity;
      }
      if (flatShading !== undefined && "flatShading" in materialState) materialState.flatShading = !!flatShading;
      if (side !== undefined) {
        const sideValue = THREE[side];
        if (sideValue !== undefined) materialState.side = sideValue;
      }
      // 平面着色/渲染面属于着色器编译参数，变更后需重新编译
      if (flatShading !== undefined || side !== undefined) materialState.needsUpdate = true;
    });
  }
  // 设置辉光和模型操作数据回填
  setModelLaterStage() {
    const { stage } = this.config;
    if (!stage) return false;
    const { threshold, strength, radius, toneMappingExposure, meshPositionList, color } = stage;
    // 设置辉光效果
    if (stage.glow) {
      this.unrealBloomPass.threshold = threshold;
      this.unrealBloomPass.strength = strength;
      this.unrealBloomPass.radius = radius;
      this.renderer.toneMappingExposure = toneMappingExposure;
      this.shaderPass.material.uniforms.glowColor.value = new THREE.Color(color);
    } else {
      this.unrealBloomPass.threshold = 0;
      this.unrealBloomPass.strength = 0;
      this.unrealBloomPass.radius = 0;
      this.renderer.toneMappingExposure = toneMappingExposure;
      this.shaderPass.material.uniforms.glowColor.value = new THREE.Color();
    }
    // 模型材质位置
    meshPositionList.forEach(v => {
      const mesh = this.model.getObjectByProperty("name", v.name);
      if (!mesh) return;
      const { rotation, scale, position } = v;
      mesh.rotation.set(rotation.x, rotation.y, rotation.z);
      mesh.scale.set(scale.x, scale.y, scale.z);
      mesh.position.set(position.x, position.y, position.z);
    });
  }
  // 处理灯光数据回填
  setSceneLight() {
    const { light } = this.config;
    if (!light) return false;
    // 环境光
    if (light.ambientLight) {
      // 创建环境光
      const ambientLight = new THREE.AmbientLight(light.ambientLightColor, light.ambientLightIntensity);
      ambientLight.visible = light.ambientLight;
      this.scene.add(ambientLight);
    }
    // 平行光
    if (light.directionalLight) {
      const directionalLight = new THREE.DirectionalLight(light.directionalLightColor, light.directionalLightIntensity);
      const { x, y, z } = lightPosition(light.directionalHorizontal, light.directionalVertical, light.directionalSistine);
      directionalLight.position.set(x, y, z);
      directionalLight.castShadow = light.directionShadow;
      directionalLight.visible = light.directionalLight;
      this.scene.add(directionalLight);
      const directionalLightHelper = new THREE.DirectionalLightHelper(directionalLight, 0.5);
      directionalLightHelper.visible = light.directionalLightHelper;
      this.scene.add(directionalLightHelper);
    }
    // 点光源
    if (light.pointLight) {
      const pointLight = new THREE.PointLight(light.pointLightColor, light.pointLightIntensity, 100);
      pointLight.visible = light.pointLight;
      const { x, y, z } = lightPosition(light.pointHorizontal, light.pointVertical, light.pointDistance);
      pointLight.position.set(x, y, z);
      this.scene.add(pointLight);
      // 创建点光源辅助线
      const pointLightHelper = new THREE.PointLightHelper(pointLight, 0.5);
      pointLightHelper.visible = light.pointLightHelper;
      this.scene.add(pointLightHelper);
    }
    // 聚光灯
    if (light.spotLight) {
      const spotLight = new THREE.SpotLight(light.spotLightColor, 900);
      spotLight.visible = light.spotLight;
      const texture = new THREE.TextureLoader().load(getAssetsFile("image/model-bg-1.jpg"));
      texture.dispose();
      spotLight.map = texture;
      spotLight.decay = 2;
      spotLight.shadow.mapSize.width = 1920;
      spotLight.shadow.mapSize.height = 1080;
      spotLight.shadow.camera.near = 1;
      spotLight.shadow.camera.far = 10;
      spotLight.intensity = light.spotLightIntensity;
      spotLight.angle = light.spotAngle;
      spotLight.penumbra = light.spotPenumbra;
      spotLight.shadow.focus = light.spotFocus;
      spotLight.castShadow = light.spotCastShadow;
      spotLight.distance = light.spotDistance;
      const { x, y, z } = lightPosition(light.spotHorizontal, light.spotVertical, light.spotSistine);
      spotLight.position.set(x, y, z);
      this.scene.add(spotLight);
      //创建聚光灯辅助线
      const spotLightHelper = new THREE.SpotLightHelper(spotLight);
      spotLightHelper.visible = light.spotLightHelper && light.spotLight;
      this.scene.add(spotLightHelper);
    }
    // 模型平面
    if (light.planeGeometry) {
      const geometry = new THREE.PlaneGeometry(light.planeWidth, light.planeHeight);
      let groundMaterial = new THREE.MeshStandardMaterial({
        color: light.planeColor
      });
      const planeGeometry = new THREE.Mesh(geometry, groundMaterial);
      planeGeometry.rotation.x = -Math.PI / 2;
      planeGeometry.position.set(0, -1.2, 0);
      planeGeometry.visible = light.planeGeometry;
      planeGeometry.material.side = THREE.DoubleSide;
      planeGeometry.geometry.verticesNeedUpdate = true;
      // 让地面接收阴影
      planeGeometry.receiveShadow = true;
      this.scene.add(planeGeometry);
    }
  }
  // 处理模型动画数据回填
  setModelAnimation() {
    const { animation } = this.config;
    if (!animation) return false;
    if (this.modelAnimation.length && animation && animation.visible) {
      this.animationMixer = new THREE.AnimationMixer(this.model);
      const { animationName, timeScale, weight, loop } = animation;
      // 模型动画
      const clip = THREE.AnimationClip.findByName(this.modelAnimation, animationName);
      if (clip) {
        this.animateClipAction = this.animationMixer.clipAction(clip);
        this.animateClipAction.setEffectiveTimeScale(timeScale);
        this.animateClipAction.setEffectiveWeight(weight);
        this.animateClipAction.setLoop(this.loopMap[loop]);
        this.animateClipAction.play();
      }
      this.animationFrameFun();
    }
    // 轴动画
    if (animation.rotationVisible) {
      const { rotationType, rotationSpeed } = animation;
      this.rotationAnimationFun(rotationType, rotationSpeed);
    }
  }
  // 模型动画帧
  animationFrameFun() {
    this.animationFrame = requestAnimationFrame(() => this.animationFrameFun());
    if (this.animationMixer) {
      this.animationMixer.update(this.animationClock.getDelta());
    }
  }
  // 轴动画帧
  rotationAnimationFun(rotationType, rotationSpeed) {
    this.rotationAnimationFrame = requestAnimationFrame(() => this.rotationAnimationFun(rotationType, rotationSpeed));
    this.model.rotation[rotationType] += rotationSpeed / 50;
  }
  // 模型轴辅助线配置
  setModelAxleLine() {
    const { attribute } = this.config;

    if (!attribute) return false;
    const {
      axesHelper,
      axesSize,
      color,
      divisions,
      gridHelper,
      positionX,
      positionY,
      positionZ,
      size,
      visible,
      x,
      y,
      z,
      rotationX,
      rotationY,
      rotationZ
    } = attribute;
    if (!visible) return false;
    //网格辅助线
    this.gridHelper = new THREE.GridHelper(size, divisions, color, color);
    this.gridHelper.position.set(x, y, z);
    this.gridHelper.visible = gridHelper;
    this.gridHelper.material.linewidth = 0.1;
    this.scene.add(this.gridHelper);
    // 坐标轴辅助线
    this.axesHelper = new THREE.AxesHelper(axesSize);
    this.axesHelper.visible = axesHelper;
    this.axesHelper.position.set(0, -0.5, 0);
    this.scene.add(this.axesHelper);
    // 设置模型位置
    this.model.position.set(positionX, positionY, positionZ);
    // 设置模型轴位置
    this.model.rotation.set(rotationX, rotationY, rotationZ);
    // 开启阴影
    this.renderer.shadowMap.enabled = true;
  }
  // 处理标签渲染
  setSceneTagsRender() {
    const { tags } = this.config;
    if (!tags?.dragTagList?.length) return;

    this.container.appendChild(this.css3DRenderer.domElement);

    const createTagElement = tagConfig => {
      const {
        backgroundColor,
        color,
        fontSize,
        height,
        iconColor,
        iconName,
        iconSize,
        innerText,
        positionX,
        positionY,
        positionZ,
        width
      } = tagConfig;

      const element = document.createElement("div");

      // 创建标签组件
      const TagComponent = createApp({
        render() {
          return (
            <div>
              <div
               className="text-center element-tag"
                style={{
                  width: `${width}px`,
                  height: `${height}px`,
                  fontSize: `${fontSize}px`,
                  color,
                  backgroundColor,
                  boxShadow: `0px 0px 4px ${backgroundColor}`
                }}
              >
                <span className="tag-txt">{innerText}</span>
              </div>
              <div
                className="text-center text-[#fff] text-[12px] tag-icon"
                style={{
                  fontSize: `${iconSize}px`,
                  color: iconColor
                }}
              >
                <ElIcon>{h(ElementPlusIconsVue[iconName])}</ElIcon>
              </div>
            </div>
          );
        }
      });

      // 挂载组件
      const vNode = TagComponent.mount(document.createElement("div"));
      element.appendChild(vNode.$el);

      // 创建3D对象
      const cssObject = new CSS3DObject(element);
      cssObject.position.set(positionX, positionY, positionZ);
      cssObject.scale.set(0.01, 0.01, 0.01);

      return cssObject;
    };

    // 批量创建标签并添加到场景
    tags.dragTagList.forEach(tagConfig => {
      const tagObject = createTagElement(tagConfig);
      this.scene.add(tagObject);
    });
  }
}

/**
 * 动态创建3D模型组件
 * @param {Object} config - 组件配置参数
 * @returns {Object} Vue组件
 */
function createThreeDComponent(config) {
  const elementId = `three-model-${onlyKey(5, 10)}`;
  let modelApi = null;
  // 组件创建时只生成一次防抖函数，避免每次 watch 触发都新建 timer 闭包
  const handlePropsResize = debounce(() => modelApi?.onWindowResize?.(), 200);

  return defineComponent({
    name: "ThreeDComponent",
    props: {
      width: [String, Number],
      height: [String, Number]
    },
    data: () => ({
      loading: false
    }),
    watch: {
      $props: {
        handler: () => {
          handlePropsResize();
        },
        deep: true
      }
    },

    async mounted() {
      try {
        this.loading = true;
        modelApi = new renderModel(config, elementId);
        await modelApi.init();
      } catch (err) {
        console.error("3D模型加载失败:", err);
      } finally {
        this.loading = false;
      }
    },

    beforeUnmount() {
      modelApi?.onClearModelData();
      modelApi = null;
    },
    render() {
      const style = {
        width: this.width ? `${this.width - 10}px` : "100%",
        height: this.height ? `${this.height - 10}px` : "100%",
        pointerEvents: this.width && this.height ? "none" : undefined
      };
      return <div id={elementId} style={style} v-zLoading={this.loading}></div>;
    }
  });
}

export default createThreeDComponent;
