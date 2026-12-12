/**
 * 交底记录的本地存储(IndexedDB)。
 * 记录只留在这台手机/电脑的浏览器里,是过程证据:
 * 不证明安装合格,也不防篡改。换浏览器或清数据就会没有。
 */

const DB_NAME = 'bimxray-records';
const DB_VERSION = 1;
const STORE_NAME = 'records';

export const PIPE_STATUS = {
  none: '未交底',
  briefed: '已交底',
  confirmed: '已确认',
};

const STATUS_RANK = {
  [PIPE_STATUS.none]: 0,
  [PIPE_STATUS.briefed]: 1,
  [PIPE_STATUS.confirmed]: 2,
};

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('这个浏览器不支持本地记录。'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('pipeKey', 'pipeKey', { unique: false });
        store.createIndex('modelKey', 'modelKey', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('打不开本地记录。'));
  });
}

function makeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * 存一条交底记录。确认人必填;时间由这里自动写,不让页面自己编。
 */
export async function saveRecord({
  modelKey,
  pipeKey,
  pipeCode = '',
  pipeName = '',
  pipeSystem = '',
  status,
  actor,
  note = '',
  photo = '',
  signature = '',
}) {
  const trimmedActor = String(actor || '').trim();
  if (!trimmedActor) throw new Error('请填写确认人姓名。');
  if (!STATUS_RANK.hasOwnProperty(status) || status === PIPE_STATUS.none) {
    throw new Error('记录状态不对。');
  }
  if (!pipeKey) throw new Error('没有选中构件,记录存不了。');

  const now = Date.now();
  const record = {
    id: makeId(),
    modelKey: String(modelKey || 'unknown'),
    pipeKey: String(pipeKey),
    pipeCode: String(pipeCode || ''),
    pipeName: String(pipeName || ''),
    pipeSystem: String(pipeSystem || ''),
    status,
    actor: trimmedActor,
    note: String(note || '').trim(),
    photo: typeof photo === 'string' ? photo : '',
    signature: typeof signature === 'string' ? signature : '',
    createdAt: now,
    createdAtISO: new Date(now).toISOString(),
  };

  const db = await openDatabase();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('记录没存进去。'));
      tx.onabort = () => reject(tx.error || new Error('记录没存进去。'));
    });
  } finally {
    db.close();
  }
  return record;
}

/**
 * 读记录。可按模型、构件过滤;默认按时间从早到晚。
 */
export async function listRecords({ modelKey = null, pipeKey = null } = {}) {
  const db = await openDatabase();
  try {
    const all = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error || new Error('读不到本地记录。'));
    });
    return all
      .filter((item) => (modelKey === null || item.modelKey === modelKey)
        && (pipeKey === null || item.pipeKey === pipeKey))
      .sort((left, right) => (left.createdAt || 0) - (right.createdAt || 0));
  } finally {
    db.close();
  }
}

/**
 * 作废一条记录:原记录保留,标上作废人、原因和时间;状态计算时不再算它。
 * 不直接删除,是为了留下过程痕迹。
 */
export async function voidRecord(id, { actor, reason }) {
  const trimmedActor = String(actor || '').trim();
  const trimmedReason = String(reason || '').trim();
  if (!id) throw new Error('没有找到要作废的记录。');
  if (!trimmedActor) throw new Error('请填写作废人姓名。');
  if (!trimmedReason) throw new Error('请填写作废原因。');

  const db = await openDatabase();
  try {
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error('读不到这条记录。'));
    });
    if (!record) throw new Error('这条记录找不到了，刷新后再试。');
    if (record.voided) return record;

    const now = Date.now();
    const updated = {
      ...record,
      voided: true,
      voidedBy: trimmedActor,
      voidReason: trimmedReason,
      voidedAt: now,
      voidedAtISO: new Date(now).toISOString(),
    };

    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(updated);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('记录没作废。'));
      tx.onabort = () => reject(tx.error || new Error('记录没作废。'));
    });
    return updated;
  } finally {
    db.close();
  }
}

function normalizeImportedRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim();
  const pipeKey = String(raw.pipeKey || '').trim();
  const status = String(raw.status || '');
  const createdAt = Number(raw.createdAt);
  if (!id || !pipeKey || !STATUS_RANK.hasOwnProperty(status) || status === PIPE_STATUS.none) {
    return null;
  }
  if (!Number.isFinite(createdAt)) return null;

  // 只收常见位图的 data URL,避免把别的东西当照片塞进来
  const isImageData = (value) => typeof value === 'string'
    && /^data:image\/(jpeg|png|webp);base64,/i.test(value);
  const photo = isImageData(raw.photo) ? raw.photo : '';
  const signature = isImageData(raw.signature) ? raw.signature : '';

  return {
    id,
    modelKey: String(raw.modelKey || 'unknown'),
    pipeKey,
    pipeCode: String(raw.pipeCode || ''),
    pipeName: String(raw.pipeName || ''),
    pipeSystem: String(raw.pipeSystem || ''),
    status,
    actor: String(raw.actor || '').trim(),
    note: String(raw.note || '').trim(),
    photo,
    signature,
    voided: Boolean(raw.voided),
    voidedBy: String(raw.voidedBy || '').trim(),
    voidReason: String(raw.voidReason || '').trim(),
    voidedAt: Number.isFinite(Number(raw.voidedAt)) ? Number(raw.voidedAt) : 0,
    voidedAtISO: String(raw.voidedAtISO || ''),
    createdAt,
    createdAtISO: String(raw.createdAtISO || new Date(createdAt).toISOString()),
  };
}

/**
 * 从备份文件恢复记录。只加本机没有的 id,不会把作废状态覆盖回去。
 * 返回新增的条数。
 */
export async function importRecords(records) {
  const cleaned = (Array.isArray(records) ? records : [])
    .map(normalizeImportedRecord)
    .filter(Boolean);
  if (!cleaned.length) throw new Error('备份文件里没有能用的记录。');

  const db = await openDatabase();
  try {
    const existing = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).getAllKeys();
      request.onsuccess = () => resolve(new Set(request.result || []));
      request.onerror = () => reject(request.error || new Error('读不到本机记录。'));
    });

    const fresh = cleaned.filter((record) => !existing.has(record.id));
    if (!fresh.length) return 0;

    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      fresh.forEach((record) => store.put(record));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('备份没恢复进去。'));
      tx.onabort = () => reject(tx.error || new Error('备份没恢复进去。'));
    });
    return fresh.length;
  } finally {
    db.close();
  }
}

/**
 * 清空这台设备上的全部交底记录,换模型也不保留。
 */
export async function clearRecords() {
  const db = await openDatabase();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('记录没清掉。'));
      tx.onabort = () => reject(tx.error || new Error('记录没清掉。'));
    });
  } finally {
    db.close();
  }
}

/**
 * 一根管线当前的状态:取它所有没作废的记录里最高的那档。
 */
export function pipeStatusFromRecords(records) {
  let status = PIPE_STATUS.none;
  for (const record of Array.isArray(records) ? records : []) {
    if (record?.voided) continue;
    const rank = STATUS_RANK[record?.status];
    if (rank !== undefined && rank > STATUS_RANK[status]) status = record.status;
  }
  return status;
}

export function formatRecordTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '时间读不出来';
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}
