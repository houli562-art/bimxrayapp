/**
 * 本地关键词问答。
 * 没填 Key 或没网时，从 pet-faq.json 里找最接近的一条，不联网、不花 token。
 * 只做字符和关键词匹配，不是语义理解；找不到就照实说没找到。
 */

const TERMS = [
  'AI',
  'BIM',
  'AR',
  'MCP',
  'API',
  'Key',
  'IFC',
  'GLB',
  '二维码',
  '交底',
  '扫码',
  '剖切',
  'X光',
  '漫游',
  '造价',
  '单价',
  '返工',
  '记录',
  '拍照',
  '签字',
  '语音',
  '朗读',
  '模型',
  '导入',
  '公开样板',
  '教学样板',
  '离线',
  '没网',
  '联网',
  '网络',
  '上网',
  '隐私',
  '数据',
  '桌宠',
  '助手',
  '建模',
  '合同',
  '付款',
  '费用',
  '验收',
  '颜色',
  '管径',
  '标高',
  '净高',
  '碰撞',
  '属性',
  '管线',
  '设置',
  '接口',
  '手机',
  '电脑',
  '图纸',
  '现场',
  '规范',
  '谁做',
  '谁付',
  '红色',
  '关掉',
  '打开',
];

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

function grams(text, size) {
  const chars = Array.from(text);
  const out = new Set();
  for (let index = 0; index <= chars.length - size; index += 1) {
    out.add(chars.slice(index, index + size).join(''));
  }
  return out;
}

function overlap(a, b) {
  let count = 0;
  for (const item of a) {
    if (b.has(item)) count += 1;
  }
  return count;
}

export function extractKeywords(text) {
  const normalized = normalize(text);
  if (!normalized) return [];
  const found = [];
  for (const term of TERMS) {
    if (!normalized.includes(normalize(term))) continue;
    if (!found.some((item) => normalize(item) === normalize(term))) found.push(term);
  }
  found.sort((a, b) => b.length - a.length);
  return found.slice(0, 5);
}

// 太常见的词单独出现时说服力低，避免「AI」两个字就把问题带偏。
const GENERIC_TERMS = new Set(['ai', 'bim', 'api', 'key', 'mcp', 'ar', 'ifc', 'glb']);

function scoreItem(item, normalized, keywords) {
  const question = normalize(item?.question);
  const answer = normalize(item?.answer);
  if (!question) return 0;

  const questionPairs = grams(question, 2);
  const answerPairs = grams(answer, 2);
  const questionTriples = grams(question, 3);
  const answerTriples = grams(answer, 3);
  const userPairs = grams(normalized, 2);
  const userTriples = grams(normalized, 3);

  let score = 0;
  if (normalized.includes(question) || question.includes(normalized)) score += 12;

  for (const keyword of keywords) {
    const needle = normalize(keyword);
    const weight = GENERIC_TERMS.has(needle) ? 1 : 4;
    if (question.includes(needle)) score += weight;
    else if (answer.includes(needle)) score += weight * 0.3;
  }

  score += overlap(userPairs, questionPairs) * 2;
  score += overlap(userPairs, answerPairs) * 0.35;
  score += overlap(userTriples, questionTriples) * 3;
  score += overlap(userTriples, answerTriples) * 0.5;
  return score;
}

function sharedKeywords(normalized, question) {
  const userPairs = grams(normalized, 2);
  const questionPairs = grams(normalize(question), 2);
  const shared = [];
  for (const pair of userPairs) {
    if (questionPairs.has(pair) && !shared.includes(pair)) shared.push(pair);
  }
  return shared.slice(0, 3);
}

export function answerFromFaq(items, text) {
  const normalized = normalize(text);
  const keywords = extractKeywords(text);
  const list = Array.isArray(items) ? items : [];
  if (!normalized || !list.length) {
    return { item: null, keywords, related: [] };
  }

  const ranked = list
    .map((item) => ({ item, score: scoreItem(item, normalized, keywords) }))
    .sort((a, b) => b.score - a.score);

  const best = ranked[0];
  if (!best || best.score < 4) {
    return {
      item: null,
      keywords,
      related: ranked.filter((entry) => entry.score > 0).slice(0, 3).map((entry) => entry.item),
    };
  }

  const displayKeywords = keywords.length ? keywords : sharedKeywords(normalized, best.item.question);
  return {
    item: best.item,
    keywords: displayKeywords,
    related: ranked
      .slice(1)
      .filter((entry) => entry.score > 0)
      .slice(0, 2)
      .map((entry) => entry.item),
  };
}
