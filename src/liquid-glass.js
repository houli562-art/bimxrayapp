/**
 * 液态玻璃(WebGL2 → WebGL1 → CSS 毛玻璃)
 *
 * 思路(按 docs/液态玻璃-学习笔记-给CC.md,参考 naughtyduk/liquidGL 的降级顺序,只借鉴思路):
 * - CSS 负责形:面板位置、圆角、边框、层级;
 * - WebGL 负责光:圆角距离场、边缘折射、慢速光带、左上高光、轻微色散;
 * - 新手机走 WebGL2,老手机退到 WebGL1(同一套着色器逻辑);
 * - 实在没有 WebGL 时,画布不插入,退回 CSS 毛玻璃 + 渐变高光,功能不变;
 * - 所有面板共用一个 30fps 循环,支持减少动效、页面隐藏时暂停。
 *
 * 没有拷贝任何第三方代码,着色器是自己写的。
 */

const UNIFORMS = `
uniform vec2 uResolution;
uniform vec2 uViewport;
uniform vec2 uOrigin;
uniform float uRadius;
uniform float uTime;
uniform float uPhase;
uniform vec3 uEnvTop;
uniform vec3 uEnvBottom;
uniform vec3 uTint;
uniform vec3 uHighlight;
uniform float uOpacity;
uniform vec2 uPointer;
uniform float uPointerStrength;
`;

const SHADER_BODY = `
float sdRoundBox(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

vec3 environment(vec2 uv) {
  vec3 color = mix(uEnvBottom, uEnvTop, clamp(uv.y, 0.0, 1.0));
  float t = uTime * 0.22 + uPhase;

  vec2 lightA = vec2(0.18 + 0.06 * sin(t * 0.7), 0.72 + 0.05 * cos(t * 0.55));
  vec2 lightB = vec2(0.82 + 0.05 * cos(t * 0.45), 0.24 + 0.06 * sin(t * 0.6));
  float glowA = 1.0 - smoothstep(0.0, 0.55, length(uv - lightA));
  float glowB = 1.0 - smoothstep(0.0, 0.45, length(uv - lightB));

  color = mix(color, uHighlight, glowA * 0.08 + glowB * 0.05);
  color += vec3(0.012) * sin((uv.x + uv.y) * 22.0 + t * 1.3);
  return color;
}

void main() {
  vec2 p = (vUv - 0.5) * uResolution;
  vec2 halfSize = max(uResolution * 0.5 - 1.0, vec2(1.0));
  float radius = min(uRadius, min(halfSize.x, halfSize.y));
  float distanceToEdge = sdRoundBox(p, halfSize, radius);

  float mask = 1.0 - smoothstep(-1.5, 0.5, distanceToEdge);
  if (mask <= 0.001) {
    discard;
  }

  float band = min(26.0, min(uResolution.x, uResolution.y) * 0.5);
  float edge = 1.0 - clamp(-distanceToEdge / max(band, 1.0), 0.0, 1.0);
  edge = pow(edge, 1.7);

  vec2 direction = normalize(p + vec2(0.0001));
  float wave = 0.006
    * sin(vUv.y * 18.0 + uTime * 0.9 + uPhase * 4.0)
    * sin(vUv.x * 13.0 - uTime * 0.7);
  vec2 offset = direction * (edge * 0.05 + wave);

  vec2 screenUv = (vUv * uResolution + uOrigin) / max(uViewport, vec2(1.0));
  float chromatic = 0.0012 + edge * 0.0024;
  vec3 color;
  color.r = environment(screenUv + offset * (1.0 + chromatic)).r;
  color.g = environment(screenUv + offset).g;
  color.b = environment(screenUv + offset * (1.0 - chromatic)).b;

  color = mix(color, uTint, 0.2);

  // 一道很慢的斜向光带,像玻璃里流动的液体
  float sheenPosition = 0.5 + 0.32 * sin(uTime * 0.16 + uPhase * 3.0);
  float sheen = exp(-abs((vUv.x * 0.7 + (1.0 - vUv.y) * 0.3) - sheenPosition) * 6.0);
  color = mix(color, uHighlight, sheen * 0.05);

  vec2 normal = normalize(vec2(p.x / halfSize.x, p.y / halfSize.y) + vec2(0.0001));
  vec3 normal3 = normalize(vec3(normal, 0.9));
  vec3 lightDirection = normalize(vec3(-0.55, 0.75, 0.6));
  float specular = pow(max(dot(normal3, lightDirection), 0.0), 14.0) * edge;
  float shade = pow(max(dot(normal3, -lightDirection), 0.0), 8.0) * edge;
  color += uHighlight * specular * 0.32;
  color -= vec3(0.030) * shade;

  // 上下厚度:上沿亮、下沿暗,玻璃才像有实体
  float topBand = 1.0 - smoothstep(0.0, 6.0, vUv.y * uResolution.y);
  float bottomBand = 1.0 - smoothstep(0.0, 10.0, (1.0 - vUv.y) * uResolution.y);
  color += uHighlight * topBand * edge * 0.16;
  color -= vec3(0.045) * bottomBand * edge;

  float rim = smoothstep(-2.0, 0.0, distanceToEdge) * (1.0 - smoothstep(0.0, 2.0, distanceToEdge));
  color = mix(color, uHighlight, rim * 0.16);

  float pointerGlow = exp(-length((vUv - uPointer) * vec2(1.0, 1.4)) * 11.0) * uPointerStrength;
  color += uHighlight * pointerGlow * 0.12;

  __OUTPUT__
}
`;

const VERTEX_300 = `#version 300 es
in vec2 aPosition;
out vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT_300 = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 outColor;
${UNIFORMS}
${SHADER_BODY.replace('__OUTPUT__', 'outColor = vec4(color, mask * uOpacity);')}
`;

const VERTEX_100 = `attribute vec2 aPosition;
varying vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAGMENT_100 = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vUv;
${UNIFORMS}
${SHADER_BODY.replace('__OUTPUT__', 'gl_FragColor = vec4(color, mask * uOpacity);')}
`;

const instances = [];
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion = motionQuery.matches;
let running = false;
let rafId = 0;
let lastFrame = 0;

const forcedEngine = (() => {
  try {
    return new URLSearchParams(window.location.search).get('glass');
  } catch (error) {
    return null;
  }
})();

function parseRgb(value, fallback) {
  const parts = String(value || '')
    .split(',')
    .map((part) => Number.parseFloat(part.trim()));

  if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) {
    return fallback;
  }

  return parts.map((part) => Math.min(255, Math.max(0, part)) / 255);
}

function parseNumber(value, fallback) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) || '着色器编译失败';
    gl.deleteShader(shader);
    throw new Error(message);
  }

  return shader;
}

function createProgram(gl, vertexSource, fragmentSource) {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program) || '着色器链接失败';
    gl.deleteProgram(program);
    throw new Error(message);
  }

  return program;
}

function createContext(element) {
  const attributes = {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    powerPreference: 'low-power',
  };

  const candidates =
    forcedEngine === 'webgl1'
      ? ['webgl']
      : forcedEngine === 'webgl2'
        ? ['webgl2']
        : ['webgl2', 'webgl'];

  for (const type of candidates) {
    const canvas = document.createElement('canvas');
    canvas.className = 'liquid-glass-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const gl = canvas.getContext(type, attributes);
    if (!gl) {
      continue;
    }

    try {
      const program =
        type === 'webgl2'
          ? createProgram(gl, VERTEX_300, FRAGMENT_300)
          : createProgram(gl, VERTEX_100, FRAGMENT_100);

      return { canvas, gl, program, engine: type === 'webgl2' ? 'webgl2' : 'webgl1' };
    } catch (error) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      // 继续尝试下一种上下文
    }
  }

  return null;
}

function createGlass(element, app) {
  const style = getComputedStyle(element);
  const context = createContext(element);

  if (!context) {
    element.classList.remove('has-liquid-glass');
    return null;
  }

  const { canvas, gl, program, engine } = context;
  element.insertBefore(canvas, element.firstChild);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );

  const positionLocation = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(positionLocation);
  gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

  const uniforms = {};
  for (const name of [
    'uResolution',
    'uViewport',
    'uOrigin',
    'uRadius',
    'uTime',
    'uPhase',
    'uEnvTop',
    'uEnvBottom',
    'uTint',
    'uHighlight',
    'uOpacity',
    'uPointer',
    'uPointerStrength',
  ]) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }

  const envTop = parseRgb(style.getPropertyValue('--glass-env-top-rgb'), [1, 1, 1]);
  const envBottom = parseRgb(style.getPropertyValue('--glass-env-bottom-rgb'), [0.88, 0.9, 0.92]);
  const tint = parseRgb(style.getPropertyValue('--glass-tint-rgb'), [1, 1, 1]);
  const highlight = parseRgb(style.getPropertyValue('--glass-highlight-rgb'), [1, 1, 1]);
  const opacity = parseNumber(style.getPropertyValue('--glass-optics-opacity'), 0.5);

  const instance = {
    element,
    canvas,
    gl,
    program,
    engine,
    uniforms,
    width: 1,
    height: 1,
    radius: 0,
    originX: 0,
    originY: 0,
    viewportWidth: 1,
    viewportHeight: 1,
    phase: 0,
    pointerX: 0.5,
    pointerY: 0.5,
    pointerTarget: 0,
    pointerStrength: 0,
    visible: true,
    dead: false,
    colors: { envTop, envBottom, tint, highlight, opacity },

    readColors() {
      const current = getComputedStyle(this.element);
      this.colors.envTop = parseRgb(current.getPropertyValue('--glass-env-top-rgb'), this.colors.envTop);
      this.colors.envBottom = parseRgb(current.getPropertyValue('--glass-env-bottom-rgb'), this.colors.envBottom);
      this.colors.tint = parseRgb(current.getPropertyValue('--glass-tint-rgb'), this.colors.tint);
      this.colors.highlight = parseRgb(current.getPropertyValue('--glass-highlight-rgb'), this.colors.highlight);
      this.colors.opacity = parseNumber(current.getPropertyValue('--glass-optics-opacity'), this.colors.opacity);
    },

    resize() {
      if (this.dead) return;
      const rect = this.element.getBoundingClientRect();
      const appRect = app.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

      this.width = Math.max(1, rect.width);
      this.height = Math.max(1, rect.height);
      this.canvas.width = Math.max(1, Math.round(rect.width * dpr));
      this.canvas.height = Math.max(1, Math.round(rect.height * dpr));
      this.radius = parseFloat(getComputedStyle(this.element).borderTopLeftRadius) || 0;
      this.originX = rect.left - appRect.left;
      this.originY = rect.top - appRect.top;
      this.viewportWidth = Math.max(1, appRect.width);
      this.viewportHeight = Math.max(1, appRect.height);
      this.phase = (this.originX + this.originY) * 0.001;

      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    },

    render(time) {
      if (this.dead) return;
      const { gl, uniforms } = this;
      this.pointerStrength += (this.pointerTarget - this.pointerStrength) * 0.14;
      if (this.pointerTarget === 0 && this.pointerStrength < 0.001) {
        this.pointerStrength = 0;
      }

      gl.useProgram(this.program);
      gl.uniform2f(uniforms.uResolution, this.width, this.height);
      gl.uniform2f(uniforms.uViewport, this.viewportWidth, this.viewportHeight);
      gl.uniform2f(uniforms.uOrigin, this.originX, this.originY);
      gl.uniform1f(uniforms.uRadius, this.radius);
      gl.uniform1f(uniforms.uTime, reducedMotion ? 0 : time);
      gl.uniform1f(uniforms.uPhase, this.phase);
      gl.uniform3f(uniforms.uEnvTop, ...this.colors.envTop);
      gl.uniform3f(uniforms.uEnvBottom, ...this.colors.envBottom);
      gl.uniform3f(uniforms.uTint, ...this.colors.tint);
      gl.uniform3f(uniforms.uHighlight, ...this.colors.highlight);
      gl.uniform1f(uniforms.uOpacity, this.colors.opacity);
      gl.uniform2f(uniforms.uPointer, this.pointerX, this.pointerY);
      gl.uniform1f(uniforms.uPointerStrength, this.pointerStrength);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    setPointer(clientX, clientY) {
      const rect = this.element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.pointerX = (clientX - rect.left) / rect.width;
      this.pointerY = 1 - (clientY - rect.top) / rect.height;
      this.pointerTarget = 1;
    },

    clearPointer() {
      this.pointerTarget = 0;
    },
  };

  // 指针经过时,玻璃上有一点跟着走的高光,像 iOS 的液态玻璃
  element.addEventListener('pointermove', (event) => {
    instance.setPointer(event.clientX, event.clientY);
  });
  element.addEventListener('pointerdown', (event) => {
    instance.setPointer(event.clientX, event.clientY);
  });
  element.addEventListener('pointerup', () => instance.clearPointer());
  element.addEventListener('pointercancel', () => instance.clearPointer());
  element.addEventListener('pointerleave', () => instance.clearPointer());

  const resizeObserver = new ResizeObserver(() => {
    instance.resize();
    if (reducedMotion) instance.render(0);
  });
  resizeObserver.observe(element);
  resizeObserver.observe(app);

  const intersectionObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      instance.visible = entry.isIntersecting;
    }
  });
  intersectionObserver.observe(element);

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    instance.dead = true;
    canvas.remove();
    element.classList.remove('has-liquid-glass');
  });

  instance.resize();
  element.classList.add('has-liquid-glass');
  return instance;
}

function frame(now) {
  if (!running) return;

  if (now - lastFrame >= 1000 / 30) {
    const time = now / 1000;
    for (const instance of instances) {
      if (instance.visible && !instance.dead) {
        instance.render(time);
      }
    }
    lastFrame = now;
  }

  rafId = requestAnimationFrame(frame);
}

function startLoop() {
  if (running || reducedMotion || instances.length === 0) return;
  running = true;
  lastFrame = 0;
  rafId = requestAnimationFrame(frame);
}

function stopLoop() {
  running = false;
  cancelAnimationFrame(rafId);
}

function syncMotionPreference() {
  reducedMotion = motionQuery.matches;
  if (reducedMotion) {
    stopLoop();
    for (const instance of instances) {
      if (!instance.dead) instance.render(0);
    }
  } else {
    startLoop();
  }
}

if (typeof motionQuery.addEventListener === 'function') {
  motionQuery.addEventListener('change', syncMotionPreference);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopLoop();
  } else {
    startLoop();
  }
});

export function refreshLiquidGlassTheme() {
  const time = reducedMotion ? 0 : performance.now() / 1000;
  for (const instance of instances) {
    if (instance.dead) continue;
    instance.readColors();
    // 立即重画一次,换主题时不用等下一帧
    instance.render(time);
  }
}

export function initLiquidGlass(root = document) {
  const app = root.querySelector('.app') || document.documentElement;
  const elements = Array.from(root.querySelectorAll('[data-liquid-glass]'));
  let count = 0;
  let engine = 'none';

  for (const element of elements) {
    try {
      const instance = createGlass(element, app);
      if (instance) {
        instances.push(instance);
        engine = instance.engine;
        count += 1;
      }
    } catch (error) {
      element.classList.remove('has-liquid-glass');
    }
  }

  document.documentElement.dataset.liquidGlass = String(count);
  document.documentElement.dataset.liquidEngine = engine;

  if (count > 0) {
    if (reducedMotion) {
      for (const instance of instances) {
        instance.render(0);
      }
    } else {
      startLoop();
    }
  }

  return count;
}
