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
 * 一根管线当前的状态:取它所有记录里最高的那档。
 */
export function pipeStatusFromRecords(records) {
  let status = PIPE_STATUS.none;
  for (const record of Array.isArray(records) ? records : []) {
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
