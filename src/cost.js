/**
 * 造价估算:只读用户填的 cost-rules.json,不预设单价、工日或损耗率。
 * 长度按模型几何量得,是近似值,不代替翻样和合同工程量。
 */

export function toNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

export function normalizeUnit(unit) {
  const text = String(unit || '').trim().toLowerCase();
  if (text === 'm' || text === '米' || text === '延米') return 'm';
  return '个';
}

export function lookupCostRule(rules, detail) {
  if (!rules || !detail) return null;
  const pipeRule = rules.pipes?.[detail.key];
  if (pipeRule && typeof pipeRule === 'object') {
    return { rule: pipeRule, scope: '这根构件单独设置', level: 'pipe' };
  }
  const typeKey = rules.types?.[detail.type] ? detail.type : '其他';
  const typeRule = rules.types?.[typeKey];
  if (typeRule && typeof typeRule === 'object') {
    return { rule: typeRule, scope: `按类型「${typeKey}」`, level: 'type' };
  }
  return null;
}

export function quantityFor(detail, rule) {
  const unit = normalizeUnit(rule?.unit);
  if (unit === 'm') {
    return Number.isFinite(detail?.length) && detail.length > 0 ? detail.length : null;
  }
  return 1;
}

export function estimateBase(detail, rule) {
  const unit = normalizeUnit(rule?.unit);
  const quantity = quantityFor(detail, rule);
  const unitPrice = toNumber(rule?.unitPrice);
  const missing = [];
  if (quantity === null) missing.push('长度');
  if (unitPrice === null) missing.push('综合单价');
  const total = quantity !== null && unitPrice !== null ? quantity * unitPrice : null;
  return { unit, quantity, unitPrice, total, missing };
}

export function estimateRework(detail, rule, { delayDays = null, dailyLoss = null } = {}) {
  const base = estimateBase(detail, rule);
  const quantity = base.quantity;
  const demolitionLabor = toNumber(rule?.demolitionLabor);
  const reinstallLabor = toNumber(rule?.reinstallLabor);
  const laborRate = toNumber(rule?.laborRate);
  const lossPercent = toNumber(rule?.materialLossPercent);

  const items = [];
  const missing = [];

  const laborItem = (key, label, perUnit) => {
    const lacks = [];
    if (quantity === null) lacks.push('构件数量');
    if (perUnit === null) lacks.push(label === '拆除人工' ? '拆除工日' : '重新安装工日');
    if (laborRate === null) lacks.push('人工单价');
    const value = quantity !== null && perUnit !== null && laborRate !== null
      ? quantity * perUnit * laborRate
      : null;
    items.push({
      key,
      label,
      value,
      formula: value !== null
        ? `${formatQuantity(quantity, base.unit)} × ${perUnit} 工日 × ${laborRate} 元/工日 = ${formatMoney(value)}`
        : '',
      missing: lacks,
    });
    missing.push(...lacks);
  };

  laborItem('demolition', '拆除人工', demolitionLabor);
  laborItem('reinstall', '重新安装人工', reinstallLabor);

  const lossLacks = [];
  if (base.total === null) lossLacks.push(base.missing.includes('综合单价') ? '综合单价' : '估算造价');
  if (lossPercent === null) lossLacks.push('材料损耗率');
  const lossValue = base.total !== null && lossPercent !== null
    ? base.total * (lossPercent / 100)
    : null;
  items.push({
    key: 'loss',
    label: '材料损耗',
    value: lossValue,
    formula: lossValue !== null
      ? `${formatMoney(base.total)} × ${lossPercent}% = ${formatMoney(lossValue)}`
      : '',
    missing: lossLacks,
  });
  missing.push(...lossLacks);

  const delay = toNumber(delayDays);
  const lossPerDay = toNumber(dailyLoss);
  let delayItem = null;
  if (delay !== null || lossPerDay !== null) {
    const lacks = [];
    if (delay === null) lacks.push('耽误天数');
    if (lossPerDay === null) lacks.push('每天损失');
    const value = delay !== null && lossPerDay !== null ? delay * lossPerDay : null;
    delayItem = {
      key: 'delay',
      label: '工期延误',
      value,
      formula: value !== null
        ? `${delay} 天 × ${formatMoney(lossPerDay)}/天 = ${formatMoney(value)}`
        : '',
      missing: lacks,
    };
    items.push(delayItem);
    missing.push(...lacks);
  }

  const available = items.filter((item) => item.value !== null);
  const total = available.length
    ? available.reduce((sum, item) => sum + item.value, 0)
    : null;

  return {
    ...base,
    items,
    delayItem,
    total,
    availableCount: available.length,
    missing: Array.from(new Set(missing)),
  };
}

export function formatMoney(value) {
  if (!Number.isFinite(value)) return '';
  return `¥${new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}`;
}

export function formatQuantity(value, unit) {
  if (!Number.isFinite(value)) return '';
  if (normalizeUnit(unit) === '个') return `${value} 个`;
  return `${new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} m`;
}
