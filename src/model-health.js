/**
 * 模型体检:命名、低净高、缺失属性,以及不同系统管线之间的疑似碰撞。
 * 碰撞只比轴对齐包围盒,是粗算;不生成管径、标高、材质。
 */

export const DEFAULT_LOW_CLEARANCE = 2.2;

// 当前能识别的系统名;对不上就报“系统名无法识别”,不硬猜
export const KNOWN_SYSTEMS = ['给水', '排水', '暖通', '消防', '电气'];

function isNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function namingIssues(record) {
  const issues = [];
  const name = typeof record.name === 'string' ? record.name.trim() : '';
  const system = typeof record.system === 'string' ? record.system.trim() : '';
  const type = typeof record.type === 'string' ? record.type.trim() : '';

  if (!name) issues.push('缺少名称');
  if (!system) issues.push('缺少系统');
  else if (!KNOWN_SYSTEMS.includes(system)) issues.push(`系统名无法识别:${system}`);
  if (!type || type === '其他') issues.push('类型无法识别');

  return issues;
}

function missingFields(record) {
  const missing = [];

  // 圆管才要求管径;矩形风管看截面尺寸;阀门、接线盒、管件不强行要管径
  if (record.type === '圆管' && !isNumber(record.diameter)) missing.push('管径');
  if (
    record.type === '矩形风管'
    && (!isNumber(record.width) || !isNumber(record.height))
  ) {
    missing.push('截面尺寸');
  }
  if (!isNumber(record.elevation)) missing.push('标高');
  if (!record.material) missing.push('材质');

  return missing;
}

/**
 * @param {Array<object>} records 每条管线至少包含 name/system/type/elevation/clearance
 * @param {number} threshold 低净高报警线,单位米
 */
export function buildModelHealth(records, threshold = DEFAULT_LOW_CLEARANCE) {
  const rows = Array.isArray(records) ? records : [];
  const limit = isNumber(threshold) ? threshold : DEFAULT_LOW_CLEARANCE;

  const naming = rows
    .map((record) => ({ record, issues: namingIssues(record) }))
    .filter((item) => item.issues.length > 0);

  const lowClearance = rows
    .filter((record) => record.clearanceRelevant !== false)
    .filter((record) => isNumber(record.clearance) && record.clearance < limit)
    .sort((a, b) => a.clearance - b.clearance)
    .map((record) => ({ record, clearance: record.clearance }));

  const missing = rows
    .map((record) => ({ record, fields: missingFields(record) }))
    .filter((item) => item.fields.length > 0);

  const byField = {};
  for (const item of missing) {
    for (const field of item.fields) {
      byField[field] = (byField[field] || 0) + 1;
    }
  }

  const missingCount = missing.reduce((sum, item) => sum + item.fields.length, 0);

  return {
    threshold: limit,
    total: rows.length,
    naming: { count: naming.length, items: naming },
    lowClearance: { count: lowClearance.length, items: lowClearance },
    missing: {
      count: missingCount,
      itemCount: missing.length,
      byField,
      items: missing,
    },
  };
}

/* ---------- 疑似碰撞:轴对齐包围盒粗算 ---------- */

// 两个盒子相距小于这个值也算“贴着”,一并报出来,避免漏掉擦边的情况
export const COLLISION_TOLERANCE = 0.02;

function overlapLength(minA, maxA, minB, maxB, tolerance) {
  return Math.min(maxA, maxB) - Math.max(minA, minB) + tolerance;
}

/**
 * 两个轴对齐盒子是否相交或贴得很近。
 * 返回重叠量、中心点和粗略体积;不相交返回 null。
 */
export function segmentOverlap(a, b, tolerance = COLLISION_TOLERANCE) {
  if (!a?.min || !a?.max || !b?.min || !b?.max) return null;

  const dx = overlapLength(a.min[0], a.max[0], b.min[0], b.max[0], tolerance);
  const dy = overlapLength(a.min[1], a.max[1], b.min[1], b.max[1], tolerance);
  const dz = overlapLength(a.min[2], a.max[2], b.min[2], b.max[2], tolerance);
  if (dx < 0 || dy < 0 || dz < 0) return null;

  return {
    size: [dx, dy, dz],
    volume: Math.max(0, dx) * Math.max(0, dy) * Math.max(0, dz),
    center: [
      (Math.max(a.min[0], b.min[0]) + Math.min(a.max[0], b.max[0])) / 2,
      (Math.max(a.min[1], b.min[1]) + Math.min(a.max[1], b.max[1])) / 2,
      (Math.max(a.min[2], b.min[2]) + Math.min(a.max[2], b.max[2])) / 2,
    ],
  };
}
