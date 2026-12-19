/**
 * 3D 查看器:自制教学样板(房间 + 水/风/电三类管线)
 *
 * - 场景是程序生成的,不依赖任何模型文件,方便手机加载
 * - 透视:单指拖动旋转,双指缩放;不开放平移,避免误操作
 * - 漫游:第一人称自由视角 + 第三人称环绕视角,摇杆走动
 * - 颜色从 CSS 变量读,换主题时跟着变
 * - 像素比不超过 2,页面隐藏时暂停渲染
 *
 * 教学样板,不是真实项目数据。
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DEFAULT_LOW_CLEARANCE } from './model-health.js';
import { localizeComponentName, localizeMaterialName } from './component-names.js';
import {
  deriveFloorLevels,
  importedElementType,
  pickFloorBelow,
} from './model-import.js';

// 教学样板尺寸(米)。做大一点,漫游才有地方走。
const ROOM = { width: 7, depth: 5.5, height: 3 };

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

const PIPE_COLOR_VARS = {
  water: ['--pipe-water', '#6f9ec4'],
  drain: ['--pipe-drain', '#b08a5f'],
  hvac: ['--pipe-hvac', '#6ea68e'],
  electrical: ['--pipe-electrical', '#9c8bc0'],
  fire: ['--pipe-fire', '#d08a45'],
  other: ['--pipe-other', '#8d93a6'],
};

function pipeCategoryForSystem(system) {
  const text = String(system || '').trim();
  if (!text) return '';
  if (text.includes('消防')) return 'fire';
  if (text.includes('给水') || text.includes('热水') || text.includes('中水')) return 'water';
  if (text.includes('排水') || text.includes('污水') || text.includes('废水') || text.includes('雨水')) return 'drain';
  if (text.includes('暖通') || text.includes('空调') || text.includes('通风') || text.includes('采暖') || text.includes('风')) return 'hvac';
  if (text.includes('电气') || text.includes('强电') || text.includes('弱电') || text.includes('电')) return 'electrical';
  return 'other';
}

/* ---------- 导入模型:示例分区和漫游范围(公开样板 Duplex 用) ---------- */

const ROAM_PLAYER_RADIUS = 0.2;
const FLOOR_LABELS = ['一层', '二层', '三层', '四层', '五层', '六层', '七层', '八层'];

function isDuplexModel(fileName, properties) {
  const hints = [
    fileName,
    properties?.model?.file,
    properties?.source?.name,
    properties?.source?.link,
    properties?.source?.attribution,
  ].filter((value) => typeof value === 'string').join(' ').toLowerCase();
  return hints.includes('duplex');
}

// 公开样板的示例分区:按构件中心离本层楼面的高度粗分,不是项目规范。
// 吊顶附近的归 A(吊顶区),其余管件、末端、设备归 B(一般区域)。
function importedZoneIdForHeight(centerY, floors) {
  if (!Number.isFinite(centerY) || !Array.isArray(floors) || !floors.length) return 'general';
  const floor = pickFloorBelow(floors, centerY);
  if (floor === null) return 'general';
  return centerY - floor >= 2.2 ? 'ceiling' : 'general';
}

function rectOverlapsBox(rect, box) {
  return rect.maxX >= box.min.x && rect.minX <= box.max.x
    && rect.maxZ >= box.min.z && rect.minZ <= box.max.z;
}

// 门洞在墙上:按墙的走向把门洞那段从碰撞矩形里切开,人能走过去
function carveDoorFromRects(rects, doorBox) {
  const result = [];
  for (const rect of rects) {
    if (!rectOverlapsBox(rect, doorBox)) {
      result.push(rect);
      continue;
    }
    const spanX = rect.maxX - rect.minX;
    const spanZ = rect.maxZ - rect.minZ;
    if (spanX <= spanZ) {
      const cutMin = Math.max(rect.minZ, doorBox.min.z);
      const cutMax = Math.min(rect.maxZ, doorBox.max.z);
      if (cutMax > cutMin) {
        if (cutMin > rect.minZ) result.push({ ...rect, maxZ: cutMin });
        if (cutMax < rect.maxZ) result.push({ ...rect, minZ: cutMax });
      } else {
        result.push(rect);
      }
    } else {
      const cutMin = Math.max(rect.minX, doorBox.min.x);
      const cutMax = Math.min(rect.maxX, doorBox.max.x);
      if (cutMax > cutMin) {
        if (cutMin > rect.minX) result.push({ ...rect, maxX: cutMin });
        if (cutMax < rect.maxX) result.push({ ...rect, minX: cutMax });
      } else {
        result.push(rect);
      }
    }
  }
  return result;
}

function findImportedRoamStart(bounds, obstacles, sideX = 0) {
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cz = (bounds.minZ + bounds.maxZ) / 2;
  const pad = ROAM_PLAYER_RADIUS + 0.04;
  const stepX = Math.max(0.25, (bounds.maxX - bounds.minX) / 40);
  const stepZ = Math.max(0.25, (bounds.maxZ - bounds.minZ) / 40);
  let best = null;
  let bestScore = -Infinity;

  for (let x = bounds.minX + pad; x <= bounds.maxX - pad; x += stepX) {
    if (sideX && (x < cx ? -1 : 1) !== sideX) continue;
    for (let z = bounds.minZ + pad; z <= bounds.maxZ - pad; z += stepZ) {
      let clearance = Infinity;
      for (const rect of obstacles) {
        const dx = Math.max(rect.minX - x, 0, x - rect.maxX);
        const dz = Math.max(rect.minZ - z, 0, z - rect.maxZ);
        const distance = Math.hypot(dx, dz);
        if (distance < clearance) clearance = distance;
        if (clearance < pad) break;
      }
      if (clearance < pad) continue;
      // 尽量站在开阔的房间中间,不要贴着墙或缩在过道角上
      const score = Math.min(clearance, 2.5) - 0.04 * Math.hypot(x - cx, z - cz);
      if (score > bestScore) {
        bestScore = score;
        best = { x, z };
      }
    }
  }
  if (!best) return null;
  const dx = cx - best.x;
  const dz = cz - best.z;
  const yaw = Math.hypot(dx, dz) > 0.2 ? Math.atan2(-dx, -dz) : 0;
  return { x: best.x, z: best.z, yaw };
}

// 从属性表和已有外壳构件推每一层能走的范围:楼板决定边界,墙体当障碍,门洞切开放行。
function buildImportedRoamLayout(shellEntries, floors) {
  if (!Array.isArray(shellEntries) || !Array.isArray(floors) || !floors.length) return null;
  const walls = shellEntries.filter((entry) => /WALL/i.test(entry.ifcType));
  const slabs = shellEntries.filter((entry) => (
    /SLAB/i.test(entry.ifcType) && !/ROOF/i.test(`${entry.ifcType} ${entry.name || ''}`)
  ));
  const doors = shellEntries.filter((entry) => /DOOR/i.test(entry.ifcType));
  const stairs = shellEntries.filter((entry) => /STAIR/i.test(entry.ifcType));
  if (!walls.length || !slabs.length) return null;

  const result = [];
  let sideX = 0;
  for (const y of floors) {
    const slabsAt = slabs.filter((slab) => (
      Math.abs(slab.box.max.y - y) <= 0.2 && slab.box.max.y - slab.box.min.y <= 0.5
    ));
    if (!slabsAt.length) continue;
    const wallsAt = walls.filter((wall) => (
      wall.box.min.y <= y + 0.35 && wall.box.max.y >= y + 1.0
    ));
    if (!wallsAt.length) continue;

    const union = new THREE.Box3();
    for (const slab of slabsAt) union.union(slab.box);
    const bounds = {
      minX: union.min.x + 0.12,
      maxX: union.max.x - 0.12,
      minZ: union.min.z + 0.12,
      maxZ: union.max.z - 0.12,
    };
    if (bounds.maxX - bounds.minX < 1 || bounds.maxZ - bounds.minZ < 1) continue;

    const doorsAt = doors.filter((door) => Math.abs(door.box.min.y - y) <= 0.35);
    const obstacles = [];
    for (const wall of wallsAt) {
      let rects = [{ minX: wall.box.min.x, maxX: wall.box.max.x, minZ: wall.box.min.z, maxZ: wall.box.max.z }];
      for (const door of doorsAt) rects = carveDoorFromRects(rects, door.box);
      obstacles.push(...rects);
    }
    for (const stair of stairs) {
      const touches = (stair.box.min.y <= y + 0.3 && stair.box.max.y >= y + 0.8)
        || Math.abs(stair.box.max.y - y) <= 0.25
        || Math.abs(stair.box.min.y - y) <= 0.25;
      if (touches) {
        obstacles.push({
          minX: stair.box.min.x,
          maxX: stair.box.max.x,
          minZ: stair.box.min.z,
          maxZ: stair.box.max.z,
        });
      }
    }

    // 联排/双拼样板有两户,换层时尽量留在同一户里,不要一下跳到隔壁
    let start = findImportedRoamStart(bounds, obstacles, sideX);
    if (!start && sideX) start = findImportedRoamStart(bounds, obstacles, 0);
    if (!start) continue;
    if (!sideX) {
      const centerX = (bounds.minX + bounds.maxX) / 2;
      sideX = start.x < centerX ? -1 : 1;
    }
    const nextFloor = floors.find((value) => value > y + 0.5);
    const height = nextFloor ? Math.min(3.2, Math.max(2.4, nextFloor - y - 0.25)) : 2.8;
    const label = FLOOR_LABELS[result.length] || `第 ${result.length + 1} 层`;
    result.push({ y, label, bounds, obstacles, start, height });
  }
  if (!result.length) return null;
  return { floors: result, floorIndex: 0 };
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
  // 电脑上按住 Ctrl(或 Mac 的 ⌘、触控板捏合)滚轮时交给浏览器放大/缩小页面,
  // 不拦成模型缩放;普通滚轮仍然缩放模型
  container.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || event.metaKey) event.stopPropagation();
    },
    { capture: true, passive: true },
  );

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 90);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.085;
  controls.enablePan = false;
  controls.rotateSpeed = 0.82;
  controls.zoomSpeed = 0.75;
  controls.minDistance = 4.5;
  controls.maxDistance = 34;
  controls.minPolarAngle = 0.5;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.minAzimuthAngle = -Math.PI * 0.44;
  controls.maxAzimuthAngle = Math.PI * 0.44;
  controls.target.set(0, ROOM.height * 0.42, 0);

  /* ---------- 材质 ---------- */

  const wallMaterial = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  const floorMaterial = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0 });
  const edgeMaterial = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.26 });
  const waterMaterial = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.12 });
  const drainMaterial = new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0.08 });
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
  const sampleShellMaterials = [wallMaterial, floorMaterial];
  let importedShellMaterials = [];
  let importedPipeMaterials = [];

  function setShellTransparent(next) {
    if (next === shellTransparent) return;
    shellTransparent = next;
    // 外壳透明时关掉深度写入,否则透明墙还是会挡住后面的管线
    for (const material of sampleShellMaterials) {
      material.transparent = next;
      material.depthWrite = !next;
      material.needsUpdate = true;
    }
    for (const material of importedShellMaterials) {
      material.transparent = next ? true : material.userData.baseTransparent;
      material.depthWrite = next ? false : material.userData.baseDepthWrite;
      material.needsUpdate = true;
    }
  }

  function applyXray(mix) {
    wallMaterial.opacity = 1 + (XRAY_WALL_OPACITY - 1) * mix;
    floorMaterial.opacity = 1 + (XRAY_FLOOR_OPACITY - 1) * mix;
    edgeMaterial.opacity = EDGE_OPACITY + (XRAY_EDGE_OPACITY - EDGE_OPACITY) * mix;
    for (const material of importedShellMaterials) {
      material.opacity = material.userData.baseOpacity * (1 - mix * 0.84);
    }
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
    drainMaterial,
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

  /* ---------- 漫游:第一人称自由视角 / 第三人称环绕视角 ---------- */

  const ROAM = {
    eyeHeight: 1.62,
    speed: 1.05, // 米/秒,比正常走路略慢,方便看管线
    accel: 7, // 速度趋近摇杆输入的快慢
    inputDamping: 16, // 摇杆输入的低通,手指轻抖不会被放大
    lookDamping: 13, // 转头跟随的阻尼
    yawSpeed: 0.0026, // 每拖动 1 像素转多少弧度
    pitchSpeed: 0.0022,
    pitchLimit: 0.95,
    thirdDistance: 3,
    thirdLookHeight: 1.32,
    thirdPitch: 0.32,
    thirdMinPitch: 0.03,
    thirdMaxPitch: 1.12,
    // 房间内可走范围,留出撞墙余量
    bounds: { minX: -ROOM.width / 2 + 0.3, maxX: ROOM.width / 2 - 0.3, minZ: -ROOM.depth / 2 + 0.3, maxZ: ROOM.depth / 2 - 0.3 },
    start: { x: 1, z: 0.9, yaw: 0.7, pitch: 0.06 },
  };

  function activeRoamFloor() {
    if (!imported || !importedRoam || !importedRoam.floors.length) return null;
    return importedRoam.floors[importedRoam.floorIndex] || importedRoam.floors[0];
  }

  function roamBaseY() {
    return activeRoamFloor()?.y || 0;
  }

  function roamEyeY() {
    return roamBaseY() + ROAM.eyeHeight;
  }

  function roamCeilingHeight() {
    return activeRoamFloor()?.height || ROOM.height;
  }

  function importedBlockedAt(x, z) {
    const floor = activeRoamFloor();
    if (!floor) return false;
    const radius = ROAM_PLAYER_RADIUS;
    for (const rect of floor.obstacles) {
      if (
        x >= rect.minX - radius
        && x <= rect.maxX + radius
        && z >= rect.minZ - radius
        && z <= rect.maxZ + radius
      ) {
        return true;
      }
    }
    return false;
  }

  function resetRoamToFloorStart() {
    const floor = activeRoamFloor();
    if (floor) {
      roamPosition.set(floor.start.x, 0, floor.start.z);
      roamYaw = roamTargetYaw = floor.start.yaw;
      roamPitch = roamTargetPitch = ROAM.start.pitch;
      roamThirdYaw = roamThirdTargetYaw = floor.start.yaw;
      roamThirdPitch = roamThirdTargetPitch = ROAM.thirdPitch;
      playerYaw = floor.start.yaw;
    } else {
      roamPosition.set(ROAM.start.x, 0, ROAM.start.z);
      roamYaw = roamTargetYaw = ROAM.start.yaw;
      roamPitch = roamTargetPitch = ROAM.start.pitch;
      roamThirdYaw = roamThirdTargetYaw = ROAM.start.yaw;
      roamThirdPitch = roamThirdTargetPitch = ROAM.thirdPitch;
      playerYaw = ROAM.start.yaw;
    }
  }

  let roamOn = false;
  let cameraOverlayOn = false;
  let roamView = 'first';
  let roamYaw = ROAM.start.yaw;
  let roamPitch = ROAM.start.pitch;
  let roamTargetYaw = ROAM.start.yaw;
  let roamTargetPitch = ROAM.start.pitch;
  let roamInputForward = 0;
  let roamInputStrafe = 0;
  let roamInputForwardSmooth = 0;
  let roamInputStrafeSmooth = 0;
  let roamThirdYaw = ROAM.start.yaw;
  let roamThirdPitch = ROAM.thirdPitch;
  let roamThirdTargetYaw = ROAM.start.yaw;
  let roamThirdTargetPitch = ROAM.thirdPitch;
  let playerYaw = ROAM.start.yaw;
  let roamDragPointer = null;
  let roamDragX = 0;
  let roamDragY = 0;

  const roamPosition = new THREE.Vector3(ROAM.start.x, 0, ROAM.start.z);
  const roamVelocity = new THREE.Vector3();
  const roamDesired = new THREE.Vector3();
  const roamForward = new THREE.Vector3();
  const roamRight = new THREE.Vector3();
  const thirdTarget = new THREE.Vector3();
  const thirdRay = new THREE.Vector3();
  let roamThirdDistance = ROAM.thirdDistance;

  function setRoamInput(forward, strafe) {
    roamInputForward = THREE.MathUtils.clamp(Number(forward) || 0, -1, 1);
    roamInputStrafe = THREE.MathUtils.clamp(Number(strafe) || 0, -1, 1);
  }

  function clampPlayerToRoom() {
    const { minX, maxX, minZ, maxZ } = activeRoamFloor()?.bounds || ROAM.bounds;
    const nextX = THREE.MathUtils.clamp(roamPosition.x, minX, maxX);
    const nextZ = THREE.MathUtils.clamp(roamPosition.z, minZ, maxZ);
    // 顶到边界就把撞墙方向的速度清掉,松手后不会还“粘”在墙上
    if (nextX <= minX + 1e-6 && roamVelocity.x < 0) roamVelocity.x = 0;
    if (nextX >= maxX - 1e-6 && roamVelocity.x > 0) roamVelocity.x = 0;
    if (nextZ <= minZ + 1e-6 && roamVelocity.z < 0) roamVelocity.z = 0;
    if (nextZ >= maxZ - 1e-6 && roamVelocity.z > 0) roamVelocity.z = 0;
    roamPosition.x = nextX;
    roamPosition.z = nextZ;
  }

  // 第三人称:相机沿“目标 → 后退方向”这条线找房间边界,避免穿墙
  function computeThirdCamera() {
    const baseY = roamBaseY();
    thirdTarget.set(roamPosition.x, baseY + ROAM.thirdLookHeight, roamPosition.z);

    const cosPitch = Math.cos(roamThirdPitch);
    thirdRay.set(
      Math.sin(roamThirdYaw) * cosPitch,
      Math.sin(roamThirdPitch),
      Math.cos(roamThirdYaw) * cosPitch,
    );

    let t = ROAM.thirdDistance;
    const floorBounds = activeRoamFloor()?.bounds;
    const minX = floorBounds ? floorBounds.minX + 0.08 : -ROOM.width / 2 + 0.2;
    const maxX = floorBounds ? floorBounds.maxX - 0.08 : ROOM.width / 2 - 0.2;
    const minZ = floorBounds ? floorBounds.minZ + 0.08 : -ROOM.depth / 2 + 0.2;
    const maxZ = floorBounds ? floorBounds.maxZ - 0.08 : ROOM.depth / 2 - 0.2;
    const minY = baseY + 0.35;
    const maxY = baseY + roamCeilingHeight() - 0.15;

    if (thirdRay.x > 1e-4) t = Math.min(t, (maxX - thirdTarget.x) / thirdRay.x);
    if (thirdRay.x < -1e-4) t = Math.min(t, (minX - thirdTarget.x) / thirdRay.x);
    if (thirdRay.y > 1e-4) t = Math.min(t, (maxY - thirdTarget.y) / thirdRay.y);
    if (thirdRay.y < -1e-4) t = Math.min(t, (minY - thirdTarget.y) / thirdRay.y);
    if (thirdRay.z > 1e-4) t = Math.min(t, (maxZ - thirdTarget.z) / thirdRay.z);
    if (thirdRay.z < -1e-4) t = Math.min(t, (minZ - thirdTarget.z) / thirdRay.z);

    // 贴墙时相机可以很近,但别退到墙外面
    return Math.max(t, 0.02);
  }

  function applyThirdCamera(dt = 0) {
    const limit = computeThirdCamera();
    // 快贴墙时立刻拉近,避免穿墙;离开墙时慢慢退回原距离
    if (!dt || limit <= roamThirdDistance) {
      roamThirdDistance = limit;
    } else {
      roamThirdDistance += (limit - roamThirdDistance) * (1 - Math.exp(-8 * dt));
    }

    camera.position.copy(thirdTarget).addScaledVector(thirdRay, roamThirdDistance);
    camera.lookAt(thirdTarget);
    player.position.set(roamPosition.x, roamBaseY(), roamPosition.z);
    player.rotation.y = playerYaw;
    // 相机贴太近时把小人藏起来,免得看见模型内部
    player.visible = roamOn && roamView === 'third' && roamThirdDistance > 1.15;
  }

  function updateRoam(dt) {
    const viewYaw = roamView === 'third' ? roamThirdYaw : roamYaw;
    roamForward.set(-Math.sin(viewYaw), 0, -Math.cos(viewYaw));
    roamRight.set(Math.cos(viewYaw), 0, -Math.sin(viewYaw));

    // 摇杆输入先低通一遍,再把速度缓动过去,松手不会急停
    const inputBlend = 1 - Math.exp(-ROAM.inputDamping * dt);
    roamInputForwardSmooth += (roamInputForward - roamInputForwardSmooth) * inputBlend;
    roamInputStrafeSmooth += (roamInputStrafe - roamInputStrafeSmooth) * inputBlend;

    roamDesired
      .set(0, 0, 0)
      .addScaledVector(roamForward, roamInputForwardSmooth * ROAM.speed)
      .addScaledVector(roamRight, roamInputStrafeSmooth * ROAM.speed);

    roamVelocity.lerp(roamDesired, 1 - Math.exp(-ROAM.accel * dt));
    const prevX = roamPosition.x;
    const prevZ = roamPosition.z;
    roamPosition.addScaledVector(roamVelocity, dt);
    if (activeRoamFloor()) {
      // 导入模型按墙、楼梯的矩形碰撞走,分轴判断,贴着墙也能滑动
      if (importedBlockedAt(roamPosition.x, prevZ)) {
        roamPosition.x = prevX;
        roamVelocity.x = 0;
      }
      if (importedBlockedAt(roamPosition.x, roamPosition.z)) {
        roamPosition.z = prevZ;
        roamVelocity.z = 0;
      }
    }
    clampPlayerToRoom();

    if (roamView === 'third') {
      const turn = 1 - Math.exp(-ROAM.lookDamping * dt);
      roamThirdYaw += (roamThirdTargetYaw - roamThirdYaw) * turn;
      roamThirdPitch += (roamThirdTargetPitch - roamThirdPitch) * turn;

      // 走动时小人朝向脚步方向,停下时慢慢转回镜头方向
      const moveSpeed = Math.hypot(roamVelocity.x, roamVelocity.z);
      const faceTarget =
        moveSpeed > 0.18
          ? Math.atan2(-roamVelocity.x, -roamVelocity.z)
          : roamThirdYaw;
      const turnToFace = Math.atan2(
        Math.sin(faceTarget - playerYaw),
        Math.cos(faceTarget - playerYaw),
      );
      playerYaw += turnToFace * (1 - Math.exp(-10 * dt));

      applyThirdCamera(dt);
    } else {
      const turn = 1 - Math.exp(-ROAM.lookDamping * dt);
      roamYaw += (roamTargetYaw - roamYaw) * turn;
      roamPitch += (roamTargetPitch - roamPitch) * turn;

      camera.position.set(roamPosition.x, roamEyeY(), roamPosition.z);
      camera.rotation.set(roamPitch, roamYaw, 0, 'YXZ');
      player.visible = false;
    }
  }

  function setRoamView(view) {
    const next = view === 'third' ? 'third' : 'first';
    if (next === roamView) return;
    roamView = next;
    roamVelocity.set(0, 0, 0);
    roamInputForwardSmooth = 0;
    roamInputStrafeSmooth = 0;

    if (next === 'third') {
      roamThirdYaw = roamThirdTargetYaw = roamYaw;
      roamThirdPitch = roamThirdTargetPitch = ROAM.thirdPitch;
      playerYaw = roamYaw;
      if (roamOn) applyThirdCamera();
    } else {
      roamYaw = roamTargetYaw = roamThirdYaw;
      roamPitch = roamTargetPitch = ROAM.start.pitch;
      player.visible = false;
      if (roamOn) {
        camera.position.set(roamPosition.x, roamEyeY(), roamPosition.z);
        camera.rotation.set(roamPitch, roamYaw, 0, 'YXZ');
      }
    }

    renderer.render(scene, camera);
  }

  // 导入模型能漫游时切换楼层;回到那层的安全起点
  function setRoamFloor(index) {
    if (!importedRoam || !importedRoam.floors.length) return false;
    const next = Math.max(0, Math.min(importedRoam.floors.length - 1, Number(index) || 0));
    if (next === importedRoam.floorIndex) return true;
    importedRoam.floorIndex = next;
    if (roamOn) {
      roamInputForward = 0;
      roamInputStrafe = 0;
      roamInputForwardSmooth = 0;
      roamInputStrafeSmooth = 0;
      roamVelocity.set(0, 0, 0);
      resetRoamToFloorStart();
      if (roamView === 'third') {
        applyThirdCamera();
      } else {
        camera.position.set(roamPosition.x, roamEyeY(), roamPosition.z);
        camera.rotation.set(roamPitch, roamYaw, 0, 'YXZ');
        player.visible = false;
      }
      renderer.render(scene, camera);
    }
    return true;
  }

  function setRoam(on) {
    // 导入模型要能从属性表推出楼板和墙,才允许漫游,免得走到墙里
    if (on && imported && !importedRoam) return;
    if (on === roamOn) return;
    roamOn = on;
    roamDragPointer = null;
    roamInputForward = 0;
    roamInputStrafe = 0;
    roamInputForwardSmooth = 0;
    roamInputStrafeSmooth = 0;
    roamVelocity.set(0, 0, 0);

    if (on) {
      controls.enabled = false;
      resetRoamToFloorStart();

      if (roamView === 'third') {
        applyThirdCamera();
      } else {
        camera.position.set(roamPosition.x, roamEyeY(), roamPosition.z);
        camera.rotation.set(roamPitch, roamYaw, 0, 'YXZ');
        player.visible = false;
      }
    } else {
      controls.enabled = true;
      player.visible = false;
      // 退出漫游后按当前屏幕比例重新取景,横竖屏切换也不会跑偏
      framed = false;
      frameCamera(camera.aspect);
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

    if (roamView === 'third') {
      roamThirdTargetYaw -= dx * ROAM.yawSpeed;
      // 第三人称抬高相机才是“往下看”,所以往下滑要让 pitch 变大
      roamThirdTargetPitch = THREE.MathUtils.clamp(
        roamThirdTargetPitch + dy * ROAM.pitchSpeed,
        ROAM.thirdMinPitch,
        ROAM.thirdMaxPitch,
      );
    } else {
      roamTargetYaw -= dx * ROAM.yawSpeed;
      roamTargetPitch = THREE.MathUtils.clamp(
        roamTargetPitch - dy * ROAM.pitchSpeed,
        -ROAM.pitchLimit,
        ROAM.pitchLimit,
      );
    }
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

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.12), wallMaterial);
  backWall.position.set(0, H / 2, -D / 2);
  model.add(backWall);
  addEdges(backWall, edgeMaterial);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, H, D), wallMaterial);
  leftWall.position.set(-W / 2, H / 2, 0);
  model.add(leftWall);
  addEdges(leftWall, edgeMaterial);

  // 右侧和前方做半高矮墙:漫游时走到边上有个边界,又不挡住看模型
  const rightCurb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, D), wallMaterial);
  rightCurb.position.set(W / 2, 0.45, 0);
  model.add(rightCurb);
  addEdges(rightCurb, edgeMaterial);

  const frontCurb = new THREE.Mesh(new THREE.BoxGeometry(W, 0.9, 0.1), wallMaterial);
  frontCurb.position.set(0, 0.45, D / 2);
  model.add(frontCurb);
  addEdges(frontCurb, edgeMaterial);

  /* ---------- 教学样板:管线 ---------- */

  // 可点选的管线/管件。名称和系统是教学样板的示例属性,不是真实项目数据。
  const pipePickables = [];
  let samplePipeSeq = 0;
  // zoneId 对应 public/data/zones.json 里的分区,教学样板示例,不是项目规范
  // 构件编号用来把交底记录对回同一根管线,不随刷新变化
  function tagPipe(mesh, name, system, zoneId) {
    samplePipeSeq += 1;
    mesh.userData.pipeInfo = { name, system };
    mesh.userData.zoneId = zoneId;
    mesh.userData.pipeCode = `JX-${String(samplePipeSeq).padStart(2, '0')}`;
    mesh.userData.pipeKey = `sample:${mesh.userData.pipeCode}`;
    pipePickables.push(mesh);
  }

  // 给水:沿后墙走的一根主管,两处向下拐,末端留水嘴
  const waterMain = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6.4, 20), waterMaterial);
  waterMain.rotation.z = Math.PI / 2;
  waterMain.position.set(-0.1, 2.62, -2.15);
  model.add(waterMain);
  tagPipe(waterMain, '给水主管', '给水', 'ceiling');

  const waterElbow = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), waterMaterial);
  waterElbow.position.set(3.1, 2.62, -2.15);
  model.add(waterElbow);
  tagPipe(waterElbow, '给水弯头', '给水', 'ceiling');

  const waterDrop = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 20), waterMaterial);
  waterDrop.position.set(3.1, 2.095, -2.15);
  model.add(waterDrop);
  tagPipe(waterDrop, '给水立管', '给水', 'general');

  const waterStub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 20), waterMaterial);
  waterStub.rotation.x = Math.PI / 2;
  waterStub.position.set(3.1, 1.57, -1.9);
  model.add(waterStub);
  tagPipe(waterStub, '给水支管', '给水', 'general');

  const waterElbow2 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), waterMaterial);
  waterElbow2.position.set(-2.4, 2.62, -2.15);
  model.add(waterElbow2);
  tagPipe(waterElbow2, '给水弯头', '给水', 'shaft');

  const waterDrop2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 20), waterMaterial);
  waterDrop2.position.set(-2.4, 2.02, -2.15);
  model.add(waterDrop2);
  tagPipe(waterDrop2, '给水立管', '给水', 'shaft');

  const waterValve = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), waterMaterial);
  waterValve.position.set(-2.4, 1.42, -2.15);
  model.add(waterValve);
  addEdges(waterValve, edgeMaterial);
  tagPipe(waterValve, '给水阀门', '给水', 'shaft');

  // 风管:矩形主管,带一个向下方的支管
  const duct = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.34, 0.6), hvacMaterial);
  duct.position.set(-0.1, 2.72, 0.6);
  model.add(duct);
  addEdges(duct, edgeMaterial);
  tagPipe(duct, '风管主管', '暖通', 'ceiling');

  const ductBranch = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 2.7), hvacMaterial);
  ductBranch.position.set(2.2, 2.78, -0.75);
  model.add(ductBranch);
  addEdges(ductBranch, edgeMaterial);
  tagPipe(ductBranch, '风管支管', '暖通', 'ceiling');

  // 电气:一根细线管 + 两个接线盒
  const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 4.5, 12), electricalMaterial);
  conduit.rotation.x = Math.PI / 2;
  conduit.position.set(3.15, 2.88, 0);
  model.add(conduit);
  tagPipe(conduit, '电气线管', '电气', 'ceiling');

  for (const z of [-1.5, 1.5]) {
    const junctionBox = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.14), electricalMaterial);
    junctionBox.position.set(3.15, 2.88, z);
    model.add(junctionBox);
    addEdges(junctionBox, edgeMaterial);
    tagPipe(junctionBox, '接线盒', '电气', 'ceiling');
  }

  // 排水:左侧一根粗一点的立管贴墙走
  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 4.6, 18), drainMaterial);
  drain.rotation.x = Math.PI / 2;
  drain.position.set(-3.15, 2.5, 0);
  model.add(drain);
  tagPipe(drain, '排水管', '排水', 'shaft');

  scene.add(model);

  // 导入的模型放在这里;为空时用上面的教学样板
  let imported = null;
  let importedRoam = null;

  function activeGroup() {
    return imported ? imported.group : model;
  }

  function activePickables() {
    return imported ? imported.pickables : pipePickables;
  }

  /* ---------- 精细等级筛选:按区域数据里的 A / B / C 控制管线显示 ---------- */

  // B 级只做示意:在 A+B 模式下用半透明材质,全部模式下恢复模型原样
  const ghostMaterialCache = new Map();
  const schematicMaterials = [];

  function ghostMaterialFor(base) {
    if (!base) return base;
    if (ghostMaterialCache.has(base)) return ghostMaterialCache.get(base);
    const ghost = base.clone();
    ghost.transparent = true;
    ghost.opacity = 0.38;
    ghost.depthWrite = false;
    ghost.clippingPlanes = [clipPlane];
    ghost.userData = { ...(ghost.userData || {}), base };
    ghostMaterialCache.set(base, ghost);
    schematicMaterials.push(ghost);
    return ghost;
  }

  // 记住原材质并做一份半透明示意材质;多材质数组逐个处理
  function ensureZoneMaterials(object) {
    const meshes = [];
    if (object.isMesh) meshes.push(object);
    else object.traverse((child) => { if (child.isMesh) meshes.push(child); });
    for (const mesh of meshes) {
      if (mesh.userData.zoneMaterialsReady) continue;
      const material = mesh.material;
      mesh.userData.zoneBaseMaterial = Array.isArray(material) ? material.slice() : material;
      mesh.userData.zoneGhostMaterial = Array.isArray(material)
        ? material.map((item) => ghostMaterialFor(item))
        : ghostMaterialFor(material);
      mesh.userData.zoneMaterialsReady = true;
    }
  }

  function applyZoneMaterial(object, ghost) {
    ensureZoneMaterials(object);
    const apply = (mesh) => {
      if (!mesh.userData.zoneMaterialsReady) return;
      const next = ghost ? mesh.userData.zoneGhostMaterial : mesh.userData.zoneBaseMaterial;
      if (mesh.material !== next) mesh.material = next;
    };
    if (object.isMesh) apply(object);
    else object.traverse((child) => { if (child.isMesh) apply(child); });
  }

  let zoneLevels = null;
  let zoneFilter = 'all';
  let selectedMesh = null;

  function zoneLevelFor(mesh) {
    if (!zoneLevels) return null;
    return zoneLevels.get(mesh.userData.zoneId) || null;
  }

  function zoneLevelVisible(level) {
    if (!level) return true;
    if (zoneFilter === 'a') return level === 'A';
    if (zoneFilter === 'ab') return level === 'A' || level === 'B';
    return true;
  }

  function applyZoneFilter() {
    for (const object of activePickables()) {
      const level = zoneLevelFor(object);
      const visible = zoneLevelVisible(level);
      object.visible = visible;
      applyZoneMaterial(object, visible && zoneFilter === 'ab' && level === 'B');
    }

    // 当前选中的管线被筛掉时,把信息卡一起收起来
    if (selectedMesh && !selectedMesh.visible) {
      clearSelection();
      emitPick(null);
    }

    renderer.render(scene, camera);
  }

  function setZoneLevels(zones) {
    const next = new Map();
    if (Array.isArray(zones)) {
      for (const zone of zones) {
        if (!zone?.id || !zone?.level) continue;
        next.set(zone.id, String(zone.level).trim().toUpperCase());
      }
    }
    zoneLevels = next.size ? next : null;
    if (!zoneLevels) zoneFilter = 'all';
    applyZoneFilter();
  }

  function setZoneFilter(mode) {
    zoneFilter = zoneLevels && (mode === 'a' || mode === 'ab') ? mode : 'all';
    applyZoneFilter();
  }

  // 剖切范围按模型包围盒算,不再写死房间尺寸;导入新模型时原地更新
  const roundStep = (value) => Number((Math.round(value / 0.05) * 0.05).toFixed(2));

  function buildSectionLimits(bounds) {
    return {
      y: {
        min: roundStep(bounds.min.y + 0.1),
        max: roundStep(bounds.max.y),
        step: 0.05,
        initial: roundStep(bounds.max.y),
        label: '切面高度',
      },
      x: {
        min: roundStep(bounds.min.x),
        max: roundStep(bounds.max.x),
        step: 0.05,
        initial: roundStep(
          bounds.min.x + (bounds.max.x - bounds.min.x) * 0.72,
        ),
        label: '切面位置',
      },
      z: {
        min: roundStep(bounds.min.z),
        max: roundStep(bounds.max.z),
        step: 0.05,
        initial: roundStep(
          bounds.min.z + (bounds.max.z - bounds.min.z) * 0.72,
        ),
        label: '切面位置',
      },
    };
  }

  const sampleBounds = new THREE.Box3().setFromObject(model);
  const sectionLimits = buildSectionLimits(sampleBounds);

  function updateSectionLimits(bounds) {
    // 保持同一个对象,main.js 里拿到的引用不用换
    Object.assign(sectionLimits, buildSectionLimits(bounds));
  }

  /* ---------- 点选:读管线的类型 / 管径 / 标高 / 净高 ---------- */

  // 净高报警线;默认值和 model-health.js 共用,可在设置里改
  let lowClearanceLimit = DEFAULT_LOW_CLEARANCE;
  let floorTop = new THREE.Box3().setFromObject(floor).max.y;
  // 不透光时,外壳会挡住后面的管线,先看外壳有没有更近的命中
  const SAMPLE_SHELL_PICKS = [floor, backWall, leftWall, rightCurb, frontCurb];
  let activeShellPicks = SAMPLE_SHELL_PICKS;

  function buildPickCandidates() {
    return activePickables().map((mesh) => ({
      mesh,
      sphere: new THREE.Box3().setFromObject(mesh).getBoundingSphere(new THREE.Sphere()),
    }));
  }

  let pipePickCandidates = buildPickCandidates();

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let selectionHelper = null;

  function clearSelection() {
    selectedMesh = null;
    if (!selectionHelper) return;
    scene.remove(selectionHelper);
    selectionHelper.geometry.dispose();
    selectionHelper.material.dispose();
    selectionHelper = null;
  }

  function pipeType(mesh, name) {
    if (mesh.geometry?.type === 'CylinderGeometry') return '圆管';
    if (mesh.geometry?.type === 'SphereGeometry') return '管件';
    if (name.includes('风管')) return '矩形风管';
    if (name.includes('阀门')) return '阀门';
    if (name.includes('接线盒')) return '接线盒';
    if (mesh.geometry?.type === 'BoxGeometry') return '箱体';
    return '其他';
  }

  function measureImported(object, element = {}) {
    const box = object.userData.elementBox
      ? object.userData.elementBox.clone()
      : new THREE.Box3().setFromObject(object);
    // 没有属性表时,GLB 的 extras 里可能还带着 ifcType,先拿来分类
    const ifcType = element.ifcType || object.userData?.ifcType || '';
    const type = importedElementType({ ...element, ifcType });
    const floor = imported?.floors?.length
      ? pickFloorBelow(imported.floors, box.min.y)
      : null;
    const clearance = floor === null ? null : box.min.y - floor;
    const diameter = Number.isFinite(element.diameter) ? element.diameter : null;
    // 低于楼层顶面的构件(穿过楼板、埋在找平层里)不算净高不足;
    // 竖向立管的最低点在楼面;离楼面不到 0.3 m 的贴地构件也不算“净高”
    const size = box.getSize(new THREE.Vector3());
    const vertical = size.y > Math.max(size.x, size.z) * 1.5;
    const clearanceRelevant = (type === '圆管' || type === '矩形风管')
      && clearance !== null
      && clearance >= 0.3
      && !vertical;

    // 属性表里的 globalId 是 IFC 的稳定编号,刷新或重开模型后还能对回同一构件
    const stableCode = element.globalId || (Number.isFinite(element.expressId) ? String(element.expressId) : '');

    return {
      id: object.uuid,
      key: `imported:${stableCode || object.name || object.uuid}`,
      code: stableCode || '资料里没有',
      name: localizeComponentName(element.name || object.userData.name || object.name || ''),
      system: element.system || '',
      type,
      // 管径、标高只认资料(属性表)里的值;资料里没有就留空,界面显示“资料里没有”
      diameter,
      width: Number.isFinite(element.width) ? element.width : null,
      height: Number.isFinite(element.height) ? element.height : null,
      // 按模型几何量得,近似值;单位按模型(通常为米),不替用户换算
      length: Math.max(size.x, size.y, size.z),
      material: localizeMaterialName(element.material) || null,
      zoneId: object.userData.zoneId || null,
      elevation: Number.isFinite(element.elevation) ? element.elevation : null,
      ifcType: ifcType || null,
      storey: element.storey || null,
      floorTop: floor,
      clearance,
      // 只有圆管和矩形风管算净高;末端、阀门、设备贴着地面,不该算低净高
      clearanceRelevant,
      low: clearanceRelevant && clearance < lowClearanceLimit,
      lowLimit: lowClearanceLimit,
      imported: true,
    };
  }

  function measurePipe(mesh, info = {}) {
    if (mesh.userData.importedElement) {
      return measureImported(mesh, mesh.userData.elementRecord || {});
    }

    const box = new THREE.Box3().setFromObject(mesh);
    const center = box.getCenter(new THREE.Vector3());
    const params = mesh.geometry?.parameters || {};
    const radius = params.radiusTop;
    const isCylinder = mesh.geometry?.type === 'CylinderGeometry' && Number.isFinite(radius);
    const isBox = mesh.geometry?.type === 'BoxGeometry';
    const clearance = box.min.y - floorTop;
    const type = pipeType(mesh, info.name || '');
    // 造价估算用的长度:取几何包围盒最长边,按模型单位(米)读,不代替翻样
    let length = null;
    if (mesh.geometry) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) {
        const size = mesh.geometry.boundingBox.getSize(new THREE.Vector3());
        length = Math.max(size.x, size.y, size.z);
      }
    }

    return {
      id: mesh.uuid,
      key: mesh.userData.pipeKey || `sample:${mesh.uuid}`,
      code: mesh.userData.pipeCode || '资料里没有',
      name: info.name || '',
      system: info.system || '',
      type,
      // 只有圆管能直接读出直径;矩形风管读宽高;管件、阀门、接线盒不强行要管径
      diameter: isCylinder ? radius * 2 : null,
      width: isBox && Number.isFinite(params.width) ? params.width : null,
      height: isBox && Number.isFinite(params.height) ? params.height : null,
      length,
      material: info.material || null,
      zoneId: mesh.userData.zoneId || null,
      elevation: center.y,
      clearance,
      low: clearance < lowClearanceLimit,
      lowLimit: lowClearanceLimit,
    };
  }

  // 模型体检要读全部管线,不受当前 A/B/C 筛选影响
  function getPipeRecords() {
    return activePickables().map((mesh) => measurePipe(mesh, mesh.userData.pipeInfo || {}));
  }

  /* ---------- 桌宠提示:漫游位置和附近的低净高管线 ---------- */

  function getRoamPose() {
    return {
      on: roamOn,
      view: roamView,
      x: roamPosition.x,
      y: roamEyeY(),
      z: roamPosition.z,
    };
  }

  // 先用缓存的包围球粗筛,只对附近几根算净高,避免每帧遍历整个模型
  function getNearbyLowPipes(radius = 1.8) {
    if (!roamOn) return [];
    const reach = Math.max(0.5, Number(radius) || 1.8);
    const near = [];

    for (const candidate of pipePickCandidates) {
      if (!candidate.mesh.visible) continue;
      const { sphere } = candidate;
      // 只提醒头顶的:低于视线的管子不套“小心头”
      if (sphere.center.y < roamEyeY() - 0.15) continue;
      const horizontal =
        Math.hypot(sphere.center.x - roamPosition.x, sphere.center.z - roamPosition.z)
        - sphere.radius;
      if (horizontal > reach) continue;
      near.push({ mesh: candidate.mesh, distance: Math.max(0, horizontal) });
    }

    near.sort((left, right) => left.distance - right.distance);
    const result = [];
    for (const item of near.slice(0, 8)) {
      const detail = measurePipe(item.mesh, item.mesh.userData.pipeInfo || {});
      if (detail.clearanceRelevant === false) continue;
      if (!Number.isFinite(detail.clearance)) continue;
      if (detail.clearance >= lowClearanceLimit) continue;
      result.push({ ...detail, distance: item.distance });
    }
    result.sort((left, right) => left.distance - right.distance);
    return result;
  }

  function setLowClearanceLimit(value) {
    if (Number.isFinite(value)) lowClearanceLimit = value;
  }

  /* ---------- 疑似碰撞:把长管线切成小段,再交给 model-health 比较 ---------- */

  const COLLISION_SEGMENT_LENGTH = 0.8;
  let collisionPipesCache = null;
  let focusFlight = null;

  function collisionSegmentsForMesh(mesh) {
    const geometry = mesh.geometry;
    if (!geometry) return [];
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const local = geometry.boundingBox;
    if (!local) return [];

    const size = new THREE.Vector3();
    local.getSize(size);
    const axis = size.x >= size.y && size.x >= size.z
      ? 'x'
      : (size.y >= size.z ? 'y' : 'z');
    const length = size[axis];
    if (!(length > 0)) return [];

    // 沿着最长的轴切段;斜管整体包围盒很大,切段后误报会少很多
    const count = Math.max(1, Math.min(32, Math.ceil(length / COLLISION_SEGMENT_LENGTH)));
    mesh.updateWorldMatrix(true, false);

    const segments = [];
    const point = new THREE.Vector3();
    for (let i = 0; i < count; i += 1) {
      const segment = local.clone();
      segment.min[axis] = local.min[axis] + (length * i) / count;
      segment.max[axis] = local.min[axis] + (length * (i + 1)) / count;

      const world = new THREE.Box3();
      for (let xi = 0; xi < 2; xi += 1) {
        for (let yi = 0; yi < 2; yi += 1) {
          for (let zi = 0; zi < 2; zi += 1) {
            point.set(
              xi ? segment.max.x : segment.min.x,
              yi ? segment.max.y : segment.min.y,
              zi ? segment.max.z : segment.min.z,
            );
            point.applyMatrix4(mesh.matrixWorld);
            world.expandByPoint(point);
          }
        }
      }

      segments.push({ min: world.min.toArray(), max: world.max.toArray() });
    }

    return segments;
  }

  // 教学样板的管线是单个网格;导入的构件是一个小组,里面可能有多块几何
  function collisionSegments(object) {
    if (object.isMesh && object.geometry) return collisionSegmentsForMesh(object);
    const segments = [];
    object.updateWorldMatrix(true, true);
    object.traverse((child) => {
      if (child.isMesh && child.geometry) {
        segments.push(...collisionSegmentsForMesh(child));
      }
    });
    return segments;
  }

  function getCollisionPipes() {
    if (collisionPipesCache) return collisionPipesCache;
    collisionPipesCache = activePickables().map((mesh) => ({
      id: mesh.uuid,
      name: mesh.userData.pipeInfo?.name || mesh.userData.elementRecord?.name || '',
      system: mesh.userData.pipeInfo?.system || mesh.userData.elementRecord?.system || '',
      zoneId: mesh.userData.zoneId || null,
      segments: collisionSegments(mesh),
    }));
    return collisionPipesCache;
  }

  // 从体检报告点一条疑似碰撞:选中对应管线,相机平滑飞到碰撞点
  function focusOnCollision(pipeId, point) {
    const mesh = activePickables().find((item) => item.uuid === pipeId);
    if (mesh) selectMesh(mesh, mesh.userData.pipeInfo || {});
    if (!Array.isArray(point) || point.length < 3) return;
    if (point.some((value) => !Number.isFinite(value))) return;

    const target = new THREE.Vector3(point[0], point[1], point[2]);
    const direction = camera.position.clone().sub(controls.target);
    if (direction.lengthSq() < 1e-6) direction.set(0.6, 0.5, 0.8);
    direction.normalize();

    const toPos = target.clone().addScaledVector(direction, 3.6);
    const baseFloor = imported?.floors?.length
      ? pickFloorBelow(imported.floors, target.y)
      : floorTop;
    toPos.y = Math.max(toPos.y, (baseFloor ?? floorTop) + 1.1);

    focusFlight = {
      start: performance.now(),
      duration: 650,
      fromPos: camera.position.clone(),
      fromTarget: controls.target.clone(),
      toPos,
      toTarget: target,
    };
  }

  // 扫码进来时把相机飞到构件上,选中和交底卡由外面接着做
  function focusOnMesh(mesh) {
    const box = new THREE.Box3().setFromObject(mesh);
    if (box.isEmpty()) return;
    const target = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const distance = Math.max(2.4, size.length() * 1.4);

    const direction = camera.position.clone().sub(controls.target);
    if (direction.lengthSq() < 1e-6) direction.set(0.6, 0.5, 0.8);
    direction.normalize();

    const toPos = target.clone().addScaledVector(direction, distance);
    const baseFloor = imported?.floors?.length
      ? pickFloorBelow(imported.floors, target.y)
      : floorTop;
    toPos.y = Math.max(toPos.y, (baseFloor ?? floorTop) + 0.8);

    focusFlight = {
      start: performance.now(),
      duration: 650,
      fromPos: camera.position.clone(),
      fromTarget: controls.target.clone(),
      toPos,
      toTarget: target,
    };
  }

  function selectPipeByKey(key, code = '') {
    const targetKey = String(key || '');
    const targetCode = String(code || '').trim();
    if (!targetKey && !targetCode) return null;
    for (const mesh of activePickables()) {
      const info = mesh.userData.pipeInfo || {};
      const detail = measurePipe(mesh, info);
      const matched = (targetKey && detail.key === targetKey)
        || (targetCode && detail.code === targetCode);
      if (!matched) continue;
      selectMesh(mesh, info);
      focusOnMesh(mesh);
      return detail;
    }
    return null;
  }

  function emitPick(detail) {
    container.dispatchEvent(new CustomEvent('pipepick', { detail }));
  }

  function selectMesh(mesh, info) {
    clearSelection();
    selectedMesh = mesh;
    selectionHelper = new THREE.BoxHelper(mesh, cssColor('--text-primary', '#333333'));
    selectionHelper.material.transparent = true;
    selectionHelper.material.opacity = 0.9;
    selectionHelper.material.clippingPlanes = [clipPlane];
    selectionHelper.renderOrder = 3;
    scene.add(selectionHelper);
    emitPick(measurePipe(mesh, info));
  }

  function isClipped(point) {
    return clipPlane.constant !== SECTION_OFF && clipPlane.distanceToPoint(point) < -1e-4;
  }

  function pickAt(clientX, clientY) {
    if (roamOn) return;
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointerNdc, camera);

    // 先按包围球粗筛,管线多的时候不用每根都做精确相交
    const eye = camera.position;
    const candidates = pipePickCandidates
      .filter(({ mesh, sphere }) => (
        mesh.visible
        && raycaster.ray.distanceSqToPoint(sphere.center) <= (sphere.radius + 0.02) ** 2
      ))
      .sort((a, b) => eye.distanceTo(a.sphere.center) - eye.distanceTo(b.sphere.center))
      .map(({ mesh }) => mesh);

    const pipeHit = raycaster.intersectObjects(candidates, true)
      .find((hit) => !isClipped(hit.point)) || null;
    const shellHit = raycaster.intersectObjects(activeShellPicks, false)
      .find((hit) => !isClipped(hit.point)) || null;

    // X 光模式下墙是透明的,隔着墙也能点;普通模式只认露在外面的管线
    const hidden = shellHit && (!pipeHit || shellHit.distance < pipeHit.distance) && xrayMix < 0.5;
    if (!pipeHit || hidden) {
      emitPick(null);
      return;
    }
    // 导入的模型点中的是构件里的一块几何,往上找到整个构件
    const picked = pipeHit.object.userData.elementRoot || pipeHit.object;
    selectMesh(picked, picked.userData.pipeInfo);
  }

  /* ---------- AR 定位点:在墙面上点一下,记坐标和朝向 ---------- */

  let anchorPickHandler = null;

  function setAnchorPick(handler) {
    anchorPickHandler = typeof handler === 'function' ? handler : null;
    renderer.domElement.style.cursor = anchorPickHandler ? 'crosshair' : '';
  }

  function pickAnchorAt(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointerNdc, camera);
    const hit = raycaster
      .intersectObjects(activeShellPicks, false)
      .find((item) => !isClipped(item.point));
    if (!hit) return false;

    const bounds = new THREE.Box3().setFromObject(activeGroup());
    const center = bounds.getCenter(new THREE.Vector3());
    const normal = hit.face
      ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize()
      : new THREE.Vector3(0, 0, 1);
    // 墙的法线可能朝外,翻成朝房间中心,说明卡上写“面朝房间内”
    if (normal.dot(new THREE.Vector3().subVectors(center, hit.point)) < 0) normal.negate();

    const ax = Math.abs(normal.x);
    const ay = Math.abs(normal.y);
    const az = Math.abs(normal.z);
    let surface = 'wall';
    let facingLabel = '';
    if (ay >= ax && ay >= az) {
      surface = normal.y > 0 ? 'ceiling' : 'floor';
      facingLabel = normal.y > 0 ? '朝上（天花板）' : '朝下（地面）';
    } else if (ax >= az) {
      facingLabel = normal.x > 0 ? '朝 +X（模型右侧）' : '朝 -X（模型左侧）';
    } else {
      facingLabel = normal.z > 0 ? '朝 +Z（模型前方）' : '朝 -Z（模型后方）';
    }

    const floors = imported?.floors?.length ? imported.floors : [floorTop];
    const below = floors
      .filter((value) => value <= hit.point.y + 0.01)
      .sort((left, right) => right - left)[0];
    const floor = Number.isFinite(below) ? below : bounds.min.y;

    anchorPickHandler({
      point: { x: hit.point.x, y: hit.point.y, z: hit.point.z },
      normal: { x: normal.x, y: normal.y, z: normal.z },
      facingLabel,
      surface,
      floor,
      heightFromFloor: hit.point.y - floor,
      distances: {
        left: hit.point.x - bounds.min.x,
        right: bounds.max.x - hit.point.x,
        back: hit.point.z - bounds.min.z,
        front: bounds.max.z - hit.point.z,
      },
      bounds: {
        min: bounds.min.toArray().map((value) => Number(value.toFixed(3))),
        max: bounds.max.toArray().map((value) => Number(value.toFixed(3))),
      },
    });
    return true;
  }

  // 只有“轻点”才算点选:移动超过 6 px 或按住超过 600 ms 都当成转动/缩放
  let tapPointer = null;
  let tapX = 0;
  let tapY = 0;
  let tapTime = 0;

  renderer.domElement.addEventListener('pointerdown', (event) => {
    focusFlight = null;
    if (roamOn || !event.isPrimary) {
      tapPointer = null;
      return;
    }
    tapPointer = event.pointerId;
    tapX = event.clientX;
    tapY = event.clientY;
    tapTime = performance.now();
  });

  renderer.domElement.addEventListener('pointermove', (event) => {
    if (event.pointerId !== tapPointer) return;
    if (Math.hypot(event.clientX - tapX, event.clientY - tapY) > 6) tapPointer = null;
  });

  renderer.domElement.addEventListener('pointerup', (event) => {
    if (event.pointerId !== tapPointer) return;
    tapPointer = null;
    if (!event.isPrimary || performance.now() - tapTime > 600) return;
    if (Math.hypot(event.clientX - tapX, event.clientY - tapY) > 6) return;
    if (cameraOverlayOn) {
      pickCameraPipeAt(event.clientX, event.clientY);
      return;
    }
    if (anchorPickHandler && pickAnchorAt(event.clientX, event.clientY)) return;
    pickAt(event.clientX, event.clientY);
  });

  renderer.domElement.addEventListener('pointercancel', () => {
    tapPointer = null;
  });

  /* ---------- 第三人称的小人(占位形象,不是真实人物) ---------- */

  const playerMaterial = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.08 });
  const playerRingMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const player = new THREE.Group();

  const playerBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.78, 4, 16), playerMaterial);
  playerBody.position.y = 0.55;
  player.add(playerBody);

  const playerNose = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.16), playerMaterial);
  playerNose.position.set(0, 0.98, -0.14);
  player.add(playerNose);

  const playerRing = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.34, 32), playerRingMaterial);
  playerRing.rotation.x = -Math.PI / 2;
  playerRing.position.y = 0.02;
  player.add(playerRing);

  player.visible = false;
  scene.add(player);

  /* ---------- 灯光 ---------- */

  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x8a949b, 1.45);
  scene.add(hemisphere);

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
  keyLight.position.set(6, 9, 7);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xffffff, 0.7);
  fillLight.position.set(-7, 6, -3);
  scene.add(fillLight);

  /* ---------- 相机 ---------- */

  const initialDirection = new THREE.Vector3(0.52, 0.4, 0.76).normalize();
  let framed = false;

  function frameCamera(aspect) {
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const safeAspect = Math.max(aspect, 0.2);

    if (imported) {
      // 导入模型大小不一,按包围球取景,不再用房间尺寸
      const center = imported.bounds.getCenter(new THREE.Vector3());
      const radius = Math.max(imported.bounds.getBoundingSphere(new THREE.Sphere()).radius, 0.6);
      const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * safeAspect);
      const distance = (radius / Math.sin(Math.min(verticalFov, horizontalFov) / 2)) * 1.06;

      controls.target.copy(center);
      controls.minDistance = Math.max(0.4, radius * 0.04);
      controls.maxDistance = Math.max(34, radius * 6);
      controls.minAzimuthAngle = -Infinity;
      controls.maxAzimuthAngle = Infinity;
      camera.near = Math.max(0.05, radius / 600);
      camera.far = Math.max(90, radius * 80);
      camera.updateProjectionMatrix();
      camera.position.copy(center).addScaledVector(initialDirection, distance);
    } else {
      // 教学样板按“房间投影宽度”定距离,留一点余量
      controls.target.set(0, ROOM.height * 0.42, 0);
      controls.minDistance = 4.5;
      controls.maxDistance = 34;
      controls.minAzimuthAngle = -Math.PI * 0.44;
      controls.maxAzimuthAngle = Math.PI * 0.44;
      camera.near = 0.1;
      camera.far = 90;
      camera.updateProjectionMatrix();

      const fitWidth = ROOM.width + 0.7;
      const distance = (fitWidth / 2) / (Math.tan(verticalFov / 2) * safeAspect);
      const clamped = THREE.MathUtils.clamp(distance, 4.5, 26);
      camera.position.copy(controls.target).addScaledVector(initialDirection, clamped);
    }

    controls.update();
    framed = true;
  }

  /* ---------- 透视相机:相机画面作背景,只叠管线 ---------- */

  function setCameraOverlay(on) {
    if (on === cameraOverlayOn) return;
    cameraOverlayOn = on;
    const shells = imported
      ? imported.shellMeshes
      : [floor, backWall, leftWall, rightCurb, frontCurb];
    for (const mesh of shells) mesh.visible = !on;
    player.visible = false;
    if (ceilingOverlay) ceilingOverlay.visible = on;

    if (on) {
      controls.enabled = false;
      camera.near = 0.05;
      camera.far = 60;
    } else {
      controls.enabled = !roamOn;
      camera.near = 0.1;
      camera.far = 90;
      framed = false;
      resize();
    }
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  function setCameraViewport(width, height) {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  function setCameraPose({ x = 0, y = 1.6, z = 0, yaw = 0, pitch = 0, fov = 0 } = {}) {
    if (!cameraOverlayOn) return;
    camera.position.set(x, y, z);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    if (fov && Math.abs(fov - camera.fov) > 0.01) {
      camera.fov = THREE.MathUtils.clamp(fov, 40, 100);
      camera.updateProjectionMatrix();
    }
    renderer.render(scene, camera);
  }

  function getCanvas() {
    return renderer.domElement;
  }

  /* ---------- 天花板透视:淡淡的网格,跟着模型走 ---------- */

  let ceilingOverlay = null;

  function refreshCeilingOverlay() {
    const group = activeGroup();
    if (!group) return;
    if (ceilingOverlay?.parent) {
      ceilingOverlay.parent.remove(ceilingOverlay);
      ceilingOverlay.traverse((child) => {
        child.geometry?.dispose?.();
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) material?.dispose?.();
      });
    }

    const bounds = new THREE.Box3().setFromObject(group);
    if (bounds.isEmpty()) {
      ceilingOverlay = null;
      return;
    }
    const center = bounds.getCenter(new THREE.Vector3());
    const width = Math.max(1, bounds.max.x - bounds.min.x);
    const depth = Math.max(1, bounds.max.z - bounds.min.z);
    const size = Math.max(width, depth);

    ceilingOverlay = new THREE.Group();
    const grid = new THREE.GridHelper(
      size + 0.4,
      Math.max(4, Math.round(size / 0.6)),
      0x7d8488,
      0x7d8488,
    );
    grid.material.transparent = true;
    grid.material.opacity = 0.22;
    grid.material.depthWrite = false;
    grid.position.set(center.x, bounds.max.y + 0.008, center.z);

    const tint = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshBasicMaterial({
        color: 0xe9edef,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    tint.rotation.x = -Math.PI / 2;
    tint.position.set(center.x, bounds.max.y - 0.004, center.z);

    ceilingOverlay.add(grid, tint);
    ceilingOverlay.visible = cameraOverlayOn;
    group.add(ceilingOverlay);
  }

  function pickPipeFromRay() {
    const candidates = pipePickCandidates
      .filter(({ mesh, sphere }) => (
        mesh.visible
        && raycaster.ray.distanceSqToPoint(sphere.center) <= (sphere.radius + 0.02) ** 2
      ))
      .map(({ mesh }) => mesh);
    const hit = raycaster.intersectObjects(candidates, true)
      .find((item) => item.object?.isMesh) || null;
    if (!hit) return null;
    const picked = hit.object.userData.elementRoot || hit.object;
    return measurePipe(picked, picked.userData.pipeInfo || {});
  }

  function pickCameraPipeAt(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointerNdc, camera);
    const detail = pickPipeFromRay();
    container.dispatchEvent(new CustomEvent('camerapick', { detail }));
  }

  /* ---------- 实验:WebXR 放置(仅支持沉浸式 AR 的机型) ---------- */

  let xrSession = null;
  let xrHitSource = null;
  let xrReticle = null;
  let xrPlaced = false;
  let xrPlacePoint = null;
  let xrCalibration = { x: 0, y: 0, z: 0, rotY: 0 };
  let xrOriginal = null;
  let xrCallbacks = {};

  function ensureXrReticle() {
    if (xrReticle) return xrReticle;
    const group = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.24, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x222222,
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(0.03, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x222222,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      }),
    );
    group.add(ring, dot);
    group.visible = false;
    group.matrixAutoUpdate = false;
    scene.add(group);
    xrReticle = group;
    return group;
  }

  function applyXrPlacement() {
    if (!xrPlaced || !xrPlacePoint) return;
    const group = activeGroup();
    if (!group) return;
    const yaw = xrCalibration.rotY;
    const anchorX = Number(xrCallbacks.anchor?.x) || 0;
    const anchorZ = Number(xrCallbacks.anchor?.z) || 0;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    // 让定位点在模型里的位置对齐到放置点(俯视旋转)
    const rotatedX = anchorX * cos + anchorZ * sin;
    const rotatedZ = -anchorX * sin + anchorZ * cos;
    group.rotation.y = yaw;
    group.position.set(
      xrPlacePoint.x + xrCalibration.x - rotatedX,
      xrPlacePoint.y + xrCalibration.y,
      xrPlacePoint.z + xrCalibration.z - rotatedZ,
    );
  }

  function adjustArPlacement({ rotY = 0, forward = 0, x = 0, y = 0, z = 0 } = {}) {
    if (!xrPlaced) return xrCalibration;
    xrCalibration.rotY += Number(rotY) || 0;
    xrCalibration.x += Number(x) || 0;
    xrCalibration.y += Number(y) || 0;
    xrCalibration.z += Number(z) || 0;
    if (forward) {
      const direction = new THREE.Vector3();
      if (renderer.xr.isPresenting) renderer.xr.getCamera().getWorldDirection(direction);
      else camera.getWorldDirection(direction);
      direction.y = 0;
      if (direction.lengthSq() > 1e-6) {
        direction.normalize();
        xrCalibration.x += direction.x * Number(forward);
        xrCalibration.z += direction.z * Number(forward);
      }
    }
    applyXrPlacement();
    renderer.render(scene, camera);
    return { ...xrCalibration };
  }

  function getArCalibration() {
    return { ...xrCalibration, placed: xrPlaced };
  }

  function onXrFrame(time, frame) {
    if (!xrSession) return;
    const referenceSpace = renderer.xr.getReferenceSpace();
    if (referenceSpace && xrHitSource && !xrPlaced) {
      const results = frame.getHitTestResults(xrHitSource);
      const reticle = ensureXrReticle();
      if (results.length) {
        const pose = results[0].getPose(referenceSpace);
        if (pose) {
          reticle.visible = true;
          reticle.matrix.fromArray(pose.transform.matrix);
        }
      } else {
        reticle.visible = false;
      }
    }
    renderer.render(scene, camera);
  }

  function placeXrFromReticle() {
    if (!xrReticle || !xrReticle.visible || xrPlaced) return false;
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    xrReticle.matrix.decompose(position, quaternion, scale);
    xrPlacePoint = { x: position.x, y: position.y, z: position.z };
    xrPlaced = true;
    xrReticle.visible = false;
    applyXrPlacement();
    xrCallbacks.onPlaced?.();
    return true;
  }

  function endArSession() {
    xrSession?.end?.().catch(() => {});
  }

  async function startArSession({
    overlayRoot = null,
    anchor = null,
    calibration = null,
    onPlaced = null,
    onEnd = null,
    onPick = null,
    onStatus = null,
  } = {}) {
    if (xrSession) return xrSession;
    if (!navigator.xr?.requestSession) {
      throw new Error('这台设备不支持网页 AR。');
    }

    const sessionInit = {
      requiredFeatures: ['hit-test', 'local-floor'],
      optionalFeatures: ['dom-overlay'],
    };
    if (overlayRoot) sessionInit.domOverlay = { root: overlayRoot };

    const session = await navigator.xr.requestSession('immersive-ar', sessionInit);
    xrSession = session;
    xrPlaced = false;
    xrPlacePoint = null;
    xrCallbacks = { anchor, onPlaced, onEnd, onPick };
    xrCalibration = {
      x: Number(calibration?.x) || 0,
      y: Number(calibration?.y) || 0,
      z: Number(calibration?.z) || 0,
      rotY: Number(calibration?.rotY) || 0,
    };

    const group = activeGroup();
    xrOriginal = group
      ? { position: group.position.clone(), rotationY: group.rotation.y }
      : null;

    // 只留管线:外壳藏起来,画布透明盖在相机画面上
    setCameraOverlay(true);
    stop();
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local-floor');

    try {
      const viewerSpace = await session.requestReferenceSpace('viewer');
      xrHitSource = await session.requestHitTestSource({ space: viewerSpace });
      await renderer.xr.setSession(session);
    } catch (error) {
      if (xrHitSource) {
        xrHitSource.cancel?.();
        xrHitSource = null;
      }
      renderer.xr.enabled = false;
      setCameraOverlay(false);
      start();
      session.end().catch(() => {});
      throw error;
    }

    ensureXrReticle();
    renderer.setAnimationLoop(onXrFrame);
    onStatus?.('在地面点一下放置模型;放好后用下面的按钮微调。');

    session.addEventListener('select', () => {
      if (!xrPlaced) {
        placeXrFromReticle();
        onStatus?.('模型已放下。用「左转 / 右转 / 升高 / 降低」对齐,再点「保存校准」。');
        return;
      }
      // 放好以后,点画面中间的管线看信息
      const xrRay = new THREE.Raycaster();
      xrRay.setFromCamera(new THREE.Vector2(0, 0), renderer.xr.getCamera());
      raycaster.ray.copy(xrRay.ray);
      const detail = pickPipeFromRay();
      xrCallbacks.onPick?.(detail);
    });

    session.addEventListener('end', () => {
      xrSession = null;
      renderer.setAnimationLoop(null);
      renderer.xr.enabled = false;
      if (xrHitSource) {
        xrHitSource.cancel?.();
        xrHitSource = null;
      }
      if (xrReticle) xrReticle.visible = false;
      if (xrOriginal) {
        const current = activeGroup();
        if (current) {
          current.position.copy(xrOriginal.position);
          current.rotation.y = xrOriginal.rotationY;
        }
      }
      xrOriginal = null;
      xrPlaced = false;
      xrPlacePoint = null;
      setCameraOverlay(false);
      start();
      xrCallbacks.onEnd?.();
    });

    return session;
  }

  function resize() {
    // 透视相机模式下画布铺满屏幕,尺寸由 setCameraViewport 管
    if (cameraOverlayOn) {
      renderer.render(scene, camera);
      return;
    }
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);

    const nextAspect = width / height;
    const aspectChanged = Math.abs(nextAspect - camera.aspect) > 0.01;
    camera.aspect = nextAspect;
    camera.updateProjectionMatrix();

    // 漫游中相机由玩家控制,横竖屏变化不动它;退出后再按新比例取景
    if (!framed || (aspectChanged && !roamOn)) {
      frameCamera(camera.aspect);
    } else {
      renderer.render(scene, camera);
    }
  }

  /* ---------- 主题 ---------- */

  function refreshTheme() {
    wallMaterial.color.copy(cssColor('--bg-stage-top', '#eef1f3'));
    floorMaterial.color.copy(cssColor('--bg-stage-bottom', '#dce2e7'));
    waterMaterial.color.copy(cssColor('--pipe-water', '#6f9ec4'));
    drainMaterial.color.copy(cssColor('--pipe-drain', '#b08a5f'));
    hvacMaterial.color.copy(cssColor('--pipe-hvac', '#6ea68e'));
    electricalMaterial.color.copy(cssColor('--pipe-electrical', '#9c8bc0'));
    for (const material of importedPipeMaterials) {
      const entry = PIPE_COLOR_VARS[material.userData?.pipeCategory] || PIPE_COLOR_VARS.other;
      material.color.copy(cssColor(entry[0], entry[1]));
    }
    for (const material of schematicMaterials) {
      const baseColor = material.userData?.base?.color;
      if (material.color && baseColor) material.color.copy(baseColor);
    }

    const wall = wallMaterial.color;
    const luminance = 0.2126 * wall.r + 0.7152 * wall.g + 0.0722 * wall.b;
    if (luminance > 0.5) {
      edgeMaterial.color.copy(wall).multiplyScalar(0.82);
    } else {
      edgeMaterial.color.copy(wall).lerp(new THREE.Color(0xffffff), 0.32);
    }

    const playerColor = cssColor('--text-secondary', '#555555');
    playerMaterial.color.copy(playerColor);
    playerRingMaterial.color.copy(playerColor);

    if (selectionHelper) {
      selectionHelper.material.color.copy(cssColor('--text-primary', '#333333'));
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

    if (cameraOverlayOn) {
      // 相机姿态由透视相机页传入,这里只负责持续渲染
    } else if (roamOn) updateRoam(dt);
    else {
      controls.update();
      if (focusFlight) {
        const t = Math.min(1, (performance.now() - focusFlight.start) / focusFlight.duration);
        const eased = 1 - (1 - t) ** 3;
        camera.position.lerpVectors(focusFlight.fromPos, focusFlight.toPos, eased);
        controls.target.lerpVectors(focusFlight.fromTarget, focusFlight.toTarget, eased);
        if (t >= 1) focusFlight = null;
      }
    }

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

  /* ---------- 导入 GLB 模型 ---------- */

  function disposeObject(object) {
    object.traverse((child) => {
      if (!child.isMesh) return;
      child.geometry?.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) material?.dispose?.();
    });
  }

  function collectElementRoots(object, sidecarElements, out) {
    for (const child of object.children) {
      const record = sidecarElements?.[child.name] || null;
      const hasMeta = Boolean(record || child.userData?.role || child.userData?.ifcType);
      if (hasMeta) {
        out.push({ root: child, record });
      } else if (child.isMesh) {
        out.push({ root: child, record: null });
      } else {
        collectElementRoots(child, sidecarElements, out);
      }
    }
  }

  /**
   * 解析一个 GLB / GLTF 并替换当前模型。
   * 属性表只用来补属性;没有属性表也能显示外形,但点选信息会报缺失。
   */
  async function loadImportedModel({ buffer, properties = null, fileName = '' } = {}) {
    if (!buffer) throw new Error('没有读到模型数据。');

    const loader = new GLTFLoader();
    const gltf = await loader.parseAsync(buffer, '');
    const group = gltf.scene;
    if (!group) throw new Error('模型里没有场景。');
    group.updateMatrixWorld(true);

    const sidecarElements = properties?.elements && typeof properties.elements === 'object'
      ? properties.elements
      : null;

    const roots = [];
    collectElementRoots(group, sidecarElements, roots);
    if (!roots.length) throw new Error('模型里没有可显示的网格。');

    const materialCache = new Map();
    const shellMaterials = [];
    const pipeMaterials = [];

    function prepareMaterial(material, role, pipeCategory = '') {
      if (!material) return material;
      const key = `${material.uuid}|${role}|${pipeCategory}`;
      if (materialCache.has(key)) return materialCache.get(key);

      const clone = material.clone();
      // 多材质数组里的每一块都要挂裁切面,不能只改第一个
      clone.clippingPlanes = [clipPlane];
      if (role === 'shell') {
        // 部分导出模型的默认材质金属度为 1、粗糙度很低，旋转时会一闪一闪；外壳也改成哑光
        if ('metalness' in clone) clone.metalness = Math.min(clone.metalness ?? 0, 0.02);
        if ('roughness' in clone) clone.roughness = Math.max(clone.roughness ?? 0, 0.9);
        clone.userData = {
          ...(clone.userData || {}),
          baseOpacity: clone.opacity,
          baseTransparent: clone.transparent,
          baseDepthWrite: clone.depthWrite,
        };
        shellMaterials.push(clone);
      } else if (pipeCategory) {
        const entry = PIPE_COLOR_VARS[pipeCategory] || PIPE_COLOR_VARS.other;
        if (clone.color?.copy) clone.color.copy(cssColor(entry[0], entry[1]));
        // 导入模型默认金属度是 1，会一闪一闪的；管线改成哑光色
        if ('metalness' in clone) clone.metalness = 0.06;
        if ('roughness' in clone) clone.roughness = 0.72;
        clone.userData = { ...(clone.userData || {}), pipeCategory };
        pipeMaterials.push(clone);
      }
      materialCache.set(key, clone);
      return clone;
    }

    const pickables = [];
    const shellMeshes = [];
    const elementBoxes = [];
    const shellEntries = [];
    let matchedProperties = 0;
    let shellCount = 0;

    for (const entry of roots) {
      const { root, record } = entry;
      let meshCount = 0;
      root.traverse((child) => {
        if (child.isMesh) meshCount += 1;
      });
      if (!meshCount) continue;

      const role = String(record?.role || root.userData?.role || '').toLowerCase();
      const isMep = role === 'mep';
      const pipeCategory = isMep ? pipeCategoryForSystem(record?.system) : '';
      if (record) matchedProperties += 1;
      if (isMep) pickables.push(root);
      else shellCount += 1;

      root.userData.elementRecord = record;
      root.userData.importedElement = true;
      root.userData.pipeInfo = record
        ? { name: localizeComponentName(record.name || ''), system: record.system || '' }
        : { name: localizeComponentName(root.userData?.name || root.name || ''), system: '' };

      root.traverse((child) => {
        if (!child.isMesh) return;
        child.userData.elementRoot = root;
        child.userData.elementRecord = record;
        if (!isMep) shellMeshes.push(child);

        const materialRole = isMep ? 'mep' : 'shell';
        if (Array.isArray(child.material)) {
          child.material = child.material.map((material) => prepareMaterial(material, materialRole, pipeCategory));
        } else {
          child.material = prepareMaterial(child.material, materialRole, pipeCategory);
        }
      });

      const box = new THREE.Box3().setFromObject(root);
      if (!box.isEmpty()) {
        root.userData.elementBox = box;
        elementBoxes.push(box);
        if (!isMep) {
          const shellType = String(record?.ifcType || root.userData?.ifcType || '');
          const shellName = String(record?.name || record?.objectType || root.userData?.name || '');
          if (shellType) shellEntries.push({ ifcType: shellType, name: shellName, box });
        }
      }
    }

    const bounds = new THREE.Box3();
    for (const box of elementBoxes) bounds.union(box);
    if (bounds.isEmpty()) throw new Error('模型的几何是空的,读不出大小。');

    // 楼层高度从属性表的楼板顶面推算;没有属性表就按模型里的楼板构件推
    const floorSource = sidecarElements
      ? Object.values(sidecarElements)
      : roots.map(({ root }) => ({
          ifcType: root.userData?.ifcType || '',
          bounds: root.userData.elementBox
            ? { max: root.userData.elementBox.max.toArray() }
            : null,
        }));
    const floors = deriveFloorLevels(floorSource);

    // 公开样板 Duplex:按构件离本层楼面的高度做示例分区(A 吊顶区 / B 一般区域)
    const zoneProfile = isDuplexModel(fileName, properties) ? 'duplex' : null;
    if (zoneProfile) {
      for (const root of pickables) {
        const box = root.userData.elementBox;
        const record = root.userData.elementRecord;
        const centerY = Number.isFinite(record?.geometryCenterElevation)
          ? record.geometryCenterElevation
          : (box ? box.getCenter(new THREE.Vector3()).y : NaN);
        root.userData.zoneId = importedZoneIdForHeight(centerY, floors);
      }
    } else {
      for (const root of pickables) root.userData.zoneId = null;
    }
    const nextRoam = buildImportedRoamLayout(shellEntries, floors);

    // 解析成功后再替换,避免失败时把原模型也弄丢
    clearSelection();
    emitPick(null);
    collisionPipesCache = null;
    const previous = imported ? imported.group : model;
    scene.remove(previous);
    disposeObject(previous);

    shellTransparent = false;
    importedShellMaterials = shellMaterials;
    importedPipeMaterials = pipeMaterials;
    imported = {
      group,
      pickables,
      shellMeshes,
      bounds,
      floors,
      fileName,
      elementCount: elementBoxes.length,
      zoneProfile,
    };
    importedRoam = nextRoam;
    zoneLevels = null;
    zoneFilter = 'all';
    activeShellPicks = shellMeshes.length ? shellMeshes : [];
    pipePickCandidates = buildPickCandidates();

    scene.add(group);
    refreshCeilingOverlay();
    updateSectionLimits(bounds);
    framed = false;
    frameCamera(camera.aspect);
    applyXray(xrayMix);
    applyZoneFilter();

    return {
      fileName,
      elementCount: elementBoxes.length,
      mepCount: pickables.length,
      shellCount,
      propertyCount: matchedProperties,
      hasProperties: Boolean(sidecarElements),
      floors,
      zoneProfile,
      bounds: {
        min: bounds.min.toArray().map((value) => Number(value.toFixed(3))),
        max: bounds.max.toArray().map((value) => Number(value.toFixed(3))),
      },
    };
  }

  function getModelInfo() {
    if (imported) {
      return {
        kind: 'imported',
        elementCount: imported.elementCount,
        mepCount: imported.pickables.length,
        floors: imported.floors,
        fileName: imported.fileName,
      };
    }
    return {
      kind: 'sample',
      elementCount: pipePickables.length,
      mepCount: pipePickables.length,
      floors: [floorTop],
      fileName: 'teaching-sample',
    };
  }

  const resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(container);

  refreshTheme();
  refreshCeilingOverlay();
  resize();
  start();

  return {
    refreshTheme,
    setXray,
    setSection,
    setRoam,
    setRoamInput,
    setRoamView,
    setRoamFloor,
    getRoamFloors: () => (importedRoam?.floors || []).map((floor, index) => ({
      index,
      label: floor.label,
    })),
    getRoamFloorIndex: () => importedRoam?.floorIndex || 0,
    setZoneLevels,
    setZoneFilter,
    clearSelection,
    setLowClearanceLimit,
    getPipeRecords,
    getRoamPose,
    getNearbyLowPipes,
    setAnchorPick,
    setCameraOverlay,
    setCameraPose,
    setCameraViewport,
    getCanvas,
    startArSession,
    endArSession,
    adjustArPlacement,
    getArCalibration,
    getCollisionPipes,
    focusOnCollision,
    selectPipeByKey,
    loadImportedModel,
    getModelInfo,
    canRoam: () => !imported || Boolean(importedRoam?.floors?.length),
    sectionLimits,
  };
}
