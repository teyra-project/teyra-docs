// Procedural WebGL pulsar with dipole filaments and GPU particle flow.
var TeyraPulsar = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
  var stdin_exports = {};
  __export(stdin_exports, {
    createPulsarRenderer: () => createPulsarRenderer
  });
  const vertexSource = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;
  const fragmentSource = `
precision highp float;
uniform vec2 u_resolution;
uniform vec2 u_pointer;
uniform vec2 u_center;
uniform float u_time;
uniform sampler2D u_noise;
varying vec2 v_uv;

mat2 rotate(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c);
}

float axisAngle(float time) {
  return -0.36 + sin(time * 0.65) * 0.14;
}

float noise(vec3 p) {
  vec3 cell = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = cell.xy + vec2(37.0, 17.0) * cell.z + f.xy;
  vec2 n = texture2D(u_noise, (uv + 0.5) / 256.0).rg;
  return mix(n.r, n.g, f.z);
}

float cloudNoise(vec3 p) {
  return noise(p) * 0.68 + noise(p * 2.07 + 18.3) * 0.32;
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

vec3 stars(vec2 uv) {
  vec3 color = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float layer = float(i);
    vec2 p = uv * (108.0 + layer * 74.0);
    vec2 cell = floor(p);
    float seed = hash(cell + layer * 29.4);
    vec2 offset = vec2(hash(cell + 4.8), hash(cell + 11.7));
    float d = length(fract(p) - offset);
    float radius = mix(0.035, 0.12, seed);
    float point = exp(-d * d / (radius * radius));
    float halo = exp(-d * 15.0) * 0.07;
    float twinkle = 0.82 + sin(u_time * 0.35 + seed * 51.0) * 0.18;
    float visible = smoothstep(0.978, 0.999, seed);
    color += mix(vec3(0.55, 0.46, 0.7), vec3(0.8, 0.69, 0.56), seed)
      * (point + halo) * visible * twinkle * (0.58 - layer * 0.16);
  }
  return color;
}

// A low-frequency nebula fills the sky without another render loop.
vec3 nebula(vec2 uv) {
  vec2 sky = (uv - 0.5) * vec2(u_resolution.x / u_resolution.y, 1.0) * 3.5;
  sky = rotate(-0.48) * sky;
  vec3 drift = vec3(sky * 1.25, u_time * 0.012);
  float warp = noise(drift * 0.65 + 7.4);
  float gas = cloudNoise(drift + vec3(warp * 0.8, warp * 0.5, 18.4));
  float dust = noise(drift * 3.4 + vec3(0.0, u_time * 0.015, 11.7));
  float lane = exp(-pow((sky.y + sin(sky.x * 1.5) * 0.32) / 0.9, 2.0));
  float density = smoothstep(0.25, 0.84, gas) * (0.3 + dust * 0.7);
  vec3 tint = mix(vec3(0.14, 0.055, 0.27), vec3(0.24, 0.12, 0.17), smoothstep(0.38, 0.8, dust));
  return tint * density * (0.26 + lane * 0.95);
}

vec3 volume(vec3 p, float time) {
  // Magnetic precession and differential flow give the field spatial depth.
  p.xy = rotate(axisAngle(time) + u_pointer.x * 0.018) * p.xy;
  p.yz = rotate(0.34 + sin(time * 0.65) * 0.19) * p.yz;
  p.xz = rotate(time * 0.58 + u_pointer.y * 0.025) * p.xz;
  p.x -= sin(time * 0.9) * p.y * 0.065;
  p.y *= 0.72;

  float radius = length(p);
  float height = abs(p.y);
  float radial = length(p.xz);
  float n = cloudNoise(p * 4.4 + vec3(0.0, -time * 0.45, time * 0.15));
  float angle = atan(p.z, p.x);

  // Constant dipole flux creates curved, three-dimensional magnetic ribbons.
  float flux = radius * radius * radius / (radial * radial + 0.022);
  float envelope = exp(-pow((flux - 1.08) / 0.69, 2.0));
  envelope *= smoothstep(0.16, 0.36, radius) * (1.0 - smoothstep(1.55, 2.2, radius));
  envelope *= 0.18 + smoothstep(0.05, 0.44, height / max(radius, 0.01)) * 0.82;
  float phase = flux * 14.0 + angle * 1.5 + n * 2.4 - time * 1.1;
  float ribbons = pow(0.5 + 0.5 * sin(phase), 9.0);
  float vapor = pow(max(0.0, n - 0.28), 2.0);
  float circulation = pow(0.5 + 0.5 * sin(angle * 3.0 - time * 2.1 - flux * 3.0), 12.0);
  float field = envelope * (ribbons * 0.18 + vapor * 0.085) * (0.7 + circulation * 2.0);
  float hot = smoothstep(0.61, 0.88, n) * 0.32 + circulation * 0.32;
  vec3 magneticColor = mix(vec3(0.44, 0.16, 0.92), vec3(0.96, 0.56, 0.51), hot);
  vec3 emission = magneticColor * field;

  float wind = exp(-radius * 4.1) * pow(n, 3.0) * 0.21;
  return emission + vec3(0.63, 0.27, 0.92) * wind;
}

void main() {
  vec2 uv = v_uv;
  vec2 p = (uv - u_center) * vec2(u_resolution.x / u_resolution.y, 1.0) * 3.0;
  p -= u_pointer * vec2(0.013, 0.009);
  float distanceToStar = length(p);
  vec3 emission = vec3(0.0);
  float pulse = 0.5 + 0.5 * sin(u_time * 2.6);
  float coreRadius = 0.27 + pulse * 0.014;
  float surfaceDepth = distanceToStar < coreRadius
    ? 3.4 - sqrt(max(0.0, coreRadius * coreRadius - dot(p, p))) : 10.0;

  if (distanceToStar < 3.2) {
    vec3 origin = vec3(p, 3.4);
    const float stepSize = 4.8 / float(STEPS);
    for (int i = 0; i < STEPS; i++) {
      float depth = 1.0 + (float(i) + 0.5) * stepSize;
      if (depth > surfaceDepth) break;
      vec3 point = origin + vec3(0.0, 0.0, -depth);
      emission += volume(point, u_time) * stepSize * 1.7;
    }
  }

  // An opaque, textured hot surface keeps this recognizably a neutron star.
  if (distanceToStar < coreRadius * 1.12) {
    float z = sqrt(max(0.0, coreRadius * coreRadius - dot(p, p)));
    vec3 normal = vec3(p, z) / coreRadius;
    vec3 surface = normal;
    surface.xz = rotate(u_time * 1.1) * surface.xz;
    float grain = cloudNoise(surface * 5.5 + u_time * 0.025);
    grain = grain * 0.82 + noise(surface * 21.0 - u_time * 0.04) * 0.18;
    float cells = 0.35 + grain * 0.38;
    vec3 heat = mix(vec3(0.75, 0.44, 1.0), vec3(2.9, 2.5, 2.6), cells);
    float limb = 0.62 + pow(normal.z, 0.65) * 0.55;
    float hotSpot = pow(max(0.0, dot(normal, normalize(vec3(-0.35, 0.4, 0.8)))), 14.0);
    float surfaceBlend = 1.0 - smoothstep(coreRadius * 0.93, coreRadius * 1.12, distanceToStar);
    emission += (heat * limb + vec3(1.5, 0.82, 0.56) * hotSpot * 0.28) * surfaceBlend;
  }

  // Analytic integration keeps the thin emissions continuous at every quality.
  vec2 jetPoint = rotate(axisAngle(u_time)) * p;
  float jetHeight = abs(jetPoint.y);
  // Bright packets travel outward along both jets, making transport visible.
  float packetPhase = fract(jetHeight * 0.7 - u_time * 0.82);
  float packet = exp(-pow((packetPhase - 0.5) / 0.085, 2.0));
  float jetWidth = (0.018 + jetHeight * 0.031) * (0.82 + packet * 0.72);
  float stream = cloudNoise(vec3(jetPoint.x * 40.0, jetHeight * 5.0 - u_time * 2.3, u_time * 0.2));
  float drift = (stream - 0.5) * jetWidth * 0.5;
  float jetX = jetPoint.x - drift;
  float innerWidth = jetWidth * 0.34;
  float inner = exp(-jetX * jetX / (innerWidth * innerWidth));
  float outer = exp(-jetX * jetX / (jetWidth * jetWidth));
  float mistWidth = jetWidth * 2.6;
  float mist = exp(-jetX * jetX / (mistWidth * mistWidth));
  float jetFade = exp(-jetHeight * 0.58) * (1.0 - smoothstep(2.0, 2.9, jetHeight));
  jetFade *= smoothstep(coreRadius * 0.92, coreRadius * 1.12, distanceToStar);
  float flow = 0.55 + stream * 0.35 + packet * 1.5;
  emission += vec3(1.2, 0.96, 0.92) * inner * jetFade * flow;
  emission += vec3(0.6, 0.3, 1.0) * (outer * 0.65 + mist * 0.12) * jetFade * flow;
  // Two counter-wound strands reveal the flow even between bright packets.
  float twistPhase = jetHeight * 11.0 - u_time * 5.0;
  float twistWidth = 0.014 + jetHeight * 0.032;
  float strandRadius = 0.005 + jetHeight * 0.006;
  float strandA = exp(-pow((jetX - sin(twistPhase) * twistWidth) / strandRadius, 2.0));
  float strandB = exp(-pow((jetX + sin(twistPhase) * twistWidth) / strandRadius, 2.0));
  emission += vec3(0.69, 0.37, 1.0) * (strandA + strandB) * jetFade * 0.3;
  emission += vec3(1.0, 0.67, 0.4) * outer * packet * jetFade * 0.32;

  float corona = exp(-distanceToStar * (10.0 - pulse * 2.5)) * (0.6 + pulse * 0.55);
  float atmosphere = 0.0065 / (dot(p, p) + 0.016);
  float innerBloom = exp(-pow(max(0.0, distanceToStar - coreRadius) / (0.15 + coreRadius * 0.5), 2.0));
  emission += vec3(0.8, 0.52, 1.0) * innerBloom * (0.8 + pulse * 0.4);
  emission += vec3(0.66, 0.29, 1.0) * (corona + atmosphere);
  emission += vec3(1.0, 0.73, 0.55) * exp(-distanceToStar * 29.0) * 0.65;

  vec2 flare = rotate(0.035) * p;
  float spike = exp(-abs(flare.y) * 340.0) * exp(-abs(flare.x) * 8.0) * 0.1;
  emission += vec3(0.83, 0.64, 1.0) * spike;

  vec3 color = vec3(0.031373, 0.031373, 0.05098);
  color += (1.0 - exp(-emission * 1.35)) * vec3(0.96, 0.95, 0.95);
  color += nebula(uv);
  color += stars(uv);
  gl_FragColor = vec4(color, 1.0);
}`;
  // Thin dipole traces and particle trajectories use the same orientation as
  // the volume. Geometry is fixed at startup; all motion stays on the GPU.
  function createMagneticDetails(gl) {
    const vertex = `
precision highp float;
attribute vec4 a_data;
uniform vec2 u_resolution;
uniform vec2 u_center;
uniform vec2 u_pointer;
uniform float u_time;
uniform float u_points;
varying vec3 v_world;
varying vec3 v_color;
varying float v_alpha;
const float PI = 3.14159265359;
mat2 turn(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c);
}
vec3 dipole(float shell, float azimuth, float theta) {
  float s = sin(theta);
  float radius = shell * s * s;
  return vec3(radius * s * cos(azimuth), radius * cos(theta), radius * s * sin(azimuth));
}
vec3 orient(vec3 p) {
  p.y /= 0.72;
  p.x += sin(u_time * 0.9) * p.y * 0.065;
  p.xz = turn(-u_time * 0.58 - u_pointer.y * 0.025) * p.xz;
  p.yz = turn(-0.34 - sin(u_time * 0.65) * 0.19) * p.yz;
  p.xy = turn(0.36 - sin(u_time * 0.65) * 0.14 - u_pointer.x * 0.018) * p.xy;
  return p;
}
void main() {
  vec3 world;
  float alpha;
  float warmth;
  float size = 1.0;
  if (u_points < 0.5) {
    world = orient(dipole(a_data.x, a_data.y, a_data.z));
    float pulse = pow(0.5 + 0.5 * sin(a_data.z * 9.0 - u_time * 1.9 + a_data.y), 12.0);
    float ends = smoothstep(0.09, 0.25, length(world));
    alpha = a_data.w * ends * (0.62 + pulse * 0.75);
    warmth = pow(0.5 + 0.5 * sin(a_data.y * 1.7 + a_data.x * 4.0), 6.0) * 0.55;
  } else {
    float seed = a_data.x;
    float progress = fract(seed + u_time * (0.11 + fract(seed * 19.3) * 0.07));
    float azimuth = a_data.z;
    if (a_data.w < 0.5) {
      float theta = 0.12 + progress * (PI - 0.24);
      world = orient(dipole(a_data.y, azimuth, theta));
      alpha = pow(sin(progress * PI), 0.45) * 0.86;
      size = 2.1 + fract(seed * 17.9) * 1.2;
    } else if (a_data.w < 1.5) {
      float height = 0.1 + pow(progress, 1.12) * 3.25;
      float side = seed < 0.5 ? -1.0 : 1.0;
      float radius = (0.012 + height * 0.048) * (0.3 + fract(seed * 11.7) * 0.7);
      float spiral = azimuth + height * 8.0 - u_time * 1.1;
      world = vec3(cos(spiral) * radius, side * height, sin(spiral) * radius);
      world.xy = turn(0.36 - sin(u_time * 0.65) * 0.14) * world.xy;
      alpha = smoothstep(0.0, 0.07, progress) * (1.0 - smoothstep(0.6, 1.0, progress));
      size = 2.2 + fract(seed * 31.7) * 1.5;
    } else {
      float radius = 0.25 + progress * 2.5;
      float angle = azimuth + progress * 1.6;
      world = orient(vec3(cos(angle) * radius, sin(radius * 3.0 + azimuth) * 0.05 * radius, sin(angle) * radius));
      alpha = sin(progress * PI) * 0.36;
      size = 1.7 + fract(seed * 13.7);
    }
    warmth = pow(fract(seed * 9.7), 3.0) * 0.8;
  }
  // Back arcs remain visible but dimmer, making the wrapping depth legible.
  float depthLight = 0.38 + smoothstep(-0.8, 0.8, world.z) * 0.62;
  v_alpha = alpha * depthLight;
  v_color = mix(vec3(0.61, 0.39, 0.98), vec3(1.0, 0.78, 0.56), warmth);
  if (u_points > 0.5) v_color = mix(v_color, vec3(0.97, 0.89, 1.0), 0.52);
  v_world = world;
  vec2 aspect = vec2(u_resolution.x / u_resolution.y, 1.0);
  vec2 uv = u_center + (world.xy + u_pointer * vec2(0.013, 0.009)) / (aspect * 3.0);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = size * min(u_resolution.y / 720.0, 1.5);
}`;
    const fragment = `
precision highp float;
uniform float u_time;
uniform float u_points;
varying vec3 v_world;
varying vec3 v_color;
varying float v_alpha;
void main() {
  float pulse = 0.5 + 0.5 * sin(u_time * 2.6);
  float coreRadius = 0.27 + pulse * 0.014;
  float d2 = dot(v_world.xy, v_world.xy);
  if (d2 < coreRadius * coreRadius && v_world.z < sqrt(coreRadius * coreRadius - d2)) discard;
  float alpha = v_alpha;
  if (u_points > 0.5) {
    vec2 point = gl_PointCoord * 2.0 - 1.0;
    float radius = dot(point, point);
    if (radius > 1.0) discard;
    alpha *= exp(-radius * 3.2);
  }
  gl_FragColor = vec4(v_color, alpha);
}`;
    const shaders = [];
    const program = gl.createProgram();
    const lines = gl.createBuffer();
    const particles = gl.createBuffer();
    function dispose() {
      shaders.forEach(shader => gl.deleteShader(shader));
      gl.deleteBuffer(lines);
      gl.deleteBuffer(particles);
      gl.deleteProgram(program);
    }
    function compile(type, source) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('Unable to allocate magnetic detail shader');
      shaders.push(shader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    }
    try {
      if (!program || !lines || !particles) throw new Error('Unable to allocate magnetic details');
      gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      const vertices = [];
      const shells = [0.8, 1.04, 1.3, 1.6, 1.94, 2.32];
      const meridians = 10;
      const segments = 96;
      for (let shell = 0; shell < shells.length; shell++) {
        for (let meridian = 0; meridian < meridians; meridian++) {
          const azimuth = meridian / meridians * Math.PI * 2 + shell * 0.075;
          const alpha = 0.13 + (shell % 2) * 0.05;
          for (let segment = 0; segment < segments; segment++) {
            for (const end of [segment, segment + 1]) vertices.push(shells[shell], azimuth, 0.12 + end / segments * (Math.PI - 0.24), alpha);
          }
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, lines);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
      const pointData = [];
      let seed = 57233;
      const random = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
      for (let i = 0; i < 480; i++) {
        const kind = i < 200 ? 0 : i < 400 ? 1 : 2;
        const shellIndex = Math.floor(i / meridians) % shells.length;
        const shell = shells[shellIndex];
        const meridian = i % meridians;
        pointData.push(random(), shell, meridian / meridians * Math.PI * 2 + shellIndex * 0.075, kind);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, particles);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pointData), gl.STATIC_DRAW);
      const data = gl.getAttribLocation(program, 'a_data');
      const resolution = gl.getUniformLocation(program, 'u_resolution');
      const center = gl.getUniformLocation(program, 'u_center');
      const pointer = gl.getUniformLocation(program, 'u_pointer');
      const time = gl.getUniformLocation(program, 'u_time');
      const points = gl.getUniformLocation(program, 'u_points');
      function bind(buffer) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(data);
        gl.vertexAttribPointer(data, 4, gl.FLOAT, false, 0, 0);
      }
      return {
        draw(seconds, pointerX, pointerY, width, height, centerX) {
          gl.useProgram(program);
          gl.uniform2f(resolution, width, height);
          gl.uniform2f(center, centerX, 0.51);
          gl.uniform2f(pointer, pointerX, pointerY);
          gl.uniform1f(time, seconds);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          gl.uniform1f(points, 0);
          bind(lines);
          gl.drawArrays(gl.LINES, 0, vertices.length / 4);
          gl.uniform1f(points, 1);
          bind(particles);
          gl.drawArrays(gl.POINTS, 0, pointData.length / 4);
          gl.disable(gl.BLEND);
        },
        dispose,
      };
    } catch (error) {
      dispose();
      throw error;
    }
  }

  function createPulsarRenderer(canvas) {
    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
      preserveDrawingBuffer: false
    });
    if (!gl) return null;
    const shaders = [];
    const program = gl.createProgram();
    const buffer = gl.createBuffer();
    const texture = gl.createTexture();
    let disposed = false;
    let details = null;
    let centerX = 0.44;
    function dispose() {
      if (disposed) return;
      disposed = true;
      details?.dispose();
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      shaders.forEach((shader) => gl.deleteShader(shader));
    }
    function compile(type, source) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("Unable to allocate the pulsar shader");
      shaders.push(shader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader) || "Unable to compile the pulsar shader");
      }
      return shader;
    }
    try {
      if (!program || !buffer || !texture) throw new Error("Unable to allocate the pulsar scene");
      const compact = window.matchMedia("(max-width: 767px)").matches;
      gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `#define STEPS ${compact ? 32 : 44}
${fragmentSource}`));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "Unable to link the pulsar scene");
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, "a_position");
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      let seed = 92741;
      const values = new Uint8Array(256 * 256);
      for (let i = 0; i < values.length; i++) {
        seed = seed * 16807 % 2147483647;
        values[i] = Math.floor(seed / 2147483647 * 256);
      }
      const pixels = new Uint8Array(256 * 256 * 4);
      for (let y = 0; y < 256; y++) {
        for (let x = 0; x < 256; x++) {
          const offset = (y * 256 + x) * 4;
          pixels[offset] = values[y * 256 + x];
          pixels[offset + 1] = values[(y + 17) % 256 * 256 + (x + 37) % 256];
          pixels[offset + 2] = 0;
          pixels[offset + 3] = 255;
        }
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      gl.uniform1i(gl.getUniformLocation(program, "u_noise"), 0);
      const resolution = gl.getUniformLocation(program, "u_resolution");
      const time = gl.getUniformLocation(program, "u_time");
      const pointer = gl.getUniformLocation(program, "u_pointer");
      const center = gl.getUniformLocation(program, "u_center");
      details = createMagneticDetails(gl);
      return {
        resize(width, height) {
          const limit = window.matchMedia("(max-width: 767px)").matches ? 720 : 1040;
          const ratio = Math.min(window.devicePixelRatio || 1, 1.5, limit / Math.max(width, height));
          canvas.width = Math.max(1, Math.round(width * ratio));
          canvas.height = Math.max(1, Math.round(height * ratio));
          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.useProgram(program);
          gl.uniform2f(resolution, canvas.width, canvas.height);
          centerX = window.matchMedia("(max-width: 959px)").matches ? 0.5 : 0.44;
          gl.uniform2f(center, centerX, 0.51);
        },
        draw(seconds, pointerX, pointerY) {
          if (disposed) return;
          gl.useProgram(program);
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.enableVertexAttribArray(position);
          gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
          gl.uniform1f(time, seconds);
          gl.uniform2f(pointer, pointerX, pointerY);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
          details.draw(seconds, pointerX, pointerY, canvas.width, canvas.height, centerX);
        },
        dispose
      };
    } catch (error) {
      console.warn("Pulsar renderer: using the static fallback.", error);
      dispose();
      return null;
    }
  }
  return __toCommonJS(stdin_exports);
})();
