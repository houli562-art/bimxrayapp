/**
 * 3D 查看器:自制教学样板(小房间 + 水/风/电三类管线)
 *
 * - 场景是程序生成的,不依赖任何模型文件,方便手机加载
 * - 单指拖动旋转,双指缩放;不开放平移,避免误操作
 * - 颜色从 CSS 变量读,换主题时跟着变
 * - 像素比不超过 2,页面隐藏时暂停渲染
 *
 * 教学样板,不是真实项目数据。
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const ROOM = { width: 3, depth: 2.4, height: 2.5 };

// 剖切滑杆的范围(米),和房间尺寸对应
export const SECTION_LIMITS = {
  y: { min: 0.2, max: 2.45, step: 0.05, initial: 2.45, label: '高度' },
  x: { min: -1.45, max: 1.45, step: 0.05, initial: 0.6, label: '位置' },
  z: { min: -1.15, max: 1.15, step: 0.05, initial: 0.6, label: '位置' },
};

function cssColor(name, fallback) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  if (!value) return new THREE.Color(fallback);
  try {
    return new THREE.Color(value);
  } catch (error) {
    return new THREE.Color(fallback);
  }
}

function addEdges(mesh, material) {
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), material);
  mesh.add(edges);
  return edges;
}

export function initViewer(container) {
  if (!container) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'low-power',
    });
  } catch (error) {
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);
  renderer.domElement.addEventListener('contextmenu', (event) => event.preventDefault());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 80);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.085;
  controls.enablePan = false;
  controls.rotateSpeed = 0.82;
  controls.zoomSpeed = 0.75;
  controls.minDistance = 4.5;
  controls.maxDistance = 15;
  controls.minPolarAngle = 0.55;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  controls.minAzimuthAngle = -Math.PI * 0.42;
  controls.maxAzimuthAngle = Math.PI * 0.42;
  controls.target.set(0, 1.22, 0);

  /* ---------- 材质 ---------- */

  const wallMaterial = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  const floorMaterial = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0 });
  const edgeMaterial = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.26 });
  const waterMaterial = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.12 });
  const hvacMaterial = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.05 });
  const electricalMaterial = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.2 });

  /* ---------- X 光模式:外壳半透明,管线保持清楚 ---------- */

  const XRAY_WALL_OPACITY = 0.22;
  const XRAY_FLOOR_OPACITY = 0.15;
  const EDGE_OPACITY = 0.26;
  const XRAY_EDGE_OPACITY = 0.52;

  let xrayTarget = 0;
  let xrayMix = 0;
  let xrayApplied = -1;
  let shellTransparent = false;

  function setShellTransparent(next) {
    if (next === shellTransparent) return;
    shellTransparent = next;
    // 外壳透明时关掉深度写入,否则透明墙还是会挡住后面的管线
    for (const material of [wallMaterial, floorMaterial]) {
      material.transparent = next;
      material.depthWrite = !next;
      material.needsUpdate = true;
    }
  }

  function applyXray(mix) {
    wallMaterial.opacity = 1 + (XRAY_WALL_OPACITY - 1) * mix;
    floorMaterial.opacity = 1 + (XRAY_FLOOR_OPACITY - 1) * mix;
    edgeMaterial.opacity = EDGE_OPACITY + (XRAY_EDGE_OPACITY - EDGE_OPACITY) * mix;
    setShellTransparent(mix > 0.001);
  }

  function setXray(on) {
    xrayTarget = on ? 1 : 0;
    if (xrayTarget) setShellTransparent(true);
  }

  /* ---------- 剖切:一个世界坐标裁切面,作用于全部相关材质 ---------- */

  const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1000);
  const SECTION_OFF = 1000;
  const SECTION_NORMALS = {
    y: new THREE.Vector3(0, -1, 0), // 保留高度以下,切掉上方
    x: new THREE.Vector3(-1, 0, 0), // 保留左边,切掉靠镜头右侧
    z: new THREE.Vector3(0, 0, -1), // 保留里侧,切掉靠镜头前方
  };

  for (const material of [
    wallMaterial,
    floorMaterial,
    edgeMaterial,
    waterMaterial,
    hvacMaterial,
    electricalMaterial,
  ]) {
    material.clippingPlanes = [clipPlane];
  }

  function setSection(on, axis = 'y', position = 2.45) {
    if (on && SECTION_NORMALS[axis]) {
      clipPlane.normal.copy(SECTION_NORMALS[axis]);
      clipPlane.constant = position;
    } else {
      clipPlane.normal.set(0, -1, 0);
      clipPlane.constant = SECTION_OFF;
    }
    // 渲染循环一直在跑,这里不额外调用 render,省一次绘制
  }

  /* ---------- 漫游:手机摇杆走动,拖动画面转头 ---------- */

  const ROAM = {
    eyeHeight: 1.58,
    speed: 1.15, // 米/秒,比正常走路略慢,方便看管线
    accel: 8, // 速度趋近摇杆输入的快慢
    lookDamping: 16, // 转头跟随的阻尼
    yawSpeed: 0.0032, // 每拖动 1 像素转多少弧度
    pitchSpeed: 0.0026,
    pitchLimit: 1.02,
    // 房间内可走范围,留出撞墙余量
    bounds: { minX: -1.27, maxX: 1.25, minZ: -1.0, maxZ: 1.0 },
    start: { x: 0.5, z: 0.9, yaw: -0.3, pitch: 0.14 },
  };

  let roamOn = false;
  let roamYaw = ROAM.start.yaw;
  let roamPitch = ROAM.start.pitch;
  let roamTargetYaw = ROAM.start.yaw;
  let roamTargetPitch = ROAM.start.pitch;
  let roamInputForward = 0;
  let roamInputStrafe = 0;
  let roamDragPointer = null;
  let roamDragX = 0;
  let roamDragY = 0;
  let roamOrbitSaved = false;

  const roamPosition = new THREE.Vector3(ROAM.start.x, ROAM.eyeHeight, ROAM.start.z);
  const roamVelocity = new THREE.Vector3();
  const roamDesired = new THREE.Vector3();
  const roamForward = new THREE.Vector3();
  const roamRight = new THREE.Vector3();

  function updateRoam(dt) {
    roamForward.set(-Math.sin(roamYaw), 0, -Math.cos(roamYaw));
    roamRight.set(Math.cos(roamYaw), 0, -Math.sin(roamYaw));

    roamDesired
      .set(0, 0, 0)
      .addScaledVector(roamForward, roamInputForward * ROAM.speed)
      .addScaledVector(roamRight, roamInputStrafe * ROAM.speed);

    // 速度平滑:起步和松手都缓一下,不会一顿一顿
    roamVelocity.lerp(roamDesired, 1 - Math.exp(-ROAM.accel * dt));
    roamPosition.addScaledVector(roamVelocity, dt);

    const { minX, maxX, minZ, maxZ } = ROAM.bounds;
    roamPosition.x = THREE.MathUtils.clamp(roamPosition.x, minX, maxX);
    roamPosition.z = THREE.MathUtils.clamp(roamPosition.z, minZ, maxZ);
    roamPosition.y = ROAM.eyeHeight;

    // 转头也带阻尼,手指停下来视线慢慢稳住
    const turn = 1 - Math.exp(-ROAM.lookDamping * dt);
    roamYaw += (roamTargetYaw - roamYaw) * turn;
    roamPitch += (roamTargetPitch - roamPitch) * turn;

    camera.position.copy(roamPosition);
    camera.rotation.set(roamPitch, roamYaw, 0, 'YXZ');
  }

  function setRoamInput(forward, strafe) {
    roamInputForward = THREE.MathUtils.clamp(Number(forward) || 0, -1, 1);
    roamInputStrafe = THREE.MathUtils.clamp(Number(strafe) || 0, -1, 1);
  }

  function setRoam(on) {
    if (on === roamOn) return;
    roamOn = on;
    roamDragPointer = null;
    roamInputForward = 0;
    roamInputStrafe = 0;
    roamVelocity.set(0, 0, 0);

    if (on) {
      // 记住进来前的环绕视角,退出时原样回去
      controls.saveState();
      roamOrbitSaved = true;
      controls.enabled = false;
      roamPosition.set(ROAM.start.x, ROAM.eyeHeight, ROAM.start.z);
      roamYaw = roamTargetYaw = ROAM.start.yaw;
      roamPitch = roamTargetPitch = ROAM.start.pitch;
      camera.position.copy(roamPosition);
      camera.rotation.set(roamPitch, roamYaw, 0, 'YXZ');
    } else {
      controls.enabled = true;
      if (roamOrbitSaved) controls.reset();
      controls.update();
    }

    renderer.render(scene, camera);
  }

  // 漫游时拖动画面转头;摇杆在画布外面,不会触发这里
  renderer.domElement.addEventListener('pointerdown', (event) => {
    if (!roamOn || roamDragPointer !== null) return;
    roamDragPointer = event.pointerId;
    roamDragX = event.clientX;
    roamDragY = event.clientY;
    renderer.domElement.setPointerCapture?.(event.pointerId);
  });

  renderer.domElement.addEventListener('pointermove', (event) => {
    if (!roamOn || event.pointerId !== roamDragPointer) return;
    const dx = event.clientX - roamDragX;
    const dy = event.clientY - roamDragY;
    roamDragX = event.clientX;
    roamDragY = event.clientY;

    roamTargetYaw -= dx * ROAM.yawSpeed;
    roamTargetPitch = THREE.MathUtils.clamp(
      roamTargetPitch - dy * ROAM.pitchSpeed,
      -ROAM.pitchLimit,
      ROAM.pitchLimit,
    );
  });

  function endRoamDrag(event) {
    if (event.pointerId === roamDragPointer) roamDragPointer = null;
  }

  renderer.domElement.addEventListener('pointerup', endRoamDrag);
  renderer.domElement.addEventListener('pointercancel', endRoamDrag);

  /* ---------- 教学样板:房间 ---------- */

  const model = new THREE.Group();
  const { width: W, depth: D, height: H } = ROOM;

  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, D), floorMaterial);
  floor.position.set(0, -0.06, 0);
  model.add(floor);
  addEdges(floor, edgeMaterial);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.1), wallMaterial);
  backWall.position.set(0, H / 2, -D / 2);
  model.add(backWall);
  addEdges(backWall, edgeMaterial);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.1, H, D), wallMaterial);
  leftWall.position.set(-W / 2, H / 2, 0);
  model.add(leftWall);
  addEdges(leftWall, edgeMaterial);

  /* ---------- 教学样板:管线 ---------- */

  // 给水:沿房间往回方向的一根主管,末端向下拐
  const waterMain = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.5, 20), waterMaterial);
  waterMain.rotation.z = Math.PI / 2;
  waterMain.position.set(0, 2.22, -0.78);
  model.add(waterMain);

  const waterElbow = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), waterMaterial);
  waterElbow.position.set(1.15, 2.22, -0.78);
  model.add(waterElbow);

  const waterDrop = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.92, 20), waterMaterial);
  waterDrop.position.set(1.15, 1.76, -0.78);
  model.add(waterDrop);

  const waterStub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 20), waterMaterial);
  waterStub.rotation.x = Math.PI / 2;
  waterStub.position.set(1.15, 1.3, -0.59);
  model.add(waterStub);

  // 风管:矩形风管,标出横截面
  const duct = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 0.36), hvacMaterial);
  duct.position.set(-0.25, 2.26, 0.22);
  model.add(duct);
  addEdges(duct, edgeMaterial);

  // 电气:一根细线管 + 一个接线盒
  const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.2, 12), electricalMaterial);
  conduit.rotation.x = Math.PI / 2;
  conduit.position.set(1.18, 2.38, 0);
  model.add(conduit);

  const junctionBox = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.12), electricalMaterial);
  junctionBox.position.set(1.18, 2.38, 0.98);
  model.add(junctionBox);
  addEdges(junctionBox, edgeMaterial);

  scene.add(model);

  /* ---------- 灯光 ---------- */

  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x8a949b, 1.4);
  scene.add(hemisphere);

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
  keyLight.position.set(4, 7, 5);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xffffff, 0.65);
  fillLight.position.set(-5, 4, -2);
  scene.add(fillLight);

  /* ---------- 相机 ---------- */

  const initialDirection = new THREE.Vector3(0.52, 0.4, 0.76).normalize();
  let framed = false;

  function frameCamera(aspect) {
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    // 竖屏手机按“房间投影宽度”定距离,留一点余量
    const fitWidth = 3.95;
    const distance = (fitWidth / 2) / (Math.tan(verticalFov / 2) * Math.max(aspect, 0.2));
    const clamped = THREE.MathUtils.clamp(distance, 6.6, 13);
    camera.position.copy(controls.target).addScaledVector(initialDirection, clamped);
    controls.update();
    framed = true;
  }

  function resize() {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (!framed) frameCamera(camera.aspect);
    else renderer.render(scene, camera);
  }

  /* ---------- 主题 ---------- */

  function refreshTheme() {
    wallMaterial.color.copy(cssColor('--bg-stage-top', '#eef1f3'));
    floorMaterial.color.copy(cssColor('--bg-stage-bottom', '#dce2e7'));
    waterMaterial.color.copy(cssColor('--pipe-water', '#94a3ab'));
    hvacMaterial.color.copy(cssColor('--pipe-hvac', '#849790'));
    electricalMaterial.color.copy(cssColor('--pipe-electrical', '#a39b8f'));

    const wall = wallMaterial.color;
    const luminance = 0.2126 * wall.r + 0.7152 * wall.g + 0.0722 * wall.b;
    if (luminance > 0.5) {
      edgeMaterial.color.copy(wall).multiplyScalar(0.82);
    } else {
      edgeMaterial.color.copy(wall).lerp(new THREE.Color(0xffffff), 0.32);
    }

    renderer.render(scene, camera);
  }

  /* ---------- 渲染循环 ---------- */

  let running = false;
  let rafId = 0;
  const clock = new THREE.Clock();

  function tick() {
    rafId = requestAnimationFrame(tick);

    // 切后台再回来时 delta 会很大,截断一下防止人物瞬移
    const dt = Math.min(clock.getDelta(), 0.05);

    if (xrayMix !== xrayTarget) {
      xrayMix += (xrayTarget - xrayMix) * 0.18;
      if (Math.abs(xrayTarget - xrayMix) < 0.002) xrayMix = xrayTarget;
      if (xrayMix !== xrayApplied) {
        xrayApplied = xrayMix;
        applyXray(xrayMix);
      }
    }

    if (roamOn) updateRoam(dt);
    else controls.update();

    renderer.render(scene, camera);
  }

  function start() {
    if (running) return;
    running = true;
    tick();
  }

  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else start();
  });

  const resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(container);

  refreshTheme();
  resize();
  start();

  return { refreshTheme, setXray, setSection, setRoam, setRoamInput };
}
