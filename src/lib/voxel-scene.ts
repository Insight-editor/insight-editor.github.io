// The hero shot: a moonlit block world with a lake and one red beacon, drawn in raw WebGL2.
// All lighting is baked into the mesh once, so each frame is only two cheap draws and a sky.

type Vec3 = [number, number, number];

const X0 = -84, X1 = 84, Z0 = -96, Z1 = 38;
const W = X1 - X0, D = Z1 - Z0;
const MOON: Vec3 = normalize([0.3, 0.33, -0.9]);
const BEACON: Vec3 = [33, 0, -47];

function normalize([x, y, z]: Vec3): Vec3 {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (x: number, y: number) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const noise = (x: number, y: number) => {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (x: number, y: number) =>
  noise(x, y) * 0.52 + noise(x * 2.1 + 7, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3 + 3) * 0.14 + noise(x * 9, y * 9) * 0.07;

function heightAt(x: number, z: number) {
  const n = fbm(x * 0.045 + 11, z * 0.045 + 4);
  const ridge = 1 - Math.abs(2 * fbm(x * 0.028 + 40, z * 0.03 + 9) - 1);
  const shore = smooth(20, 62, Math.abs(x - 3 + Math.sin(z * 0.07) * 7));
  const back = smooth(-22, -84, z);
  // A saddle under the moon keeps it clear of the peaks.
  const saddle = 1 - 0.55 * Math.exp(-((x - 26 - back * 12) ** 2) / 420);
  const h = -5 + shore * (4 + n * 17) + smooth(-12, -34, z) * (n * 11) + back * (ridge ** 2 * 44 + 4) * saddle;
  return Math.floor(h);
}

function buildWorld() {
  const heights = new Int16Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) heights[z * W + x] = heightAt(x + X0, z + Z0);
  const H = (x: number, z: number) => (x < X0 || x >= X1 || z < Z0 || z >= Z1 ? -9 : heights[(z - Z0) * W + (x - X0)]);

  const verts: number[] = [];
  const index: number[] = [];
  const quad = (p: number[], normal: number, light: number[], tone: number) => {
    const base = verts.length / 6;
    for (let i = 0; i < 4; i++) verts.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], normal, light[i], tone);
    // Split along the brighter diagonal so corner shading stays even.
    if (light[0] + light[2] >= light[1] + light[3]) index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else index.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
  };
  const lit = (x: number, y: number, z: number) => {
    for (let s = 1.5; s < 44; s += 1.4) {
      if (y + MOON[1] * s < H(Math.floor(x + MOON[0] * s), Math.floor(z + MOON[2] * s))) return 0;
    }
    return 1;
  };

  for (let z = Z0; z < Z1; z++) {
    for (let x = X0; x < X1; x++) {
      const h = H(x, z);
      if (h <= 0) continue;
      const snow = h > 19 + hash(x, z) * 5;
      const tone = (snow ? 0.72 : h > 12 ? 0.3 : 0.2) * (0.82 + hash(x * 3, z * 5) * 0.36);
      const corner = (cx: number, cz: number) => {
        const block = (h < H(cx - 1, cz - 1) ? 1 : 0) + (h < H(cx, cz - 1) ? 1 : 0) + (h < H(cx - 1, cz) ? 1 : 0) + (h < H(cx, cz) ? 1 : 0);
        return 1 - block * 0.2;
      };
      const sun = 0.2 + 0.8 * lit(x + 0.5, h + 0.1, z + 0.5);
      quad([x, h, z, x + 1, h, z, x + 1, h, z + 1, x, h, z + 1], 0,
        [corner(x, z) * sun, corner(x + 1, z) * sun, corner(x + 1, z + 1) * sun, corner(x, z + 1) * sun], tone);

      const side = (nx: number, nz: number, a: number[], b: number[], normal: number, power: number) => {
        const low = Math.max(0, H(x + nx, z + nz));
        if (low >= h) return;
        const foot = power * 0.45;
        quad([a[0], h, a[1], b[0], h, b[1], b[0], low, b[1], a[0], low, a[1]], normal, [power, power, foot, foot], h > 9 ? 0.26 : 0.17);
      };
      side(0, 1, [x, z + 1], [x + 1, z + 1], 1, 0.26); // faces the camera, in shadow
      side(1, 0, [x + 1, z], [x + 1, z + 1], 2, 0.42);
      side(-1, 0, [x, z], [x, z + 1], 2, 0.2);
    }
  }

  const box = (x: number, y: number, z: number, w: number, h: number, tone: number) => {
    const a = x - w / 2 + 0.5, b = a + w, c = z - w / 2 + 0.5, d = c + w, t = y + h;
    quad([a, t, c, b, t, c, b, t, d, a, t, d], 0, [0.85, 0.85, 0.7, 0.7], tone);
    quad([a, t, d, b, t, d, b, y, d, a, y, d], 1, [0.24, 0.24, 0.12, 0.12], tone);
    quad([b, t, c, b, t, d, b, y, d, b, y, c], 2, [0.42, 0.42, 0.2, 0.2], tone);
    quad([a, t, c, a, t, d, a, y, d, a, y, c], 2, [0.2, 0.2, 0.1, 0.1], tone);
  };
  for (let z = Z0 + 4; z < Z1 - 3; z++) {
    for (let x = X0 + 4; x < X1 - 3; x++) {
      const h = H(x, z);
      const density = 0.05 * smooth(0.42, 0.62, noise(x * 0.09 + 5, z * 0.09));
      if (h < 1 || h > 15 || hash(x * 7 + 1, z * 11) > density) continue;
      if (Math.hypot(x - BEACON[0], z - BEACON[2]) < 5) continue;
      const tall = 5 + Math.floor(hash(x, z * 3) * 5);
      box(x, h, z, 1, 2, 0.1);
      for (let l = 0; l < tall; l++) {
        const left = tall - l;
        box(x, h + 2 + l, z, left === 1 ? 1 : l % 2 ? Math.min(3, left) : Math.min(5, left | 1), 1, 0.13);
      }
    }
  }
  const by = Math.max(1, H(BEACON[0], BEACON[2]));
  box(BEACON[0], by, BEACON[2], 5, 1, 0.5);
  box(BEACON[0], by + 1, BEACON[2], 3, 1, 0.6);
  box(BEACON[0], by + 2, BEACON[2], 1, 1, 1.4);
  return { verts: new Float32Array(verts), index: new Uint32Array(index), beaconY: by + 3 };
}

const COMMON = `#version 300 es
precision highp float;
uniform vec3 uCam, uR, uU, uF, uMoon;
uniform vec2 uTan, uRes;
uniform float uTime;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
vec3 haze(vec3 dir){ float g = max(dot(dir, uMoon), 0.);
  return vec3(.02,.022,.026) + vec3(.92,.96,1.) * (.045*exp(-abs(dir.y)*5.) + .09*pow(g,4.) + .15*pow(g,16.) + .16*pow(g,80.)); }
// How much the lake surface gives back at the point this pixel looks at.
float water(vec3 dir){
  vec2 w = uCam.xz + dir.xz * (uCam.y / max(-dir.y, .004));
  vec2 b = floor(w * vec2(1., 2.)) ;
  float n = noise(b * vec2(.35,.8) + vec2(uTime*.10, uTime*.25));
  float near = smoothstep(90., 10., length(w - uCam.xz));
  return mix(.62, .22 + .5*n, near); }
`;
const VERT = `${COMMON}
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aData;
uniform float uMirror;
out vec3 vPos; flat out float vN; out float vLight; flat out float vTone;
void main(){
  vPos = aPos; vN = aData.x; vLight = aData.y; vTone = aData.z;
  vec3 p = aPos; p.y *= uMirror; p -= uCam;
  float z = dot(p, uF);
  gl_Position = vec4(dot(p,uR)/uTan.x, dot(p,uU)/uTan.y, z*1.0067 - 1.0033, z);
}`;
const FRAG = `${COMMON}
in vec3 vPos; flat in float vN; in float vLight; flat in float vTone;
uniform float uMirror; out vec4 o;
void main(){
  vec3 p = vPos; p.y *= uMirror; vec3 to = p - uCam; float d = length(to); vec3 dir = to / d;
  // 16 texels per block, like the game, fading out before they would shimmer.
  vec2 uv = vN < .5 ? vPos.xz : vN < 1.5 ? vPos.xy : vPos.zy;
  float tex = mix(.62 + .76*hash(floor(uv*16. + .01)*.071), 1., smoothstep(14., 46., d));
  float blk = .86 + .28*hash(floor(uv + .001)*.137 + vN);
  vec3 c = vec3(.94,.97,1.) * vTone * vLight * tex * blk * .95;
  vec3 b = vPos - vec3(${BEACON[0]}.5, 6., ${BEACON[2]}.5);
  c += vec3(.75,.05,.035) * vTone * .9 / (1. + dot(b,b)*.045);
  float mist = exp(-max(vPos.y,0.)*.22) * smoothstep(16., 85., d) * (.45 + .4*noise(vPos.xz*.05 + uTime*.03));
  float fog = clamp(1. - exp(-pow(d*.0083, 2.1)) + mist*.55, 0., 1.);
  c = mix(c, haze(normalize(vec3(dir.x, abs(dir.y), dir.z))) * 1.15, fog);
  if (uMirror < 0.) c *= water(dir);
  o = vec4(pow(c, vec3(.86)), 1.);
}`;
const SCREEN = `${COMMON}
out vec2 vUv; void main(){ vUv = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(vUv, 1., 1.); }`;
const SKY = `${COMMON}
in vec2 vUv; out vec4 o;
void main(){
  vec3 dir = normalize(uF + uR*vUv.x*uTan.x + uU*vUv.y*uTan.y);
  float k = 1.; vec3 q = dir;
  if (dir.y < 0.) { k = water(dir); q.y = -dir.y; q.x += (k - .45) * .05; q = normalize(q); }
  vec3 c = haze(q);
  vec3 t = normalize(cross(uMoon, vec3(0,1,0))), bt = cross(t, uMoon);
  vec2 m = vec2(dot(q,t), dot(q,bt)) / .046;
  float side = max(abs(m.x), abs(m.y));
  if (dot(q,uMoon) > 0. && side < 1.) c = vec3(.93,.95,.97) * (.8 + .2*step(.36, hash(floor(m*4.)+3.)));
  else {
    vec2 s = vec2(atan(q.x,-q.z), q.y) * 130.; vec2 cell = floor(s);
    float h = hash(cell);
    vec2 f = abs(fract(s) - .5);
    c += step(.993, h) * step(max(f.x,f.y), .16) * (.35 + .3*sin(uTime*.6 + h*900.)) * smoothstep(.04,.3,q.y);
  }
  if (q.y > .015) {
    vec2 w = (q.xz / q.y) * 60. + vec2(uTime*.7, 0.);
    float cl = step(.6, noise(floor(w/9.)*.42 + 2.)) * smoothstep(.03,.14,q.y) * smoothstep(.5,.24,q.y) * .45;
    c = mix(c, haze(q)*1.5 + .018, cl);
  }
  o = vec4(pow(c*k, vec3(.86)), 1.);
}`;
const BEAM_V = `${COMMON}
uniform vec3 uBase; uniform float uMirror; out vec2 vB;
void main(){ vB = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec3 p = uBase; p.y = (p.y + vB.y*95.)*uMirror; p -= uCam; p += uR*(vB.x-.5)*7.;
  float z = dot(p,uF); gl_Position = vec4(dot(p,uR)/uTan.x, dot(p,uU)/uTan.y, z*1.0067-1.0033, z); }`;
const BEAM_F = `${COMMON}
in vec2 vB; uniform float uMirror; out vec4 o;
void main(){ float x = abs(vB.x-.5)*7.; float core = step(x,.2), halo = exp(-x*1.7)*.26;
  float a = (core*.62 + halo) * pow(1.-vB.y,1.6) * (.92+.08*sin(uTime*1.3));
  o = vec4(vec3(.93,.12,.09)*a*(uMirror < 0. ? .3 : 1.), 1.); }`;
const DUST_V = `${COMMON}
out float vA;
void main(){ float i = float(gl_VertexID);
  vec3 s = vec3(hash(vec2(i,1.)), hash(vec2(i,2.)), hash(vec2(i,3.)));
  vec3 p = vec3((s.x-.5)*46. + sin(uTime*.12+i)*1.6, mod(s.y*15. + uTime*(.12+s.z*.2), 15.) + .3, uCam.z - 5. - s.z*42.);
  vA = smoothstep(0.,2.,p.y)*smoothstep(15.,10.,p.y)*(.12+.3*s.x);
  p -= uCam; float z = dot(p,uF);
  gl_Position = vec4(dot(p,uR)/uTan.x, dot(p,uU)/uTan.y, z*1.0067-1.0033, z); gl_PointSize = max(1.5, uRes.y*.05/z); }`;
const DUST_F = `${COMMON}
in float vA; out vec4 o; void main(){ o = vec4(vec3(.8,.84,.88)*vA, 1.); }`;

export type View = { cam: Vec3; look: Vec3; fov: number };
const HERO: View = { cam: [-3, 5.4, 35], look: [6, 11.5, -40], fov: 50 };

/** Draws into the canvas. Returns null when WebGL2 isn't available. */
export function createVoxelScene(canvas: HTMLCanvasElement, view: View = HERO) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;

  const program = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const log = gl.getAttachedShaders(p)?.map((s) => gl.getShaderInfoLog(s)).join("\n");
      throw new Error(log || "Shader failed to link");
    }
    const cache = new Map<string, WebGLUniformLocation | null>();
    const at = (n: string) => {
      if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n));
      return cache.get(n)!;
    };
    return { p, at };
  };
  const world = program(VERT, FRAG), sky = program(SCREEN, SKY), beam = program(BEAM_V, BEAM_F), dust = program(DUST_V, DUST_F);

  const mesh = buildWorld();
  const vao = gl.createVertexArray();
  const empty = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh.verts, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.index, gl.STATIC_DRAW);
  const count = mesh.index.length;
  const beaconY = mesh.beaconY;

  function resize(maxDpr = 1.5) {
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (w && h && (canvas.width !== w || canvas.height !== h)) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function draw(seconds: number) {
    if (!gl || gl.isContextLost()) return;
    const { width, height } = canvas;
    const aspect = width / height;
    // A slow dolly, eased at both ends so it never appears to stop.
    const push = Math.sin(seconds * 0.05) * 0.5 + 0.5;
    const cam: Vec3 = [view.cam[0] + Math.sin(seconds * 0.04) * 1.6, view.cam[1] + push * 0.8, view.cam[2] - push * 7];
    // Tall screens see a narrow slice, so aim it at the moon and the beacon.
    const pan = aspect < 1 ? 17 : 0;
    const F = normalize([view.look[0] + pan - cam[0], view.look[1] - cam[1], view.look[2] - cam[2]]);
    const R = normalize([-F[2], 0, F[0]]);
    const U: Vec3 = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
    const tan = Math.tan((view.fov * Math.PI) / 360) * (aspect < 1 ? 1.18 : 1);

    gl.viewport(0, 0, width, height);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const use = ({ p, at }: typeof world) => {
      gl.useProgram(p);
      gl.uniform3fv(at("uCam"), cam);
      gl.uniform3fv(at("uR"), R);
      gl.uniform3fv(at("uU"), U);
      gl.uniform3fv(at("uF"), F);
      gl.uniform3fv(at("uMoon"), MOON);
      gl.uniform2f(at("uTan"), tan * aspect, tan);
      gl.uniform2f(at("uRes"), width, height);
      gl.uniform1f(at("uTime"), seconds);
    };

    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(empty);
    use(sky);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(vao);
    use(world);
    for (const mirror of [-1, 1]) {
      gl.uniform1f(world.at("uMirror"), mirror);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    gl.bindVertexArray(empty);
    use(beam);
    gl.uniform3f(beam.at("uBase"), BEACON[0] + 0.5, beaconY, BEACON[2] + 0.5);
    for (const mirror of [-1, 1]) {
      gl.uniform1f(beam.at("uMirror"), mirror);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    use(dust);
    gl.drawArrays(gl.POINTS, 0, 90);
    gl.depthMask(true);
  }

  return { resize, draw, destroy: () => gl.getExtension("WEBGL_lose_context")?.loseContext() };
}
