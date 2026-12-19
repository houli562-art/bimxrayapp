/**
 * 导入模型后的 AI 分析：只把模型属性和本地体检摘要发到用户自己配置的 AI 接口。
 * 不发送照片、签字、交底记录；AI 没看三维几何，也不能凭空补管径、标高。
 */

import { buildModelHealth } from './model-health.js';
import { chatCompletion } from './chat.js';

export const MODEL_ANALYSIS_PROMPT = [
  '你是《透视筑检》里的模型分析助手，帮造价和现场人员看导入的 BIM 模型资料。',
  '只根据用户消息里给出的模型属性摘要和本地体检结果回答，不要用常识补数据。',
  '规则：',
  '1. 资料里没有的管径、标高、走向、材质、系统、单价等写“资料里没有”，不要编造。',
  '2. 你没有看过三维几何，只能分析给出的属性和体检摘要，不要说“我看到模型形状”。',
  '3. 用大白话分点回答，先说结论，再说需要人工复核的地方，控制在 350 字以内。',
  '4. AI 分析不能代替精细建模、图纸、规范和现场核对；不要声称安装合格。',
].join('\n');

const MAX_RECORD_LINES = 80;

function numberText(value, unit = 'm') {
  if (!Number.isFinite(value)) return '';
  const rounded = Math.abs(value) >= 100 ? value.toFixed(1) : value.toFixed(2);
  return `${rounded} ${unit}`;
}

function countBy(records, pick, limit = 0) {
  const map = new Map();
  for (const record of records) {
    const key = pick(record) || '资料里没有';
    map.set(key, (map.get(key) || 0) + 1);
  }
  const entries = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  return (limit > 0 ? entries.slice(0, limit) : entries)
    .map(([name, count]) => `${name} ${count}`)
    .join('、');
}

function recordLine(record, index) {
  const parts = [
    `${index + 1}. 名称：${record?.name || '资料里没有'}`,
    `系统：${record?.system || '资料里没有'}`,
    `类型：${record?.type || '资料里没有'}`,
  ];
  if (Number.isFinite(record?.diameter)) {
    parts.push(`管径：${numberText(record.diameter)}`);
  } else if (Number.isFinite(record?.width) && Number.isFinite(record?.height)) {
    parts.push(`截面：${numberText(record.width)} × ${numberText(record.height)}`);
  } else {
    parts.push('管径/截面：资料里没有');
  }
  parts.push(`标高：${Number.isFinite(record?.elevation) ? numberText(record.elevation) : '资料里没有'}`);
  parts.push(`净高：${Number.isFinite(record?.clearance) ? numberText(record.clearance) : '资料里没有'}`);
  parts.push(`材质：${record?.material || '资料里没有'}`);
  if (typeof record?.ifcType === 'string' && record.ifcType) parts.push(`IFC类型：${record.ifcType}`);
  if (Array.isArray(record?.conflicts) && record.conflicts.length) parts.push('资料冲突：有');
  return parts.join('｜');
}

/**
 * 把模型数据整理成一段纯文字摘要，供 AI 分析，也方便测试。
 */
export function buildModelSummary({ fileName = '', modelInfo = null, records = [], threshold = 2.2 } = {}) {
  const list = Array.isArray(records) ? records : [];
  const report = buildModelHealth(list, threshold);
  const lines = [];
  const floors = Array.isArray(modelInfo?.floors) ? modelInfo.floors : [];

  lines.push('【模型信息】');
  lines.push(`文件名：${fileName || modelInfo?.fileName || '资料里没有'}`);
  lines.push(`构件总数：${Number.isFinite(modelInfo?.elementCount) ? modelInfo.elementCount : list.length}`);
  lines.push(`机电构件数：${Number.isFinite(modelInfo?.mepCount) ? modelInfo.mepCount : list.length}`);
  lines.push(`识别到的楼层标高：${floors.length ? floors.map((value) => `${Number(value).toFixed(2)} m`).join('、') : '资料里没有'}`);
  lines.push(`低净高报警线：${Number(threshold).toFixed(2)} m`);

  lines.push('');
  lines.push('【构件统计】');
  if (!list.length) {
    lines.push('没有识别到机电构件（可能没有属性表，或模型节点没有 role）。');
  } else {
    lines.push(`按系统：${countBy(list, (record) => record.system)}`);
    lines.push(`按类型：${countBy(list, (record) => record.type)}`);
    lines.push(`按名称统计（前 10 个）：${countBy(list, (record) => record.name, 10)}`);
  }

  lines.push('');
  lines.push('【本地规则体检结果】');
  lines.push(`命名问题：${report.naming.count} 个`);
  for (const item of report.naming.items.slice(0, 8)) {
    lines.push(`- ${item.record?.name || '未命名'}：${item.issues.join('、')}`);
  }
  const noFloor = floors.length === 0;
  lines.push(`缺失属性：${report.missing.itemCount} 个构件，共 ${report.missing.count} 项`);
  const byField = Object.entries(report.missing.byField || {});
  if (byField.length) lines.push(`- 缺失统计：${byField.map(([field, count]) => `${field} ${count}`).join('、')}`);
  for (const item of report.missing.items.slice(0, 8)) {
    lines.push(`- ${item.record?.name || '未命名'}：缺 ${item.fields.join('、')}`);
  }
  lines.push(`低净高：${noFloor ? '模型没有楼板标高，净高算不出来' : `${report.lowClearance.count} 处`}`);
  if (!noFloor) {
    for (const item of report.lowClearance.items.slice(0, 8)) {
      lines.push(`- ${item.record?.name || '未命名'}：净高 ${numberText(item.clearance)}`);
    }
  }
  lines.push('疑似碰撞：导入模型这次没有做碰撞检查。');

  if (list.length) {
    lines.push('');
    lines.push(`【构件明细】共 ${list.length} 个，下面最多列 ${MAX_RECORD_LINES} 个；资料里没有的照实写。`);
    for (const [index, record] of list.slice(0, MAX_RECORD_LINES).entries()) {
      lines.push(recordLine(record, index));
    }
    if (list.length > MAX_RECORD_LINES) {
      lines.push(`（还有 ${list.length - MAX_RECORD_LINES} 个构件没有列出）`);
    }
  }
  return lines.join('\n');
}

export function buildModelAnalysisMessages(options) {
  return [
    { role: 'system', content: MODEL_ANALYSIS_PROMPT },
    { role: 'user', content: buildModelSummary(options) },
  ];
}

export async function analyzeImportedModel({ config, fileName, modelInfo, records, threshold }) {
  return chatCompletion({
    config,
    messages: buildModelAnalysisMessages({ fileName, modelInfo, records, threshold }),
    timeout: 60000,
  });
}
