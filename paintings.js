import { clamp, mix, random, smooth } from './scene.js';
import { program } from './light.js?v=20261203-stroke';
import { refractedLamp, spectrumPoster } from './modern-designs.js';

// Wikimedia Commons public-domain reproductions, listed in chapter order.
const sources = [
  null,
  'starry-night.webp',        // VanGogh-starry_night_edit.jpg
  'pearl-earring.webp',       // Johannes_Vermeer_-_Girl_with_a_Pearl_Earring_-_670_-_Mauritshuis.jpg
  'apples-and-oranges.webp',  // Paul_Cezanne_Apples_and_Oranges.jpg
];

export async function loadPaintings() {
  const images = await Promise.all(sources.map(async filename => {
    if (!filename) return null;
    const image = new Image();
    image.src = new URL('./assets/paintings/' + filename, import.meta.url).href;
    try {
      await image.decode();
      return image;
    } catch {
      return null;
    }
  }));
  images.push(spectrumPoster(), refractedLamp());
  return images;
}

function samplePigments(image, index, count) {
  const width = image.naturalWidth ?? image.width, height = image.naturalHeight ?? image.height;
  const aspect = width / height;
  const cols = Math.round(Math.sqrt(count * aspect));
  const rows = Math.round(cols / aspect);
  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  // Omit the thin photographic border visible in the Starry Night scan.
  const margin = index === 1 ? .015 : .0025;
  const mx = width * margin, my = height * margin;
  ctx.drawImage(image, mx, my, width - 2 * mx, height - 2 * my, 0, 0, cols, rows);
  const pixels = ctx.getImageData(0, 0, cols, rows).data;
  const light = new Float32Array(cols * rows);
  for (let i = 0; i < light.length; i++) {
    const k = i * 4;
    light[i] = (pixels[k] * .2126 + pixels[k + 1] * .7152 + pixels[k + 2] * .0722) / 255;
  }
  const rand = random(6401 + index * 92);
  const points = new Float32Array(cols * rows * 10);
  let n = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col, pixel = i * 4, lum = light[i];
      const u = (col + .08 + .84 * rand()) / cols, v = (row + .08 + .84 * rand()) / rows;
      const edge = Math.min(u, 1 - u, v, 1 - v);
      const edgeBreak = .024 * Math.sin(u * 37 + v * 21) + .018 * Math.sin(v * 51 - u * 13);
      const grain = rand();
      const edgeAlpha = smooth(-.021, .086, edge + edgeBreak) * mix(.74, 1, grain);
      const silhouette = index === 2 ? .25 * smooth(.115, .25, lum) + .75 * smooth(.16, .42, lum) : 1;
      const opacity = edgeAlpha * silhouette * pixels[pixel + 3] / 255;
      if (opacity === 0 || (opacity < .055 && grain < .96)) continue;
      const dx = light[row * cols + Math.min(cols - 1, col + 1)] - light[row * cols + Math.max(0, col - 1)];
      const dy = light[Math.min(rows - 1, row + 1) * cols + col] - light[Math.max(0, row - 1) * cols + col];
      const slope = Math.hypot(dx, dy);
      const k = n * 10;
      points[k] = u - .5;
      points[k + 1] = v - .5;
      points[k + 2] = clamp(lum + .45 * slope);
      points[k + 3] = pixels[pixel] / 255;
      points[k + 4] = pixels[pixel + 1] / 255;
      points[k + 5] = pixels[pixel + 2] / 255;
      points[k + 6] = opacity;
      points[k + 7] = grain;
      points[k + 8] = -dy / (.060 + slope);
      points[k + 9] = dx / (.060 + slope);
      n++;
    }
  }
  return { points: points.subarray(0, n * 10), aspect, cells: cols * rows };
}

// x, y and width at rest, and the maximum height, in fractions of the viewport.
const framing = [
  null,
  { wide: [.660, .460, .54, .75], phone: [.500, .315, .90, .48] },
  { wide: [.362, .478, .43, .80], phone: [.495, .310, .80, .50] },
  { wide: [.664, .459, .53, .73], phone: [.506, .314, .90, .48] },
];
const accent = [null, [.53, .81, 1], [1, .87, .62], [1, .66, .40], [.83, 1, .57], [1, .90, .65]];
const modernArtwork = [0, 4, 0, 5];

function artworkLayers(draw) {
  return (field, frame, state) => {
    const { index, alpha } = field;
    const design = modernArtwork[index], blend = design ? frame.designBlend[index] : 0;
    const paintingDrawn = blend < .998 && draw(index, field, frame, state, alpha * (1 - blend), blend * .76);
    const designDrawn = blend > .002 && draw(design, field, frame, state, alpha * blend, (1 - blend) * .76);
    return paintingDrawn || designDrawn;
  };
}

function placement(field, view, aspect) {
  const portrait = view.aspect < .90 || (view.width <= 700 && view.height > 520);
  const [x, y, maxWidth, maxHeight] = framing[field.index][portrait ? 'phone' : 'wide'];
  const entering = Math.max(0, -field.progress), leaving = Math.max(0, field.progress);
  const dir = field.index === 2 ? -1 : 1;
  const width = Math.min(maxWidth, maxHeight * aspect / view.aspect) * (1 - .33 * entering + .21 * leaving);
  return [x + dir * (entering * .15 + leaving * .08), y + entering * .15 - leaving * .13, width, width * view.aspect / aspect];
}

const vertex = `precision highp float;
attribute vec3 position, brush;
attribute vec4 pigment;
uniform vec4 framing, pointer, gesture;
uniform vec2 brushAnchor, tapOrigin;
uniform float clock, alpha, ratio, progress, baseSize, mode;
varying mediump vec4 color;
varying mediump vec2 bristle;

vec2 perpendicular(vec2 v) { return vec2(-v.y, v.x); }
void main() {
  float seed = brush.x;
  vec2 p = position.xy;
  vec2 hit = (framing.xy + p * framing.zw - pointer.xy) * vec2(ratio, 1.);
  float radius = length(hit);
  float heat = pointer.z * exp(-dot(hit, hit) * 44.);
  vec2 fromTap = (framing.xy + p * framing.zw - tapOrigin) * vec2(ratio, 1.);
  float ring = (length(fromTap) - gesture.z * .48) * 7.5;
  float tap = exp(-ring * ring) * (1. - gesture.z);
  float breathing = sin(clock * (1. + seed * .33) + p.y * 5.4 + p.x * 7.1 + seed * 3.1);
  float sheen = 0.;
  vec3 tint;
  bool broken = seed > .965;
  if (mode < 1.5) {
    vec2 cloud = p - vec2(-.02, -.12);
    float vortex = exp(-dot(cloud, cloud) * 12.) * (1. - smoothstep(.01, .35, p.y));
    float fold = sin(clock * .77 + p.x * 12. + p.y * 17.);
    p += perpendicular(cloud) * vortex * (.092 * fold + .36 * heat);
    p += brush.yz * (.008 * breathing + .089 * heat) + perpendicular(hit) * heat * .46;
    p += normalize(fromTap + vec2(.0001)) * tap * .036 * sin(radius * 39. - clock * 4.3);
    sheen = .43 * heat + .38 * tap + .14 * vortex * max(0., fold);
    tint = mix(vec3(.35,.83,1.), vec3(1.,.87,.49), smoothstep(.03,.35,pigment.r - pigment.b));
  } else if (mode < 2.5) {
    float side = (hit.x - hit.y * .48) * 2.3;
    float glow = heat * (.62 + .38 * cos(side * 6.));
    float pearl = exp(-dot(p - vec2(.105, .045), p - vec2(.105, .045)) * 870.);
    p += vec2(.009, -.006) * breathing * position.z
      + brush.yz * (.026 * heat + .014 * tap) * mix(.35, 1., seed);
    sheen = glow * .72 + tap * .28 + pearl * (.26 + .48 * heat);
    tint = mix(vec3(.49,.76,1.), vec3(1.,.85,.58), smoothstep(.04,.25,pigment.r - pigment.b));
  } else if (mode < 3.5) {
    float lit = position.z * 1.35 - .45;
    float shift = sin(gesture.w) * .72 + (pointer.x - .5) * (.20 + .42 * pointer.z);
    p.x += shift * lit * (.15 + .22 * pointer.w);
    p.y += (pointer.y - .5) * .075 * lit;
    float fold = sin(p.x * 16. + p.y * 19. - clock * 1.2 + lit * 3.4);
    p += brush.yz * (.009 * breathing + .07 * heat + .025 * tap);
    p += vec2(.75,.39) * fold * lit * (.022 + .061 * heat + .048 * tap);
    sheen = (.24 + .29 * max(0., fold)) * heat + .34 * tap;
    tint = mix(vec3(.64,.91,.81), vec3(1.,.64,.35), smoothstep(.02,.25,pigment.r - pigment.b));
  } else if (mode < 4.5) {
    float scan = sin(p.y * 19.5 - clock * 1.12 + hit.x * 2.6);
    p += vec2(scan * (.011 + .11 * heat), cos(p.x * 17.) * (.01 + .022 * tap));
    p += gesture.xy * heat * .040;
    sheen = heat * (.38 + .50 * max(0.,scan)) + .27 * tap;
    tint = mix(vec3(.82,1.,.47), vec3(.60,.50,1.), .5 + .5 * scan);
  } else {
    float diffusion = .53 + .47 * cos(gesture.w + p.x * 7.2 - p.y * 2.1 + clock * .54);
    p.x += (position.z - .38) * sin(gesture.w) * (.19 + pointer.w * .14);
    p += brush.yz * (.008 * breathing + .053 * heat * diffusion);
    sheen = diffusion * (.12 + .78 * heat) + .41 * tap;
    tint = mix(vec3(.48,.78,1.), vec3(1.,.91,.63), diffusion);
  }
  float edge = .5 - max(abs(position.x), abs(position.y));
  float fray = (1. - smoothstep(.035,.18,edge)) * max(0., seed - .58) * .142;
  p += normalize(position.xy + vec2(.001)) * fray * (.69 + .31 * breathing + .55 * heat);
  if (broken) p += vec2(.024,-.015) * (1. + 1.5 * heat) * breathing;
  vec2 at = framing.xy + p * framing.zw;
  float travel = abs(progress);
  float drawIn = smoothstep(.11 + seed * .46, .64 + seed * .31, travel);
  float bend = p.y * 3.7 + seed * 31. + clock * .41;
  vec2 gather = brushAnchor + vec2(sin(bend) * (.012 + .043 * seed), p.y * .47 + (seed - .5) * .21);
  at = mix(at, gather, drawIn * .96);
  vec3 ink = pow(pigment.rgb,vec3(.89)) * (1.08 + .16 * breathing * seed);
  ink = mix(ink, tint, min(.75, sheen * (.22 + .32 * position.z)));
  ink = mix(ink, mix(vec3(.57,.83,1.),tint,.67),drawIn*.65);
  float light = pigment.a * alpha * (.73 + .27 * seed) * (1. + .51 * sheen);
  color = vec4(ink, min(1.,light) * (1. - drawIn * .24));
  bristle = vec2(mode, sheen);
  gl_PointSize = clamp(baseSize * (.81 + .51 * seed + .32 * sheen) + (broken ? 1.10 : 0.), 1., 6.4);
  gl_Position = vec4(at * vec2(2.,-2.) + vec2(-1.,1.), 0., 1.);
}`;

const fragment = `precision mediump float;
varying vec4 color;
varying vec2 bristle;
void main() {
  vec2 point = gl_PointCoord * 2. - 1.;
  point.y += bristle.x < 1.5 ? point.x * .24 : -.20 * point.x;
  vec2 shape = bristle.x < 2.5 ? vec2(.91,1.03) : vec2(.83,1.14);
  float dist = length(point * shape);
  if (dist >= 1.) discard;
  float weight = 1. - smoothstep(.19,.99,dist);
  float alpha = color.a * weight;
  gl_FragColor = vec4(color.rgb * alpha * (1. + bristle.y * .26), alpha);
}`;

export function webglPaintings(gl, images, compact) {
  const shader = program(gl, vertex, fragment);
  const attrs = [['position', 3, 0], ['pigment', 4, 12], ['brush', 3, 28]].map(
    ([name, size, offset]) => ({ location: gl.getAttribLocation(shader, name), size, offset }),
  );
  const uniforms = Object.fromEntries(['framing', 'pointer', 'gesture', 'brushAnchor', 'tapOrigin',
    'clock', 'alpha', 'ratio', 'progress', 'baseSize', 'mode'].map(name => [name, gl.getUniformLocation(shader, name)]));
  const cache = new Map();
  return artworkLayers((index, field, frame, state, opacity, stir) => {
    if (!images[index]) return false;
    if (!cache.has(index)) {
      const { points, aspect, cells } = samplePigments(images[index], index, compact ? 66000 : 168000);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
      cache.set(index, { buffer, aspect, cells, count: points.length / 10 });
    }
    const { buffer, count, aspect, cells } = cache.get(index);
    const { view, input, sky, time } = frame;
    const box = placement(field, view, aspect);
    const pixels = box[2] * gl.drawingBufferWidth * box[3] * gl.drawingBufferHeight;
    gl.useProgram(shader);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const { location, size, offset } of attrs) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 40, offset);
    }
    gl.uniform4fv(uniforms.framing, box);
    gl.uniform4f(uniforms.pointer, input.x, input.y, input.power, input.grip);
    gl.uniform4f(uniforms.gesture, state.dirX, state.dirY, state.act[1], state.turn);
    gl.uniform2f(uniforms.brushAnchor, sky.axisX, sky.axisY);
    gl.uniform2f(uniforms.tapOrigin, state.origin[2], state.origin[3]);
    gl.uniform1f(uniforms.clock, time);
    gl.uniform1f(uniforms.alpha, opacity);
    gl.uniform1f(uniforms.ratio, view.aspect);
    gl.uniform1f(uniforms.progress, Math.max(Math.abs(field.progress), stir));
    gl.uniform1f(uniforms.baseSize, Math.max(1.37, Math.sqrt(pixels / cells) * 2.00));
    gl.uniform1f(uniforms.mode, index);
    gl.drawArrays(gl.POINTS, 0, count);
    for (const { location } of attrs) gl.disableVertexAttribArray(location);
    return true;
  });
}

export function canvasPaintings(ctx, images) {
  const cache = new Map();
  const css = new Map();
  function color(r, g, b) {
    const levels = 31, ri = Math.round(r * levels), gi = Math.round(g * levels), bi = Math.round(b * levels);
    const key = (ri << 10) | (gi << 5) | bi;
    if (!css.has(key)) css.set(key, 'rgb(' + [ri, gi, bi].map(value => Math.round(value * 255 / levels)).join(',') + ')');
    return css.get(key);
  }
  return artworkLayers((index, field, { view, input, sky, time }, state, opacity, stir) => {
    if (!images[index]) return false;
    if (!cache.has(index)) {
      const { points, aspect, cells } = samplePigments(images[index], index, view.portrait ? 23000 : 31000);
      const colors = [];
      for (let i = 0; i < points.length; i += 10) colors.push(color(points[i + 3], points[i + 4], points[i + 5]));
      cache.set(index, { points, aspect, cells, colors });
    }
    const { points, aspect, cells, colors } = cache.get(index);
    const { width, height } = view;
    const [x, y, w, h] = placement(field, view, aspect);
    const diameter = Math.max(1.05, Math.sqrt(w * width * h * height / cells) * 1.27);
    const travel = Math.max(Math.abs(field.progress), stir);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < points.length; i += 10) {
      const inkX = points[i], inkY = points[i + 1], seed = points[i + 7];
      const ox = (x + inkX * w - input.x) * view.aspect, oy = y + inkY * h - input.y;
      const heat = input.power * Math.exp(-(ox * ox + oy * oy) * 44);
      const breath = Math.sin(time * .84 + inkX * 13 + inkY * 17 + seed * 3);
      const swirl = index === 1 ? -.38 * oy * heat : 0;
      const tilt = field.index === 3 ? Math.sin(state.turn) * (points[i + 2] - .46) * .095 : 0;
      const scan = index === 4 ? Math.sin(inkY * 19.5 - time * 1.12) * (.011 + .11 * heat) : 0;
      const driftX = .013 * breath * seed + heat * points[i + 8] * (index === 2 ? .021 : .067) + swirl + tilt + scan;
      const driftY = .008 * breath * seed + heat * points[i + 9] * (index === 2 ? .022 : .055);
      const assemble = smooth(.11 + seed * .46, .64 + seed * .31, travel);
      const tangent = Math.sin(inkY * 3.7 + seed * 31 + time * .41) * (.012 + .043 * seed);
      const px = mix(x + (inkX + driftX) * w, sky.axisX + tangent, assemble) * width;
      const py = mix(y + (inkY + driftY) * h, sky.axisY + inkY * .47 + (seed - .5) * .21, assemble) * height;
      const size = diameter * (.76 + seed * .36 + .18 * heat);
      ctx.globalAlpha = clamp(points[i + 6] * opacity * (.79 + seed * .20 + .52 * heat) * (1 - assemble * .26));
      ctx.fillStyle = colors[i / 10];
      ctx.fillRect(px - size * .5, py - size * .5, size, size);
      if (heat > .29 && seed > .72) {
        ctx.globalAlpha *= heat * .35;
        ctx.fillStyle = color(...accent[index]);
        ctx.fillRect(px - size * .69, py - size * .27, size * 1.38, size * .62);
      }
    }
    ctx.restore();
    return true;
  });
}
