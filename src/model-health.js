/**
 * 模型体检:只做命名、低净高、缺失属性三类检查。
 * 不生成管径、标高、材质,也不做碰撞判断。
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
