import * as THREE from "three"; //导入整个 three.js核心库
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls"; //导入控制器模块，轨道控制器
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader"; //导入GLTF模块，模型解析器,根据文件格式来定
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutlinePass } from "three/addons/postprocessing/OutlinePass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { CSS3DRenderer } from "three/addons/renderers/CSS3DRenderer.js";
import { USDZExporter } from "three/addons/exporters/USDZExporter.js";
import { ElMessage } from "element-plus";
import { onlyKey, getAssetsFile, findObjectInScene, getRenderPixelRatio } from "@/utils/utilityFunction";
import modulesPrototype from "./modelEditClass/index";
import TWEEN from "@tweenjs/tween.js";
import { vertexShader, fragmentShader, MODEL_TYPE_ENUM } from "@/config/constant.js";
import backgroundModules from "./modelEditClass/backgroundModules";
import lightModules from "./modelEditClass/lightModules";
import materialModules from "./modelEditClass/materialModules";
import { createProceduralSkyTexture, getProceduralViewUrl } from "@/utils/proceduralSky";

const colors = ["#FF4500", "#90EE90", "#00CED1", "#1E90FF", "#C71585", "#FF4500", "#FAD400", "#1F93FF", "#90F090", "#C71585"];
// 辉光合成器分辨率倍率（半分辨率足以保证柔光效果，同时大幅降低 GPU 负载）
const GLOW_RENDER_SCALE = 0.5;
class renderModel {
  constructor(selector) {
    this.container = document.querySelector(selector);
    // 相机
    this.camera;
    // 场景
    this.scene = null;
    //渲染器
    this.renderer;
    // 控制器
    this.controls;
    // 页面初始加载时的相机/控制器状态（用于重置）
    this.initialCameraPosition = { x: 0, y: 2, z: 6 };
    this.initialControlsTarget = { x: 0, y: 0, z: 0 };
    // 模型
    this.model;
    // 几何体模型数组
    this.geometryGroup = new THREE.Group();
    // 多模型数组
    this.manyModelGroup = new THREE.Group();
    // 加载进度监听
    this.loadingManager = new THREE.LoadingManager();
    //文件加载器类型
    this.fileLoaderMap = {
      glb: new GLTFLoader(),
      fbx: new FBXLoader(this.loadingManager),
      gltf: new GLTFLoader(),
      obj: new OBJLoader(this.loadingManager),
      stl: new STLLoader()
    };
    //模型动画列表
    this.modelAnimation = [];
    //模型动画对象
    this.animationMixer;
    this.animationClock = new THREE.Clock();
    //动画帧
    this.animationFrame = null;
    // 轴动画帧
    this.rotationAnimationFrame = null;
    // 动画构造器
    this.animateClipAction = null;
    // 动画循环方式枚举
    this.loopMap = {
      LoopOnce: THREE.LoopOnce,
      LoopRepeat: THREE.LoopRepeat,
      LoopPingPong: THREE.LoopPingPong
    };
    // 网格辅助线
    this.gridHelper;
    // 坐标轴辅助线
    this.axesHelper;
    // 环境光
    this.ambientLight;
    //平行光
    this.directionalLight;
    // 平行光辅助线
    this.directionalLightHelper;
    // 点光源
    this.pointLight;
    //点光源辅助线
    this.pointLightHelper;
    //聚光灯
    this.spotLight;
    //聚光灯辅助线
    this.spotLightHelper;
    //模型平面
    this.planeGeometry;
    //模型材质列表
    this.modelMaterialList = [];
    // 模型材质原始数据缓存
    this.originalMaterials = new Map();
    // 效果合成器
    this.effectComposer;
    this.outlinePass;
    // 动画渲染器
    this.renderAnimation = null;
    // 碰撞检测
    this.raycaster = new THREE.Raycaster();
    // 鼠标位置
    this.mouse = new THREE.Vector2();
    // 辉光效果合成器
    this.glowComposer;
    this.glowRenderPass;
    // 辉光渲染器
    this.unrealBloomPass;
    // 辉光着色器
    this.shaderPass;
    // 需要辉光的材质
    this.glowMaterialList;
    this.materials = {};
    // 拖拽对象控制器
    this.transformControls;
    // 是否开启辉光
    this.glowUnrealBloomPass = false;
    // 窗口变化监听事件
    this.onWindowResizesListener;
    // 鼠标点击事件
    this.onMouseClickListener;
    // 模型上传进度条回调函数
    this.modelProgressCallback = e => e;
    // 当前拖拽的几何模型
    this.dragGeometryModel = {};
    // 当前模型加载状态
    this.loadingStatus = true;
    // 3d文字渲染器
    this.css3DRenderer = null;
    // 当前拖拽标签信息
    this.dragTag = {};
    //当前标签列表
    this.dragTagList = [];
    // 当前拖拽模型信息
    this.activeDragManyModel = {};
    // 渲染循环暂停状态（页面切走/keep-alive 失活时暂停，避免后台空转）
    this.isPaused = false;
    // 窗口尺寸变化节流帧
    this._resizeRaf = null;
    // 复用的 glTF / Draco 加载器（避免每次切换模型重复创建解码器）
    this.dracoLoader = null;
    this.gltfLoader = null;
    // 背景模块实例
    this.backgroundModules = new backgroundModules();
    // 灯光模块实例
    this.lightModules = new lightModules();
    // 材质模块实例
    this.materialModules = new materialModules();
  }

  init() {
    return new Promise(async resolve => {
      //初始化渲染器
      this.initRender();
      //初始化相机
      this.initCamera();
      //初始化场景
      this.initScene();
      //初始化控制器，控制摄像头,控制器一定要在渲染器后
      this.initControls();
      // 创建辅助线
      this.createHelper();
      // 创建灯光
      this.createLight();
      this.addEvenListMouseListener();
      const load = await this.loadModel({ filePath: "threeFile/glb/glb-7.glb", fileType: "glb" });
      // 创建效果合成器
      this.createEffectComposer();
      //场景渲染
      this.sceneAnimation();
      resolve(load);
    });
  }
  // 创建场景
  async initScene() {
    this.scene = new THREE.Scene();
    // 默认背景：程序化全景（对应原 view-4 穹顶温室），纯代码着色器生成
    const texture = createProceduralSkyTexture(this.renderer, getProceduralViewUrl(4));
    texture.mapping = THREE.EquirectangularReflectionMapping;
    this.scene.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = texture;
    this.scene.environment = texture;
    this.scene.backgroundIntensity = 1;
    this.scene.backgroundBlurriness = 1;
    // 交由背景模块统一跟踪，切换背景时可正确释放渲染目标
    this.backgroundModules.currentTexture = texture;
    this.backgroundModules.currentBackgroundType = "panorama";
  }
  // 创建相机
  initCamera() {
    const { clientHeight, clientWidth } = this.container;
    this.camera = new THREE.PerspectiveCamera(50, clientWidth / clientHeight, 0.05, 10000);
  }
  // 创建渲染器
  initRender() {
    // 主画面走 EffectComposer（内部已开启 2x MSAA），默认帧缓冲无需再开抗锯齿；
    // preserveDrawingBuffer 关闭以提升合成效率，下载封面时改为渲染后同步取图
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance"
    });
    //设置屏幕像素比（高分屏限制上限，避免像素量翻倍导致卡顿）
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
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // 关闭自动更新阴影：每帧只在首次 render 前标记一次，描边/辉光/主渲染多次 render 复用同一张阴影贴图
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
  // 更新场景
  sceneAnimation() {
    if (this.__v_raw) {
      this.__v_raw.sceneAnimation();
      return;
    }
    if (this.isPaused || !this.renderer || !this.container) {
      this.renderAnimation = null;
      return;
    }
    this.renderAnimation = requestAnimationFrame(() => this.sceneAnimation());
    // 等模型加载和相关数据处理完成在执行
    if (this.loadingStatus) {
      // 每帧只刷新一次阴影贴图，后续描边/辉光/主渲染的多次 render 直接复用
      this.renderer.shadowMap.needsUpdate = true;
      //辉光效果开关开启时执行
      if (this.glowUnrealBloomPass) {
        // 将不需要处理辉光的材质进行存储备份
        this.setMeshFlow();
      } else {
        this.effectComposer.render();
        this.controls.update();
      }
      TWEEN.update();
      // 3d标签渲染器
      if (this.dragTagList.length) {
        this.css3DRenderer.render(this.scene, this.camera);
      }
    }
  }
  // 暂停渲染循环（路由失活时调用，避免隐藏页面继续渲染）
  onPauseRender() {
    const self = this.__v_raw || this;
    if (self.isPaused) return;
    self.isPaused = true;
    cancelAnimationFrame(self.renderAnimation);
    self.renderAnimation = null;
  }
  // 恢复渲染循环
  onResumeRender() {
    // 通过 store（Vue 响应式代理）调用时，this 是 Proxy；渲染循环必须在原始实例上运行，
    // 否则代理过的 Scene/Mesh 会触发 three 只读属性异常，导致画面停止渲染
    const self = this.__v_raw || this;
    if (!self.isPaused || !self.renderer || !self.container) return;
    self.isPaused = false;
    self.renderer.shadowMap.needsUpdate = true;
    self.sceneAnimation();
  }
  // 获取复用的 glTF 加载器（内部复用 Draco 解码器，避免切换模型重复初始化）
  getSharedGLTFLoader() {
    if (!this.dracoLoader) {
      this.dracoLoader = new DRACOLoader();
      this.dracoLoader.setDecoderPath(`draco/`);
      this.dracoLoader.setDecoderConfig({ type: "js" });
      this.dracoLoader.preload();
    }
    if (!this.gltfLoader) {
      this.gltfLoader = new GLTFLoader().setDRACOLoader(this.dracoLoader);
    }
    return this.gltfLoader;
  }
  // 监听事件
  addEvenListMouseListener() {
    //监听场景大小改变，跳转渲染尺寸
    this.onWindowResizesListener = this.onWindowResizes.bind(this);
    window.addEventListener("resize", this.onWindowResizesListener);
    // 鼠标点击
    this.onMouseClickListener = this.materialModules.onMouseClickModel.bind(this);
    this.container.addEventListener("click", this.onMouseClickListener);
  }
  // 创建控制器
  initControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = true;
    this.controls.enableDamping = true;
    this.controls.minDistance = 1;
    this.controls.maxDistance = 50;
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }
  // 加载模型
  loadModel({ filePath, fileType, decomposeName }) {
    return new Promise(resolve => {
      this.loadingStatus = false;
      let loader;
      if (["glb", "gltf"].includes(fileType)) {
        loader = this.getSharedGLTFLoader();
      } else {
        loader = this.fileLoaderMap[fileType];
      }
      this.model?.dispose()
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
          this.model.decomposeName = decomposeName;
          this.materialModules.getModelMaterialList();
          this.materialModules.setModelPositionSize();

          // 需要辉光的材质
          this.glowMaterialList = this.modelMaterialList.map(v => v.name);
          this.scene.add(this.model);
          this.loadingStatus = true;
          resolve(true);
          this.getModelAnimationList(result);
        },
        xhr => {
          this.modelProgressCallback(xhr.loaded, xhr.total);
        },
        err => {
          ElMessage.error("文件错误");
          console.log(err);
          resolve(true);
        }
      );
    });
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
    // 辉光渲染完成后恢复现场
    scene.background = prevBackground;
    scene.environment = prevEnvironment;
    for (let i = 0; i < hiddenObjects.length; i++) {
      hiddenObjects[i].visible = true;
    }

    this.effectComposer.render();
    this.controls.update();
  }
  // 加载几何体模型
  setGeometryModel(model) {
    return new Promise((resolve) => {
      const { clientHeight, clientWidth, offsetLeft, offsetTop } = this.container;
      // 计算鼠标在屏幕上的坐标
      this.mouse.x = ((model.clientX - offsetLeft) / clientWidth) * 2 - 1;
      this.mouse.y = -((model.clientY - offsetTop) / clientHeight) * 2 + 1;
      this.raycaster.setFromCamera(this.mouse, this.camera);
      const intersects = this.raycaster.intersectObjects(this.scene.children, true);
      if (intersects.length > 0) {
        // 在控制台输出鼠标在场景中的位置
        const { type } = model;
        // 不需要赋值的key
        const notGeometryKey = ["id", "name", "modelType", "type"];
        const geometryData = Object.keys(model)
          .filter(key => !notGeometryKey.includes(key))
          .map(v => model[v]);
        // 创建几何体
        const geometry = new THREE[type](...geometryData);

        // 随机颜色
        const meshColor = colors[Math.ceil(Math.random() * 10)];
        const material = new THREE.MeshStandardMaterial({ color: new THREE.Color(meshColor), side: THREE.DoubleSide });
        const mesh = new THREE.Mesh(geometry, material);
        const { x, y, z } = intersects[0].point;
        mesh.position.set(x, y, z);

        const newMesh = mesh.clone();
        Object.assign(mesh.userData, {
          rotation: newMesh.rotation,
          scale: newMesh.scale,
          position: newMesh.position
        });

        mesh.name = type + "_" + onlyKey(4, 5);
        mesh.userData.geometry = true;
        this.geometryGroup.add(mesh);
        this.model = this.geometryGroup;
        this.materialModules.onSetGeometryMeshList(mesh);

        this.glowMaterialList = this.modelMaterialList.map(v => v.name);
        this.setModelMeshDrag({ transformType: true });
        this.scene.add(this.model);
        // 统一控制器缩放范围
        this.controls.minDistance = 1;
        this.controls.maxDistance = 50;
        this.loadingStatus = true;
        resolve(true);
      } else {
        ElMessage.warning("当前角度无法获取鼠标位置请调整“相机角度”在添加");
      }
    });
  }

  // 模型加载进度条回调函数
  onProgress(callback) {
    if (typeof callback == "function") {
      this.modelProgressCallback = callback;
    }
  }
  // 创建辅助线
  createHelper() {
    //网格辅助线
    this.gridHelper = new THREE.GridHelper(6, 18, "#fff", "rgb(193,193,193)");
    this.gridHelper.position.set(0, -0.59, -0.1);
    this.gridHelper.visible = false;
    this.scene.add(this.gridHelper);
    // 坐标轴辅助线
    this.axesHelper = new THREE.AxesHelper(2);
    this.axesHelper.visible = false;
    this.scene.add(this.axesHelper);
    // 开启阴影
    this.renderer.shadowMap.enabled = true;
  }
  // 创建光源
  createLight() {
    // 创建环境光
    this.ambientLight = new THREE.AmbientLight("#fff", 0.8);
    this.ambientLight.visible = true;
    this.scene.add(this.ambientLight);
    // 创建平行光
    this.directionalLight = new THREE.DirectionalLight("#fff", 5);
    this.directionalLight.position.set(-1.44, 2.2, 1);
    this.directionalLight.castShadow = true;
    this.directionalLight.visible = false;
    this.scene.add(this.directionalLight);
    // 创建平行光辅助线
    this.directionalLightHelper = new THREE.DirectionalLightHelper(this.directionalLight, 0.3);
    this.directionalLightHelper.visible = false;
    this.scene.add(this.directionalLightHelper);

    // 创建点光源
    this.pointLight = new THREE.PointLight(0xff0000, 5, 100);
    this.pointLight.visible = false;
    this.scene.add(this.pointLight);
    // 创建点光源辅助线
    this.pointLightHelper = new THREE.PointLightHelper(this.pointLight, 0.5);
    this.pointLightHelper.visible = false;
    this.scene.add(this.pointLightHelper);

    //  创建聚光灯
    this.spotLight = new THREE.SpotLight("#00BABD", 900);
    this.spotLight.visible = false;
    this.spotLight.map = new THREE.TextureLoader().load(getAssetsFile("image/model-bg-1.jpg"));
    this.spotLight.decay = 2;
    // 阴影贴图从 1920x1080 调整为 1024x1024，聚光灯阴影清晰度基本无损，显存与阴影渲染开销显著降低
    this.spotLight.shadow.mapSize.width = 1024;
    this.spotLight.shadow.mapSize.height = 1024;
    this.spotLight.shadow.camera.near = 1;
    this.spotLight.shadow.camera.far = 10;
    this.scene.add(this.spotLight);
    //创建聚光灯辅助线
    this.spotLightHelper = new THREE.SpotLightHelper(this.spotLight);
    this.spotLightHelper.visible = false;
    this.scene.add(this.spotLightHelper);

    const geometry = new THREE.PlaneGeometry(2000, 2000);
    const planeMaterial = new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.5 });

    this.planeGeometry = new THREE.Mesh(geometry, planeMaterial);
    this.planeGeometry.rotation.x = -Math.PI / 2;

    this.planeGeometry.position.set(0, -1.2, 0);
    this.planeGeometry.receiveShadow = true;
    this.planeGeometry.material.side = THREE.DoubleSide;
    this.planeGeometry.material.color.set("#23191F");
    this.planeGeometry.geometry.verticesNeedUpdate = true;
    this.scene.add(this.planeGeometry);
  }
  // 创建效果合成器
  createEffectComposer() {
    if (!this.container) return false;
    const { clientHeight, clientWidth } = this.container;
    this.effectComposer = new EffectComposer(
      this.renderer,
      new THREE.WebGLRenderTarget(clientWidth, clientHeight, {
        samples: 2 // 2x MSAA：配合像素比上限已足够平滑，较 4x 显著降低合成带宽
      })
    );
    const renderPass = new RenderPass(this.scene, this.camera);

    this.effectComposer.addPass(renderPass);

    this.outlinePass = new OutlinePass(new THREE.Vector2(clientWidth, clientHeight), this.model, this.camera);
    this.outlinePass.visibleEdgeColor = new THREE.Color("#FF8C00"); // 可见边缘的颜色
    this.outlinePass.hiddenEdgeColor = new THREE.Color("#8a90f3"); // 不可见边缘的颜色
    this.outlinePass.edgeGlow = 2; // 发光强度
    this.outlinePass.usePatternTexture = false; // 是否使用纹理图案
    this.outlinePass.edgeThickness = 1; // 边缘浓度
    this.outlinePass.edgeStrength = 4; // 边缘的强度，值越高边框范围越大
    this.outlinePass.pulsePeriod = 200; // 闪烁频率，值越大频率越低
    this.effectComposer.addPass(this.outlinePass);
    let outputPass = new OutputPass();
    this.effectComposer.addPass(outputPass);

    // 说明：主合成目标已开启 2x MSAA，原先额外叠加的一层全屏 FXAA 属于重复抗锯齿，
    // 在 Retina 屏上还要多跑一遍全屏分辨率着色，这里移除该通道以降低 GPU 负载。

    // 统一按 pixelRatio 同步主合成器渲染目标尺寸，避免窗口 resize 前后分辨率跳变、像素量暴涨
    this.effectComposer.setSize(clientWidth, clientHeight);

    //创建辉光效果（半分辨率合成器：辉光本身为模糊光晕，半分辨率即可保持效果并减少 75% 像素开销）
    this.unrealBloomPass = new UnrealBloomPass(new THREE.Vector2(clientWidth, clientHeight), 1.5, 0.4, 0.85);
    // 辉光合成器（不再叠加 MSAA，后续的多级模糊会自然平滑）
    const renderTargetParameters = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      stencilBuffer: false
    };
    const glowWidth = Math.max(1, Math.round(clientWidth * GLOW_RENDER_SCALE));
    const glowHeight = Math.max(1, Math.round(clientHeight * GLOW_RENDER_SCALE));
    const glowRender = new THREE.WebGLRenderTarget(glowWidth, glowHeight, renderTargetParameters);
    this.glowComposer = new EffectComposer(this.renderer, glowRender);
    this.glowComposer.renderToScreen = false;
    this.glowRenderPass = new RenderPass(this.scene, this.camera);
    this.glowComposer.addPass(this.glowRenderPass);
    this.glowComposer.addPass(this.unrealBloomPass);
    this.glowComposer.setSize(glowWidth, glowHeight);
    // 着色器
    this.shaderPass = new ShaderPass(
      new THREE.ShaderMaterial({
        uniforms: {
          baseTexture: { value: null },
          bloomTexture: { value: this.glowComposer.renderTarget2.texture },
          tDiffuse: { value: null },
          glowColor: { value: null }
        },
        vertexShader,
        fragmentShader,
        defines: {}
      }),
      "baseTexture"
    );

    this.shaderPass.material.uniforms.glowColor.value = new THREE.Color();
    this.shaderPass.renderToScreen = true;
    this.shaderPass.needsSwap = true;
    this.shaderPass.name = "ShaderColor";
  }
  // 切换模型
  onSwitchModel(model) {
    return new Promise(async (resolve, reject) => {
      try {
        // 加载几何模型
        if (model.modelType && model.modelType == MODEL_TYPE_ENUM.Geometry) {
          this.modelAnimation = [];
          this.camera.fov = 80;
          this.camera.updateProjectionMatrix();
          await this.setGeometryModel(model);
          this.outlinePass.renderScene = this.geometryGroup;
          resolve();
        } else {
          this.clearSceneModel();
          // 加载模型
          const load = await this.loadModel(model);
          this.outlinePass.renderScene = this.model;
          // 模型加载成功返回 true
          resolve({ load, filePath: model.filePath });
        }
      } catch (err) {
        console.log(err);
        reject();
      }
    });
  }

  // 监听窗口变化（用 rAF 合并连续的 resize 事件，避免拖拽窗口时反复重建渲染目标）
  onWindowResizes() {
    if (!this.container) return false;
    if (this._resizeRaf) cancelAnimationFrame(this._resizeRaf);
    this._resizeRaf = requestAnimationFrame(() => {
      this._resizeRaf = null;
      this.applyWindowResize();
    });
  }
  // 实际应用窗口尺寸变化
  applyWindowResize() {
    if (!this.container) return false;
    const { clientHeight, clientWidth } = this.container;
    //调整屏幕大小
    this.camera.aspect = clientWidth / clientHeight; // 摄像机宽高比例
    this.camera.updateProjectionMatrix(); //相机更新矩阵，将3d内容投射到2d面上转换
    this.renderer.setSize(clientWidth, clientHeight);
    this.css3DRenderer.setSize(clientWidth, clientHeight);
    if (this.effectComposer) {
      this.effectComposer.setSize(clientWidth, clientHeight);
    }
    if (this.glowComposer) {
      this.glowComposer.setSize(
        Math.max(1, Math.round(clientWidth * GLOW_RENDER_SCALE)),
        Math.max(1, Math.round(clientHeight * GLOW_RENDER_SCALE))
      );
    }
  }
  // 下载场景封面
  onDownloadSceneCover() {
    let link = document.createElement("a");
    let canvas = this.renderer.domElement;
    // 已关闭 preserveDrawingBuffer，需要先同步渲染一帧再取图
    if (this.renderer && this.scene && this.camera) {
      this.renderer.shadowMap.needsUpdate = true;
      if (this.glowUnrealBloomPass) {
        this.setMeshFlow();
      } else if (this.effectComposer) {
        this.effectComposer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }
    link.href = canvas.toDataURL("image/png");
    link.download = `${new Date().toLocaleString()}.png`;
    link.click();
    ElMessage.success("下载成功");
  }
  // 导出模型
  onExporterModel(type) {
    if (type == "usdz") {
      const exporter = new USDZExporter();
      exporter.parse(this.scene, usdz => {
        // 将导出的 USDZ 数据保存为文件或进行其他操作
        const blob = new Blob([usdz], { type: "model/vnd.usdz+zip" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${new Date().toLocaleString()}.usdz`;
        link.click();
        URL.revokeObjectURL(url);
        ElMessage.success("导出成功");
      });
    } else {
      const exporter = new GLTFExporter();
      const options = {
        trs: true, // 是否保留位置、旋转、缩放信息
        animations: this.modelAnimation, // 导出的动画
        binary: type == "glb" ? true : false, // 是否以二进制格式输出
        embedImages: true, //是否嵌入贴图
        onlyVisible: true, //是否只导出可见物体
        includeCustomExtensions: true
      };
      exporter.parse(
        this.model,
        result => {
          if (result instanceof ArrayBuffer) {
            // 将结果保存为GLB二进制文件
            saveArrayBuffer(result, `${new Date().toLocaleString()}.glb`);
          } else {
            // 将结果保存为GLTF JSON文件
            saveString(JSON.stringify(result), `${new Date().toLocaleString()}.gltf`);
          }
          function saveArrayBuffer(buffer, filename) {
            // 将二进制数据保存为文件
            const blob = new Blob([buffer], { type: "application/octet-stream" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = filename;
            link.click();
            URL.revokeObjectURL(url);
            ElMessage.success("导出成功");
          }
          function saveString(text, filename) {
            // 将字符串数据保存为文件
            const blob = new Blob([text], { type: "application/json" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = filename;
            link.click();
            URL.revokeObjectURL(url);
            ElMessage.success("导出成功");
          }
        },
        err => {
          ElMessage.error(err);
        },
        options
      );
    }
  }

  // 清除模型数据
  onClearModelData() {
    cancelAnimationFrame(this.rotationAnimationFrame);
    cancelAnimationFrame(this.renderAnimation);
    cancelAnimationFrame(this.animationFrame);
    if (this._resizeRaf) cancelAnimationFrame(this._resizeRaf);
    this._resizeRaf = null;
    this.isPaused = true;
    this.container.removeEventListener("click", this.onMouseClickListener);
    window.removeEventListener("resize", this.onWindowResizesListener);
    this.scene.traverse(v => {
      if (v.type === "Mesh") {
        v.geometry.dispose();
        v.material.dispose();
      }
      if (v.isMesh) {
        v.geometry.dispose();
        v.material.dispose();
      }
    });
    // 释放背景纹理（含程序化全景渲染目标）
    this.backgroundModules?.dispose?.();
    this.scene.clear();
    // 释放后期合成器与渲染目标
    this.effectComposer?.dispose?.();
    this.glowComposer?.dispose?.();
    this.outlinePass?.dispose?.();
    this.unrealBloomPass?.dispose?.();
    this.shaderPass?.dispose?.();
    this.dracoLoader?.dispose?.();
    this.dracoLoader = null;
    this.gltfLoader = null;
    this.renderer.dispose();
    this.renderer.clear();
    this.container = null;
    // 相机
    this.camera = null;
    // 场景
    this.scene = null;
    //渲染器
    this.renderer = null;
    // 控制器
    this.controls = null;
    // 模型
    this.model = null;
    //文件加载器类型
    this.fileLoaderMap = null;
    //模型动画列表
    this.modelAnimation = null;
    //模型动画对象
    this.animationMixer = null;
    this.animationClock = null;
    //动画帧
    this.animationFrame = null;
    // 轴动画帧
    this.rotationAnimationFrame = null;
    // 动画构造器
    this.animateClipAction = null;
    // 动画循环方式枚举
    this.loopMap = null;
    // 网格辅助线
    this.gridHelper = null;
    // 坐标轴辅助线
    this.axesHelper = null;
    // 环境光
    this.ambientLight = null;
    //平行光
    this.directionalLight = null;
    // 平行光辅助线
    this.directionalLightHelper = null;
    // 点光源
    this.pointLight = null;
    //点光源辅助线
    this.pointLightHelper = null;
    //聚光灯
    this.spotLight = null;
    //聚光灯辅助线
    this.spotLightHelper = null;
    //模型平面
    this.planeGeometry = null;
    //模型材质列表
    this.modelMaterialList = [];
    this.originalMaterials.clear();
    // 效果合成器
    this.effectComposer = null;
    this.outlinePass = null;
    // 动画渲染器
    this.renderAnimation = null;
    // 碰撞检测
    this.raycaster = null;
    // 鼠标位置
    this.mouse = null;
    // 辉光效果合成器
    if (this.glowComposer) {
      this.glowComposer.renderer.clear();
    }
    this.glowComposer = null;
    // 辉光渲染器
    this.unrealBloomPass = null;
    //辉光着色器
    this.shaderPass = null;
    // 需要辉光的材质
    this.glowMaterialList = null;
    this.materials = null;
    // 拖拽对象控制器
    this.transformControls = null;
    this.dragGeometryModel = null;
    this.glowUnrealBloomPass = false;
    // 3d文字渲染器
    this.css3DRenderer = null;
    // 当前拖拽标签信息
    this.dragTag = {};
    //当前标签列表
    this.dragTagList = [];
    // 当前拖拽模型信息
    this.activeDragManyModel = {};
  }

  // 清除场景模型数据
  clearSceneModel() {
    try {
      this.camera.fov = 50;

      // 1. 先停止所有动画和动画帧
      if (this.animationMixer) {
        this.animationMixer.stopAllAction();
        this.animationMixer = null;
      }
      cancelAnimationFrame(this.animationFrame);
      cancelAnimationFrame(this.rotationAnimationFrame);

      // 2. 递归释放场景中所有几何体、材质和纹理资源
      this.disposeSceneObjects();

      // 3. 清理几何体和多模型组
      this.dragGeometryModel = {};
      this.activeDragManyModel = {};

      // 安全清理几何体组
      if (this.geometryGroup) {
        this.geometryGroup.clear();
        this.scene.remove(this.geometryGroup);
      }

      // 安全清理多模型组
      if (this.manyModelGroup) {
        this.manyModelGroup.clear();
        this.scene.remove(this.manyModelGroup);
      }

      // 4. 移除场景中的多模型
      const removeModelList = this.scene.children.filter(v =>
        v.userData && v.userData.type === MODEL_TYPE_ENUM.ManyModel
      );
      removeModelList.forEach(v => {
        this.scene.remove(v);
      });

      // 5. 移除主模型
      if (this.model) {
        this.scene.remove(this.model);
        this.model = null;
      }

      // 6. 重置材质相关状态
      this.glowUnrealBloomPass = false;
      this.glowMaterialList = [];
      this.modelMaterialList = [];
      this.originalMaterials.clear();
      this.materials = {};

      // 7. 清理变换控制器
      if (this.transformControls) {
        this.transformControls.detach();
        const transformControlsPlane = findObjectInScene(this.scene, { type: "TransformControlsPlane" });
        if (transformControlsPlane) {
          this.scene.remove(transformControlsPlane);
        }
        this.scene.remove(this.transformControls);
        this.transformControls = null;
      }

      // 8. 清理效果合成器
      if (this.effectComposer && this.shaderPass) {
        this.effectComposer.removePass(this.shaderPass);
      }

      // 9. 重置渲染器和后期处理参数
      this.renderer.toneMappingExposure = 2;
      if (this.outlinePass) {
        this.outlinePass.selectedObjects = [];
      }

      if (this.unrealBloomPass) {
        Object.assign(this.unrealBloomPass, {
          threshold: 0,
          strength: 0,
          radius: 0
        });
      }

      if (this.shaderPass && this.shaderPass.material && this.shaderPass.material.uniforms) {
        this.shaderPass.material.uniforms.glowColor.value = new THREE.Color();
      }

      // 10. 重置网格和坐标轴配置
      const config = {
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
      };

      if (this.lightModules && typeof this.lightModules.onResettingLight === 'function') {
        this.lightModules.onResettingLight({ ambientLight: true });
      }

      if (typeof this.onSetModelGridHelper === 'function') {
        this.onSetModelGridHelper(config);
      }
      if (typeof this.onSetModelGridHelperSize === 'function') {
        this.onSetModelGridHelperSize(config);
      }
      if (typeof this.onSetModelAxesHelper === 'function') {
        this.onSetModelAxesHelper(config);
      }
      if (typeof this.clearSceneTags === 'function') {
        this.clearSceneTags();
      }

      // 11. 强制垃圾回收（如果可用）
      if (typeof window !== 'undefined' && window.gc) {
        window.gc();
      }

    } catch (error) {
      console.warn('Error during scene cleanup:', error);
    }
  }

  // 递归释放场景中所有几何体、材质和纹理资源
  disposeSceneObjects() {
    if (!this.scene) return;

    this.scene.traverse((object) => {
      try {
        // 释放几何体
        if (object.geometry) {
          object.geometry.dispose();
        }

        // 释放材质及其纹理
        if (object.material) {
          this.disposeMaterial(object.material);
        }

        // 释放LOD对象的几何体和材质
        if (object.isLOD) {
          object.levels.forEach((level) => {
            if (level.object) {
              if (level.object.geometry) {
                level.object.geometry.dispose();
              }
              if (level.object.material) {
                this.disposeMaterial(level.object.material);
              }
            }
          });
        }

        // 释放骨骼和蒙皮数据
        if (object.isSkinnedMesh) {
          if (object.skeleton) {
            object.skeleton.dispose();
          }
        }

      } catch (error) {
        console.warn('Error disposing object:', object, error);
      }
    });
  }

  // 释放材质及其相关资源
  disposeMaterial(material) {
    if (!material) return;

    try {
      // 处理材质数组
      const materials = Array.isArray(material) ? material : [material];

      materials.forEach((mat) => {
        if (!mat) return;

        // 释放纹理
        if (mat.map) mat.map.dispose();
        if (mat.normalMap) mat.normalMap.dispose();
        if (mat.roughnessMap) mat.roughnessMap.dispose();
        if (mat.metalnessMap) mat.metalnessMap.dispose();
        if (mat.emissiveMap) mat.emissiveMap.dispose();
        if (mat.aoMap) mat.aoMap.dispose();
        if (mat.alphaMap) mat.alphaMap.dispose();
        if (mat.bumpMap) mat.bumpMap.dispose();
        if (mat.displacementMap) mat.displacementMap.dispose();
        if (mat.envMap) mat.envMap.dispose();
        if (mat.lightMap) mat.lightMap.dispose();

        // 释放材质本身
        mat.dispose();
      });

    } catch (error) {
      console.warn('Error disposing material:', material, error);
    }
  }
  // 设置当前被拖拽的几何模型
  setDragGeometryModel(model) {
    this.dragGeometryModel = model;
  }
  // 设置当前被拖拽的多模型
  setDragManyModel(model) {
    this.activeDragManyModel = model;
  }
  // 加载多模型
  onLoadManyModel(model) {
    return new Promise((resolve, reject) => {
      const { clientHeight, clientWidth, offsetLeft, offsetTop } = this.container;
      const { filePath, fileType, name } = model;
      // 计算鼠标在屏幕上的坐标
      this.mouse.x = ((model.clientX - offsetLeft) / clientWidth) * 2 - 1;
      this.mouse.y = -((model.clientY - offsetTop) / clientHeight) * 2 + 1;
      this.raycaster.setFromCamera(this.mouse, this.camera);
      const intersects = this.raycaster.intersectObjects(this.scene.children, true);
      if (intersects.length > 0) {
        this.loadingStatus = false;
        let loader;
        if (["glb", "gltf"].includes(fileType)) {
          loader = this.getSharedGLTFLoader();
        } else {
          loader = this.fileLoaderMap[fileType];
        }
        let manyModel;
        loader.load(
          filePath,
          result => {
            switch (fileType) {
              case "glb":
                manyModel = result.scene;
                break;
              case "fbx":
                manyModel = result;
                break;
              case "gltf":
                manyModel = result.scene;
                break;
              case "obj":
                manyModel = result;
                break;
              case "stl":
                const material = new THREE.MeshStandardMaterial();
                const mesh = new THREE.Mesh(result, material);
                manyModel = mesh;
                break;
              default:
                break;
            }
            this.getManyModelAnimationList(result.animations);

            // 设置模型位置
            const { x, y, z } = intersects[0].point;
            manyModel.position.set(x, y, z);
            const box = new THREE.Box3().setFromObject(manyModel);
            const size = box.getSize(new THREE.Vector3());
            const maxSize = Math.max(size.x, size.y, size.z);
            const targetSize = 1.2;
            const scale = targetSize / (maxSize > 1 ? maxSize : 0.5);
            manyModel.scale.set(scale, scale, scale);
            manyModel.name = name;
            manyModel.userData = {
              type: MODEL_TYPE_ENUM.ManyModel,
              ...manyModel.userData
            };
            this.manyModelGroup.add(manyModel);
            this.model = this.manyModelGroup;
            this.outlinePass.renderScene = this.model;
            this.materialModules.getModelMaterialList();
            // 需要辉光的材质
            this.glowMaterialList = this.modelMaterialList.map(v => v.name);
            this.scene.add(this.model);
            this.loadingStatus = true;

            resolve({ load: true });
          },
          xhr => {
            this.modelProgressCallback(xhr.loaded, xhr.total);
          },
          err => {
            ElMessage.error(err);
            reject();
          }
        );
      } else {
        reject();
        ElMessage.warning("当前角度无法获取鼠标位置请调整“相机角度”在添加");
      }
    });
  }
  // 选择多模型切换
  chooseManyModel(uuid) {
    const chooseModel = this.scene.children.find(v => v.uuid == uuid);
    // 设置当前编辑模型
    this.model = chooseModel;
    this.outlinePass.renderScene = this.model;
    // 更新当前编辑的模型材质列表
    this.materialModules.getModelMaterialList();
  }
}

Object.assign(renderModel.prototype, {
  ...modulesPrototype
});

export default renderModel;
