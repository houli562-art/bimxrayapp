/**
 * 位置相关：手机浏览器定位、坐标换算、高德 MCP 逆地理编码、按位置匹配本机模型库。
 * 只用用户自己填在本机的 MCP 地址；不写死 Key，不发请求到本项目服务器。
 * 位置匹配只是示意，有误差，不能当施工放线依据。
 */

export const DEFAULT_MATCH_RADIUS = 200;

const PI = Math.PI;
const AXIS = 6378245.0;
const EE = 0.00669342162296594323;

function outOfChina(lng, lat) {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271;
}

function transformLat(lng, lat) {
  let value = -100 + 2 * lng + 3 * lat + 0.2 * lat * lat + 0.1 * lng * lat + 0.2 * Math.sqrt(Math.abs(lng));
  value += ((20 * Math.sin(6 * lng * PI) + 20 * Math.sin(2 * lng * PI)) * 2) / 3;
  value += ((20 * Math.sin(lat * PI) + 40 * Math.sin((lat / 3) * PI)) * 2) / 3;
  value += ((160 * Math.sin((lat / 12) * PI) + 320 * Math.sin((lat * PI) / 30)) * 2) / 3;
  return value;
}

function transformLng(lng, lat) {
  let value = 300 + lng + 2 * lat + 0.1 * lng * lng + 0.1 * lng * lat + 0.1 * Math.sqrt(Math.abs(lng));
  value += ((20 * Math.sin(6 * lng * PI) + 20 * Math.sin(2 * lng * PI)) * 2) / 3;
  value += ((20 * Math.sin(lng * PI) + 40 * Math.sin((lng / 3) * PI)) * 2) / 3;
  value += ((150 * Math.sin((lng / 12) * PI) + 300 * Math.sin((lng / 30) * PI)) * 2) / 3;
  return value;
}

/** 手机定位一般是 WGS-84，高德用 GCJ-02；在国内做一次换算，国外原样返回。 */
export function wgs84ToGcj02(lng, lat) {
  const x = Number(lng);
  const y = Number(lat);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { lng: x, lat: y };
  if (outOfChina(x, y)) return { lng: x, lat: y };
  let dLat = transformLat(x - 105, y - 35);
  let dLng = transformLng(x - 105, y - 35);
  const radLat = (y / 180) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180) / (((AXIS * (1 - EE)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180) / ((AXIS / sqrtMagic) * Math.cos(radLat) * PI);
  return { lng: x + dLng, lat: y + dLat };
}

export function distanceMeters(a, b) {
  const lat1 = Number(a?.lat);
  const lng1 = Number(a?.lng);
  const lat2 = Number(b?.lat);
  const lng2 = Number(b?.lng);
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return Infinity;
  const toRad = (value) => (value * PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(meters) {
  if (!Number.isFinite(meters)) return '资料里没有';
  if (meters < 1000) return `约 ${Math.round(meters)} 米`;
  return `约 ${(meters / 1000).toFixed(1)} 公里`;
}

export function getBrowserPosition(timeout = 12000) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('这台设备或浏览器不支持定位。'));
      return;
    }
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      reject(new Error('当前页面不是 HTTPS，浏览器不允许定位。要用 https 地址打开。'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = position.coords;
        resolve({
          lat: coords.latitude,
          lng: coords.longitude,
          accuracy: Number.isFinite(coords.accuracy) ? coords.accuracy : null,
        });
      },
      (error) => {
        const code = error?.code;
        if (code === 1) reject(new Error('没有拿到定位权限。请在浏览器里允许定位后再点一次。'));
        else if (code === 2) reject(new Error('现在读不到位置。到空旷一点的地方或打开手机定位后再试。'));
        else if (code === 3) reject(new Error('定位超时了。稍后再点一次。'));
        else reject(new Error(error?.message || '读不到当前位置。'));
      },
      { enableHighAccuracy: true, timeout, maximumAge: 60000 },
    );
  });
}

function mcpUrlAndToken(mcpConfig) {
  const raw = String(mcpConfig?.endpoint || '').trim();
  if (!raw) throw new Error('还没配置高德 MCP：到「设置 → AI 助手 → MCP 配置」填服务器地址。');
  if (!/^https?:\/\//i.test(raw)) {
    throw new Error('MCP 服务器地址要以 http:// 或 https:// 开头。');
  }
  let url;
  try {
    url = new URL(raw);
  } catch (error) {
    throw new Error('MCP 服务器地址格式不对。');
  }
  const token = String(mcpConfig?.token || '').trim();
  let headerToken = '';
  if (token) {
    if (/amap\.com$/i.test(url.hostname) && !url.searchParams.get('key')) {
      // 高德 MCP 把 Key 放在地址的 key 参数里
      url.searchParams.set('key', token);
    } else if (!url.searchParams.get('key')) {
      headerToken = token;
    }
  }
  return { url: url.toString(), headerToken };
}

function parseSseMessage(buffer, requestId) {
  const match = /\r?\n\r?\n/.exec(buffer);
  if (!match) return null;
  const raw = buffer.slice(0, match.index);
  const rest = buffer.slice(match.index + match[0].length);
  const data = raw
    .split(/\r?\n/)
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trimStart())
    .join('\n');
  if (!data || data === '[DONE]') return { rest, message: null };
  try {
    const message = JSON.parse(data);
    if (message && message.id === requestId) return { rest, message };
    return { rest, message: null };
  } catch (error) {
    return { rest, message: null };
  }
}

async function readMcpPayload(response, requestId) {
  const contentType = String(response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/event-stream')) {
    const reader = response.body?.getReader?.();
    if (!reader) throw new Error('MCP 服务返回了读不懂的内容。');
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        for (;;) {
          const parsed = parseSseMessage(buffer, requestId);
          if (!parsed) break;
          buffer = parsed.rest;
          if (parsed.message) {
            await reader.cancel().catch(() => {});
            return parsed.message;
          }
        }
      }
    } catch (error) {
      if (error?.name === 'AbortError') throw error;
      throw new Error('MCP 服务传到一半断开了。');
    }
    throw new Error('MCP 服务没有返回结果。');
  }
  let text = '';
  try {
    text = await response.text();
  } catch (error) {
    throw new Error('MCP 服务的返回内容读不出来。');
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error('MCP 服务返回的不是 JSON，检查地址是不是以 /mcp 结尾。');
  }
  if (Array.isArray(data)) {
    return data.find((item) => item && item.id === requestId) || data[0] || null;
  }
  return data;
}

function httpErrorForStatus(status) {
  if (status === 400) return 'MCP 请求被拒绝（HTTP 400）。检查 MCP 地址是不是高德的 /mcp 地址。';
  if (status === 401 || status === 403) {
    return '高德 MCP 的 Key 不对或没有权限（HTTP ' + status + '）。检查 Key，并确认高德创建应用时选的是「Web 服务」。';
  }
  if (status === 404) return 'MCP 地址不对（HTTP 404）。高德地址一般是 https://mcp.amap.com/mcp?key=…';
  if (status === 429) return '高德免费额度用完或请求太频繁（HTTP 429）。稍后再试。';
  if (status >= 500) return `高德 MCP 暂时不可用（HTTP ${status}）。稍后再试。`;
  return `高德 MCP 返回 HTTP ${status}。`;
}

async function mcpPost(url, headerToken, body, sessionId, signal) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };
  if (sessionId) headers['Mcp-Session-Id'] = sessionId;
  if (headerToken) headers.Authorization = `Bearer ${headerToken}`;
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('高德 MCP 20 秒没回话，可能没网或太慢。');
    throw new Error('连不上高德 MCP：可能没网，或服务器地址填错（高德一般是 https://mcp.amap.com/mcp?key=…）。');
  }
  const nextSession = response.headers.get('mcp-session-id') || sessionId || '';
  if (!response.ok) {
    if (body?.id == null) return { sessionId: nextSession };
    throw new Error(httpErrorForStatus(response.status));
  }
  if (body?.id == null) return { sessionId: nextSession };
  const message = await readMcpPayload(response, body.id);
  if (!message) throw new Error('MCP 服务没有返回结果。');
  if (message.error) {
    throw new Error(message.error.message || 'MCP 服务返回错误。');
  }
  // 高德 MCP 在 Key 无效时也可能返回 HTTP 200 + {"status":"0","info":"INVALID_USER_KEY"}
  if (message.result == null && typeof message.info === 'string' && message.info.trim()) {
    const info = message.info.trim();
    if (/KEY/i.test(info)) {
      throw new Error(`高德 MCP 说 Key 不对或没权限（${info}）。检查 Key，并确认高德创建应用时选的是「Web 服务」。`);
    }
    throw new Error(`高德 MCP 返回错误：${info}`);
  }
  return { message, sessionId: message.id !== undefined ? nextSession : nextSession };
}

async function callMcpTool(mcpConfig, name, args, timeout = 20000) {
  const { url, headerToken } = mcpUrlAndToken(mcpConfig);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const init = await mcpPost(
      url,
      headerToken,
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'bimxray', version: '1.0' },
        },
      },
      '',
      controller.signal,
    );
    const sessionId = init.sessionId;
    await mcpPost(
      url,
      headerToken,
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      sessionId,
      controller.signal,
    );
    const call = await mcpPost(
      url,
      headerToken,
      { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args } },
      sessionId,
      controller.signal,
    );
    return call.message?.result || null;
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('高德 MCP 20 秒没回话，可能没网或太慢。');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function findFormattedAddress(value, depth = 0) {
  if (!value || depth > 6) return '';
  if (typeof value === 'string') return '';
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findFormattedAddress(item, depth + 1);
      if (found) return found;
    }
    return '';
  }
  if (typeof value === 'object') {
    for (const key of ['formatted_address', 'formattedAddress', 'address', 'addressComponent']) {
      const item = value[key];
      if (typeof item === 'string' && item.trim()) return item.trim();
    }
    if (value.addressComponent && typeof value.addressComponent === 'object') {
      const parts = [
        value.addressComponent.province,
        value.addressComponent.city,
        value.addressComponent.district,
        value.addressComponent.township,
        value.addressComponent.streetNumber?.street,
        value.addressComponent.streetNumber?.number,
      ].filter((part) => typeof part === 'string' && part.trim());
      if (parts.length) return parts.join('');
    }
    for (const item of Object.values(value)) {
      const found = findFormattedAddress(item, depth + 1);
      if (found) return found;
    }
  }
  return '';
}

function toolResultText(result) {
  if (!result) return '';
  const content = Array.isArray(result.content) ? result.content : [];
  return content
    .map((item) => (typeof item?.text === 'string' ? item.text : ''))
    .filter(Boolean)
    .join('\n')
    .trim();
}

/** 用高德 MCP 的 maps_regeocode 把经纬度换成地址；失败时抛出给用户看的大白话。 */
export async function reverseGeocodeWithAmapMcp(mcpConfig, point) {
  const lng = Number(point?.lng);
  const lat = Number(point?.lat);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) throw new Error('没有可用的经纬度。');
  const result = await callMcpTool(mcpConfig, 'maps_regeocode', {
    location: `${lng.toFixed(6)},${lat.toFixed(6)}`,
  });
  const text = toolResultText(result);
  if (result?.isError) {
    throw new Error(text ? `高德 MCP 返回错误：${text.slice(0, 120)}` : '高德 MCP 返回错误。');
  }
  let address = '';
  if (text) {
    try {
      address = findFormattedAddress(JSON.parse(text));
    } catch (error) {
      // 有的 MCP 服务直接返回地址文字
      if (!/[{}[\]]/.test(text)) address = text.split('\n')[0].trim();
    }
  }
  if (!address) throw new Error('高德 MCP 没有返回地址，检查 Key 权限（需要 Web 服务）后再试。');
  return { address, raw: text };
}

/** 读当前位置并换算成高德坐标（GCJ-02），再用 MCP 查地址。 */
export async function locateWithAmapMcp(mcpConfig) {
  const raw = await getBrowserPosition();
  const gcj = wgs84ToGcj02(raw.lng, raw.lat);
  const { address } = await reverseGeocodeWithAmapMcp(mcpConfig, gcj);
  return {
    lng: Number(gcj.lng.toFixed(6)),
    lat: Number(gcj.lat.toFixed(6)),
    accuracy: raw.accuracy,
    address,
  };
}

/** 在模型库里找离当前位置最近、且在登记范围内（默认 200 米）的模型。 */
export function matchModelByLocation(models, point, radiusMeters = DEFAULT_MATCH_RADIUS) {
  const list = Array.isArray(models) ? models : [];
  const withLocation = [];
  for (const model of list) {
    const location = model?.location;
    if (!location) continue;
    if (!Number.isFinite(Number(location.lat)) || !Number.isFinite(Number(location.lng))) continue;
    const distance = distanceMeters(point, location);
    if (!Number.isFinite(distance)) continue;
    const radius = Number(location.radiusMeters) > 0 ? Number(location.radiusMeters) : radiusMeters;
    withLocation.push({ model, distance, radius });
  }
  withLocation.sort((left, right) => left.distance - right.distance);
  const nearest = withLocation[0] || null;
  const matched = withLocation.find((item) => item.distance <= item.radius) || null;
  return { match: matched, nearest, withLocationCount: withLocation.length };
}
