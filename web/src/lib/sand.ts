import { makeRelief } from './relief.ts';

/** A foot pressed into the sand. Positions and sizes are in CSS pixels from the canvas's top left. */
export interface SandPrint {
  x: number;
  y: number;
  size: number;
  /** Degrees clockwise from pointing up. */
  turn: number;
  left: boolean;
  /** 0 is untouched sand, 1 a full step. */
  depth: number;
  /** How much of the brand's tomato is in it, 0 to 1. */
  ink: number;
  /** How far the push has travelled out through the sand, 0 to 1. Leave out for a print at rest. */
  wave?: number;
}

/** Something else drawn in the sand, such as a number or a lock. One at a time. */
export interface SandDrawing {
  /** Names the drawing, so it is only worked out once. */
  key: string;
  /** Draws it in a 100 by 100 box. */
  draw: (pen: CanvasRenderingContext2D) => void;
  x: number;
  y: number;
  size: number;
  depth: number;
  ink: number;
}

/** What lights the sand. */
export interface Sky {
  /** Where the sun or torch is, and how high above the sand. */
  light: { x: number; y: number; height: number };
  /** How far a torch reaches. Leave out for the sun. */
  reach?: number;
  /** 0 is dawn, 0.35 midday, 0.75 sunset and 1 night. */
  hour: number;
}

export interface SandScene extends Sky {
  prints: SandPrint[];
  drawing?: SandDrawing;
  /** Other skies this one comes out of at the top or turns into at the bottom, over that many pixels. */
  above?: Sky & { over: number };
  below?: Sky & { over: number };
  /** Moves the grain and ripples with the view. */
  camera?: { x: number; y: number };
}

export const MOST_PRINTS = 24;
const RELIEF = 256;
const DRAWING_RELIEF = 256;
/** Past this many pixels the grain gains nothing and slower machines start to stutter. */
const MOST_PIXELS = 2_900_000;

type Colour = [number, number, number];
interface Hour {
  at: number;
  sand: Colour;
  shade: Colour;
  glow: Colour;
}

const rgb = (hex: number): Colour => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
const HOURS: Hour[] = [
  { at: 0, sand: rgb(0xf8e8dc), shade: rgb(0xb98078), glow: rgb(0xfff3e4) },
  { at: 0.35, sand: rgb(0xfaf0e6), shade: rgb(0xa98a7e), glow: rgb(0xffffff) },
  { at: 0.75, sand: rgb(0xf6c7a6), shade: rgb(0x7d3440), glow: rgb(0xffe2b8) },
  { at: 1, sand: rgb(0x9c7566), shade: rgb(0x1e0c10), glow: rgb(0xffcf9e) },
];

function atHour(hour: number): Omit<Hour, 'at'> {
  const next = Math.max(
    1,
    HOURS.findIndex(({ at }) => at >= Math.min(1, hour)),
  );
  const [a, b] = [HOURS[next - 1]!, HOURS[next]!];
  const share = Math.max(0, (hour - a.at) / (b.at - a.at));
  const mix = (one: Colour, two: Colour) => one.map((value, i) => value + (two[i]! - value) * share) as Colour;
  return { sand: mix(a.sand, b.sand), shade: mix(a.shade, b.shade), glow: mix(a.glow, b.glow) };
}

const VERTEX = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0, 1); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uSize, uCamera;
uniform float uScale;
uniform vec3 uInk, uDrawingInk;
/* The sky here, then the ones above and below, and how far in from the edge those two show. */
uniform vec3 uLight[3], uSand[3], uShade[3], uGlow[3];
uniform float uReach[3];
uniform vec2 uFade;
uniform int uCount;
uniform vec4 uPlace[${MOST_PRINTS}]; // x, y, size, turn
uniform vec4 uStep[${MOST_PRINTS}]; // mirror, depth, ink, wave
uniform vec4 uDrawing; // x, y, size, depth
uniform sampler2D uNoise, uPrint, uDrawn;
out vec4 colour;

float noise(vec2 p) {
  vec2 cell = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return textureLod(uNoise, (cell + f + .5) / 256., 0.).r;
}
float clouds(vec2 p) { return .55 * noise(p) + .3 * noise(p * 2.1 + 17.) + .15 * noise(p * 4.3 + 41.); }

/* Low dunes and the ripples wind leaves on them. */
float ground(vec2 p) {
  float bend = clouds(p / 260.);
  float ripple = sin(dot(p, vec2(.03, .088)) + bend * 15.);
  float patches = smoothstep(.36, .7, clouds(p / 520. + 9.));
  return clouds(p / 210. + 5.) * 20. + ripple * 1.25 * patches;
}

/* Everything pressed in: height, then how much ink from the prints and from the drawing. */
vec3 pressed(vec2 p) {
  vec3 sum = vec3(0);
  for (int i = 0; i < uCount; i++) {
    vec4 place = uPlace[i], step = uStep[i];
    vec2 q = p - place.xy;
    float far = dot(q, q);
    if (step.w > 0. && step.w < 1.) {
      float off = (sqrt(far) - place.z * (.45 + 1.1 * step.w)) / (place.z * .09);
      if (abs(off) < 3.) sum.x += exp(-off * off) * place.z * .02 * (1. - step.w) * step.y;
    }
    if (far > place.z * place.z * .5) continue;
    float c = cos(place.w), s = sin(place.w);
    q = vec2(c * q.x + s * q.y, c * q.y - s * q.x) / place.z * 100.;
    q.x *= step.x;
    vec2 dent = textureLod(uPrint, (q + vec2(67., 73.8)) / 140., 0.).rg;
    sum.x += dent.r * place.z * .075 * step.y;
    sum.y = max(sum.y, dent.g * step.z);
  }
  vec2 d = (p - uDrawing.xy) / max(1., uDrawing.z) * 100.;
  if (uDrawing.w != 0. && max(abs(d.x), abs(d.y)) < 69.) {
    vec2 dent = textureLod(uDrawn, (d + 70.) / 140., 0.).rg;
    sum.x += dent.r * uDrawing.z * .05 * uDrawing.w;
    if (dot(uDrawingInk, vec3(1)) > 0.) sum.z = dent.g * abs(uDrawing.w);
  }
  return sum;
}

/* How far one sky has given way to the next. The edge of the light follows the dunes. */
float reached(float t, vec2 p) {
  t = clamp(t, 0., 1.);
  return smoothstep(0., 1., t + (clouds(p / vec2(420., 150.)) - .5) * 3. * t * (1. - t));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uScale - gl_FragCoord.y) / uScale;
  vec2 world = p + uCamera;
  vec3 here = pressed(p);
  vec2 e = vec2(1.3, 0);
  vec2 dent = vec2(pressed(p + e.xy).x - pressed(p - e.xy).x, pressed(p + e.yx).x - pressed(p - e.yx).x) / 2.6;
  vec2 g = vec2(3., 0);
  vec2 dune = vec2(ground(world + g.xy) - ground(world - g.xy), ground(world + g.yx) - ground(world - g.yx)) / 6.;

  /* Three sizes of grain, so it holds up near and far. */
  vec4 fine = textureLod(uNoise, floor(world * 1.5) / 256. + .002, 0.) - .5;
  vec4 mid = textureLod(uNoise, world / 256. / 2.4 + .37, 0.) - .5;
  vec2 grain = fine.xy * .22 + mid.zw * .13;

  vec3 share = vec3(0);
  if (uFade.x > 0.) share.y = 1. - reached(p.y / uFade.x, world);
  if (uFade.y > 0.) share.z = 1. - reached((uSize.y - p.y) / uFade.y, world);
  share.x = 1. - share.y - share.z;
  vec3 sand = uSand[0] * share.x + uSand[1] * share.y + uSand[2] * share.z;
  vec3 shade = uShade[0] * share.x + uShade[1] * share.y + uShade[2] * share.z;
  vec3 glow = uGlow[0] * share.x + uGlow[1] * share.y + uGlow[2] * share.z;

  vec2 toLight = vec2(0);
  for (int i = 0; i < 3; i++) toLight += share[i] * (uLight[i].xy - p) / uLight[i].z;
  float steep = length(toLight);
  vec2 aim = toLight * min(1., 1.55 / max(steep, .001));

  /* Walk towards the light: anything taller on the way casts a shadow. */
  float shadow = 0.;
  for (int i = 1; i <= 7; i++) {
    float t = float(i) * 2.6;
    float over = pressed(p + aim / max(length(aim), .001) * t).x - here.x - t / max(length(aim), .25) * .62;
    shadow = max(shadow, over / (2. + t * .16));
  }
  shadow = clamp(shadow, 0., 1.);

  vec2 slope = dent * 1.25 + dune + grain;
  float lit = (1. - dot(slope, aim)) / sqrt(1. + dot(slope, slope));
  lit *= 1. - .5 * shadow;
  lit -= clamp(-here.x / 60., 0., .12);

  vec3 bright = sand, dark = shade;
  vec3 tint = mix(uInk, uDrawingInk, step(here.y, here.z));
  float ink = max(here.y, here.z);
  float dusk = 1. - dot(sand, vec3(.33));
  bright = mix(bright, tint * mix(1.08, .82, dusk), ink * .94);
  dark = mix(dark, tint * mix(.52, .2, dusk), ink * .94);

  vec3 c = mix(dark, bright, smoothstep(-.12, 1.02, lit));
  /* Sunlit walls level off, so grain still shows in them. */
  c += glow * .1 * (1. - exp(-2.2 * max(0., lit - 1.)));

  /* A few grains face you and glint as the light moves. */
  vec4 chance = textureLod(uNoise, floor(world * .9) / 256. + .013, 0.);
  if (chance.a > .985) c += glow * pow(max(0., 1. - length(aim * .55 - (chance.xy - .5) * 2.)), 5.) * .9;

  vec3 seen = vec3(0);
  for (int i = 0; i < 3; i++) {
    float far = length(uLight[i].xy - p) / max(uReach[i], 1.);
    vec3 torch = mix(vec3(.2, .15, .19), vec3(1.4, 1.2, 1.02), 1. / (1. + pow(far, 2.6) * 1.8));
    seen += share[i] * (uReach[i] > 0. ? torch : vec3(1));
  }
  c *= seen;
  /* Low sun warms the sand between day and night. */
  float turning = 4. * max(share.y * (1. - share.y), share.z * (1. - share.z));
  c *= mix(vec3(1), vec3(1.28, 1., .84), turning);
  colour = vec4(c, 1);
}`;

const drawings = new Map<string, Float32Array>();

/** Works a drawing out once. Call it early for one that is about to be needed mid-scroll. */
export function reliefOf({ key, draw }: Pick<SandDrawing, 'key' | 'draw'>): Float32Array {
  // Thinner lines than a foot, so steeper walls.
  if (!drawings.has(key)) drawings.set(key, makeRelief(DRAWING_RELIEF, draw, 5.5));
  return drawings.get(key)!;
}

export interface Sand {
  draw: (scene: SandScene, width: number, height: number) => void;
}

/** Paints lit sand on a canvas, or returns null where the browser can't. */
export function createSand(canvas: HTMLCanvasElement, drawPrint: (pen: CanvasRenderingContext2D) => void): Sand | null {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Sand shader:', gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const uniforms = new Map<string, WebGLUniformLocation | null>();
  const at = (name: string) => {
    if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(program, name));
    return uniforms.get(name)!;
  };

  const texture = (unit: number, name: string, wrap: number) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.uniform1i(at(name), unit);
  };
  const dent = (unit: number, size: number, relief: Float32Array) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, size, size, 0, gl.RG, gl.FLOAT, relief);
  };

  texture(0, 'uNoise', gl.REPEAT);
  const noise = new Uint8Array(256 * 256 * 4);
  // The same sand every visit: a fixed seed, not Math.random.
  let seed = 7;
  for (let i = 0; i < noise.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise[i] = seed >>> 24;
  }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise);
  texture(1, 'uPrint', gl.CLAMP_TO_EDGE);
  dent(1, RELIEF, makeRelief(RELIEF, drawPrint, 11));
  texture(2, 'uDrawn', gl.CLAMP_TO_EDGE);
  dent(2, 1, new Float32Array(2));

  let drawn = '';
  const place = new Float32Array(MOST_PRINTS * 4);
  const step = new Float32Array(MOST_PRINTS * 4);
  gl.uniform3fv(at('uInk'), rgb(0xf04e30));

  return {
    draw(scene, width, height) {
      const scale = Math.min(window.devicePixelRatio, 2, Math.sqrt(MOST_PIXELS / (width * height)));
      const [w, h] = [Math.round(width * scale), Math.round(height * scale)];
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);

      const prints = scene.prints.filter(({ x, depth, size }) => depth > 0 && x > -size && x < width + size);
      prints.slice(-MOST_PRINTS).forEach(({ x, y, size, turn, left, depth, ink, wave = 0 }, i) => {
        place.set([x, y, size, (turn * Math.PI) / 180], i * 4);
        step.set([left ? 1 : -1, depth, ink, wave], i * 4);
      });
      gl.uniform1i(at('uCount'), Math.min(prints.length, MOST_PRINTS));
      gl.uniform4fv(at('uPlace'), place);
      gl.uniform4fv(at('uStep'), step);

      const { drawing } = scene;
      if (drawing && drawing.key !== drawn) {
        dent(2, DRAWING_RELIEF, reliefOf(drawing));
        drawn = drawing.key;
      }
      gl.uniform4f(at('uDrawing'), drawing?.x ?? 0, drawing?.y ?? 0, drawing?.size ?? 1, drawing?.depth ?? 0);
      gl.uniform3fv(at('uDrawingInk'), drawing?.ink ? rgb(drawing.ink) : [0, 0, 0]);

      const { above, below } = scene;
      const skies: Sky[] = [scene, above ?? scene, below ?? scene];
      const colours = skies.map(({ hour }) => atHour(hour));
      const each = (name: string, read: (i: number) => number[]) =>
        gl.uniform3fv(
          at(name),
          skies.flatMap((_, i) => read(i)),
        );
      each('uSand', (i) => colours[i]!.sand);
      each('uShade', (i) => colours[i]!.shade);
      each('uGlow', (i) => colours[i]!.glow);
      each('uLight', (i) => [skies[i]!.light.x, skies[i]!.light.y, skies[i]!.light.height]);
      gl.uniform1fv(
        at('uReach'),
        skies.map(({ reach = 0 }) => reach),
      );
      gl.uniform2f(at('uFade'), above?.over ?? 0, below?.over ?? 0);
      gl.uniform2f(at('uSize'), width, h / scale);
      gl.uniform1f(at('uScale'), scale);
      gl.uniform2f(at('uCamera'), scene.camera?.x ?? 0, scene.camera?.y ?? 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
