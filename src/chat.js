/**
 * AI 助手接口层。
 * 只调用用户自己填的 OpenAI 兼容接口；Key 只存本机 localStorage，
 * 不写进代码、仓库或构建产物。没填 Key 时不做任何请求。
 */

const CONFIG_KEY = 'bimxray-ai-config';

function normalizeSection(raw, fields) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const next = {};
  for (const field of fields) {
    next[field] = typeof data[field] === 'string' ? data[field].trim() : '';
  }
  return next;
}

function normalizeConfig(raw) {
  const data = raw && typeof raw === 'object' ? raw : {};
  return {
    enabled: data.enabled === true,
    endpoint: typeof data.endpoint === 'string' ? data.endpoint.trim() : '',
    model: typeof data.model === 'string' ? data.model.trim() : '',
    key: typeof data.key === 'string' ? data.key.trim() : '',
    voice: normalizeSection(data.voice, ['endpoint', 'model', 'key', 'voice']),
    embedding: normalizeSection(data.embedding, ['endpoint', 'model', 'key']),
    mcp: normalizeSection(data.mcp, ['endpoint', 'token']),
  };
}

export function readAiConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return normalizeConfig(null);
    return normalizeConfig(JSON.parse(raw));
  } catch (error) {
    return normalizeConfig(null);
  }
}

export function saveAiConfig(config) {
  const next = normalizeConfig(config);
  localStorage.setItem(CONFIG_KEY, JSON.stringify(next));
  return next;
}

export function isAiConfigured(config) {
  return Boolean(config?.enabled && config.endpoint && config.model && config.key);
}

export function buildChatEndpoint(endpoint) {
  const trimmed = String(endpoint || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed;
  if (/\/v1$/i.test(trimmed)) return `${trimmed}/chat/completions`;
  return `${trimmed}/v1/chat/completions`;
}

export function buildModelsEndpoint(endpoint) {
  const trimmed = String(endpoint || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/\/chat\/completions$/i.test(trimmed)) {
    return trimmed.replace(/\/chat\/completions$/i, '/models');
  }
  if (/\/v1$/i.test(trimmed)) return `${trimmed}/models`;
  return `${trimmed}/v1/models`;
}

function errorForStatus(status, detail) {
  const suffix = detail ? `：${String(detail).slice(0, 120)}` : '';
  if (status === 400) return `接口说请求不对（HTTP 400）${suffix}。检查模型名和接口地址。`;
  if (status === 401 || status === 403) return `Key 不对或没有权限（HTTP ${status}）${suffix}。检查 Key 和模型名。`;
  if (status === 404) return '接口地址不对（HTTP 404）。检查地址是不是完整的 /chat/completions。';
  if (status === 429) return '请求太多或额度用完了（HTTP 429）。稍后再试。';
  if (status >= 500) return `接口服务暂时不可用（HTTP ${status}）。稍后再试。`;
  return `接口返回 HTTP ${status}${suffix}。`;
}

async function requestJson(url, { key, timeout }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${key}`,
      },
      signal: controller.signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error(`接口 ${Math.round(timeout / 1000)} 秒没回话，可能太慢或没网。`);
    }
    throw new Error('接口没连上：可能是没网、地址填错，或这个接口不允许网页直接调用（跨域）。');
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    let detail = '';
    try {
      const data = await response.json();
      detail = data?.error?.message || data?.message || '';
    } catch (error) {}
    throw new Error(errorForStatus(response.status, detail));
  }

  try {
    return await response.json();
  } catch (error) {
    throw new Error('接口返回的不是 JSON，检查接口地址。');
  }
}

export async function chatCompletion({ config, messages, timeout = 45000 }) {
  if (!isAiConfigured(config)) throw new Error('还没配置接口。');
  const endpoint = buildChatEndpoint(config.endpoint);
  if (!endpoint) throw new Error('接口地址是空的。');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.key}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.3,
        max_tokens: 800,
        stream: false,
      }),
      signal: controller.signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error(`接口 ${Math.round(timeout / 1000)} 秒没回话，可能太慢或没网。`);
    }
    throw new Error('接口没连上：可能是没网、地址填错，或这个接口不允许网页直接调用（跨域）。');
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    let detail = '';
    try {
      const data = await response.json();
      detail = data?.error?.message || data?.message || '';
    } catch (error) {}
    throw new Error(errorForStatus(response.status, detail));
  }

  let data;
  try {
    data = await response.json();
  } catch (error) {
    throw new Error('接口返回的不是 JSON，检查地址是不是 /chat/completions。');
  }

  const content = data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('接口没有返回回答内容，可能模型名不对或额度用完了。');
  }
  return content.trim();
}

export async function fetchModels({ endpoint, key, timeout = 30000 }) {
  const url = buildModelsEndpoint(endpoint);
  if (!url) throw new Error('先填接口地址。');
  if (!key) throw new Error('先填 API Key。');
  const data = await requestJson(url, { key, timeout });
  const list = Array.isArray(data?.data) ? data.data : Array.isArray(data?.models) ? data.models : [];
  const ids = [];
  for (const item of list) {
    const id = typeof item === 'string' ? item : item?.id || item?.name;
    if (typeof id === 'string' && id.trim() && !ids.includes(id.trim())) ids.push(id.trim());
  }
  if (!ids.length) throw new Error('接口没有返回模型列表。');
  return ids.sort((a, b) => a.localeCompare(b));
}
