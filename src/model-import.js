/**
 * 模型导入的辅助函数:选文件、读进度、属性表校验、楼层推算、上次模型缓存。
 * 这里不碰 three.js,也不改模型数据;读不到就报缺失。
 */

// 手机上保守的上限。还没在真机上逐个测过,超过就提示先转小一点。
export const MAX_IMPORT_BYTES = 60 * 1024 * 1024;

export const PUBLIC_SAMPLE = {
  name: 'Duplex Apartment',
  prefix: '公开样板',
  modelUrl: 'models/duplex/duplex.glb',
  propertiesUrl: 'models/duplex/duplex.properties.json',
  source: 'buildingSMART 公开样板 · CC BY 4.0 · 不是真实项目',
  attribution: 'BSI (2020) "Duplex Apartment Test Files," buildingSMART International',
  link: 'https://github.com/buildingsmart-community/Community-Sample-Test-Files/tree/main/IFC%202.3.0.1%20(IFC%202x3)/Duplex%20Apartment',
  note: '公开样板,不是真实项目。资料里的管径和几何量出来的对不上,全部标了需人工核对。',
};

const DB_NAME = 'bimxray-models';
const DB_VERSION = 1;
const STORE_NAME = 'last';
const LAST_KEY = 'last';

export function fileExtension(name) {
  const text = String(name || '');
  const dot = text.lastIndexOf('.');
  return dot >= 0 ? text.slice(dot + 1).toLowerCase() : '';
}

/**
 * 从用户选的一组文件里挑出一个模型和一个属性表。
 * 选错时抛出的错误直接是给用户看的话。
 */
export function pickModelFiles(files) {
  const list = Array.from(files || []);
  const models = list.filter((file) => /\.(glb|gltf)$/i.test(file.name || ''));
  const properties = list.filter((file) => /\.json$/i.test(file.name || ''));

  if (models.length === 0) throw new Error('没有找到 .glb 或 .gltf 模型文件。');
  if (models.length > 1) throw new Error('一次只能选一个模型文件。');
  if (properties.length > 1) throw new Error('属性表只能选一个 .json 文件。');

  return { modelFile: models[0], propertiesFile: properties[0] || null };
}

export function readFileArrayBuffer(file, onProgress) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(event.loaded / event.total);
    };
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('读不到这个文件,重新选一次试试。'));
    reader.readAsArrayBuffer(file);
  });
}

export async function fetchArrayBufferWithProgress(url, { onProgress, signal } = {}) {
  const response = await fetch(url, { signal, cache: 'no-cache' });
  if (!response.ok) throw new Error(`下载失败(HTTP ${response.status})。`);

  const total = Number(response.headers.get('content-length')) || 0;
  if (!response.body?.getReader) {
    const buffer = await response.arrayBuffer();
    onProgress?.(1);
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress?.(total ? Math.min(1, loaded / total) : null);
  }

  const merged = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return merged.buffer;
}

export function parsePropertySidecar(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error('属性表不是有效的 JSON。');
  }
  if (
    !data
    || typeof data !== 'object'
    || !data.elements
    || typeof data.elements !== 'object'
    || Array.isArray(data.elements)
  ) {
    throw new Error('这份 JSON 不是本工具的属性表(缺少 elements)。');
  }
  return data;
}

/**
 * 从属性表的楼板构件推算楼层标高。
 * 只看 IfcSlab / IfcRoof 的几何顶面,不按“楼层名”猜,避免楼层归属和实际高度对不上。
 */
export function deriveFloorLevels(elements) {
  const tops = [];
  for (const element of Array.isArray(elements) ? elements : []) {
    if (!element || !/(SLAB|ROOF)/i.test(String(element.ifcType || ''))) continue;
    const top = element.bounds?.max?.[1];
    if (Number.isFinite(top)) tops.push(top);
  }
  tops.sort((left, right) => left - right);

  const clusters = [];
  for (const top of tops) {
    const last = clusters[clusters.length - 1];
    if (!last) {
      clusters.push({ sum: top, count: 1 });
      continue;
    }
    const mean = last.sum / last.count;
    if (Math.abs(top - mean) <= 0.15) {
      last.sum += top;
      last.count += 1;
    } else {
      clusters.push({ sum: top, count: 1 });
    }
  }

  return clusters.map((cluster) => Number((cluster.sum / cluster.count).toFixed(3)));
}

export function pickFloorBelow(levels, y, tolerance = 0.08) {
  if (!Array.isArray(levels) || !levels.length || !Number.isFinite(y)) return null;
  let found = null;
  for (const level of levels) {
    if (!Number.isFinite(level)) continue;
    if (level <= y + tolerance) found = level;
    else break;
  }
  return found;
}

/**
 * 把 IFC 类型换成界面上的大类。认不出来就返回“其他”,不硬猜。
 */
export function importedElementType(element = {}) {
  const type = String(element.ifcType || '').toUpperCase();
  const hasWidth = Number.isFinite(element.width) && Number.isFinite(element.height);
  const hasDiameter = Number.isFinite(element.diameter);

  if (type.includes('FLOWSEGMENT') || type.includes('DUCTSEGMENT') || type.includes('PIPESEGMENT')) {
    return hasWidth && !hasDiameter ? '矩形风管' : '圆管';
  }
  if (type.includes('FLOWFITTING') || type.includes('DUCTFITTING') || type.includes('PIPEFITTING')) {
    return '管件';
  }
  if (type.includes('FLOWTERMINAL') || type.includes('AIRTERMINAL') || type.includes('SANITARYTERMINAL')) {
    return '末端';
  }
  if (type.includes('FLOWCONTROLLER') || type.includes('VALVE')) return '阀门';
  if (
    type.includes('FLOWMOVING')
    || type.includes('ENERGYCONVERSION')
    || type.includes('PUMP')
    || type.includes('FAN')
  ) {
    return '设备';
  }
  if (type.includes('DISTRIBUTIONCONTROL')) return '控制件';
  return '其他';
}

/* ---------- 上次导入的模型(只存一份,存在浏览器本地) ---------- */

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('这个浏览器不支持本地缓存。'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('打不开本地缓存。'));
  });
}

export async function saveLastModel(record) {
  const db = await openDatabase();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ ...record, id: LAST_KEY });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('模型没存进本地缓存。'));
      tx.onabort = () => reject(tx.error || new Error('模型没存进本地缓存。'));
    });
  } finally {
    db.close();
  }
}

export async function readLastModel() {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).get(LAST_KEY);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error('读不到上次的模型。'));
    });
  } finally {
    db.close();
  }
}

export async function clearLastModel() {
  const db = await openDatabase();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(LAST_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('清不掉本地缓存。'));
      tx.onabort = () => reject(tx.error || new Error('清不掉本地缓存。'));
    });
  } finally {
    db.close();
  }
}
