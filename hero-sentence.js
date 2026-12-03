import { clamp, mix, random, smooth } from './scene.js';
import { BRUSH_LENGTH, BRUSH_TOP, brushCenter, brushProjection, flowResponse } from './brush-stroke.js?v=20261203-ink-flow';

const PLAY_AT = 2.75;
const LETTER_COLOR = [.94, .94, .86];
const FIELD_COLOR = [.69, .96, .46];
const FIELD_EDGE = [.51, .89, .94];
const FLIGHT_COLOR = [.91, 1, .61];

function sampleLetters(letters, label, view) {
  const bounds = label.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return null;
  const scale = 1.8;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(bounds.width * scale);
  canvas.height = Math.ceil(bounds.height * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;

  const style = getComputedStyle(label);
  context.scale(scale, scale);
  context.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
  context.fillStyle = '#fff';
  const metrics = context.measureText('用');
  const ascent = metrics.fontBoundingBoxAscent ?? parseFloat(style.fontSize) * .86;
  const descent = metrics.fontBoundingBoxDescent ?? parseFloat(style.fontSize) * .14;
  const edges = [];
  for (const letter of letters) {
    const box = letter.getBoundingClientRect();
    const x = box.left - bounds.left;
    const y = box.top - bounds.top;
    context.fillText(letter.textContent, x, y + (box.height + ascent - descent) * .5);
    edges.push((box.left + box.width * .5) / view.width);
  }

  const alpha = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const mask = [];
  for (let i = 3; i < alpha.length; i += 4) {
    if (alpha[i] > 69) mask.push((i - 3) / 4);
  }
  return mask.length ? { bounds, scale, width: canvas.width, mask, edges } : null;
}

function makeFormation(letters, label, view, origin) {
  const text = sampleLetters(letters, label, view);
  if (!text) return null;
  const count = view.portrait ? 4300 : 8600;
  const points = new Float32Array(count * 9);
  const delays = text.edges.map(x => .025 + Math.min(.36, Math.abs(x - origin.x) * 1.18));
  const randomize = random(314159);

  for (let i = 0; i < count; i++) {
    const index = text.mask[Math.floor(randomize() * text.mask.length)];
    const x = (text.bounds.left + (index % text.width + randomize()) / text.scale) / view.width;
    const y = (text.bounds.top + (Math.floor(index / text.width) + randomize()) / text.scale) / view.height;
    const seed = randomize();
    const angle = randomize() * Math.PI * 2;
    const distance = .010 + randomize() ** .78 * .103;
    const j = i * 9;
    points[j] = x;
    points[j + 1] = y;
    points[j + 2] = .025 + Math.min(.36, Math.abs(x - origin.x) * 1.18) + seed * .08;
    points[j + 3] = (Math.cos(angle) * distance + .038) / view.aspect;
    points[j + 4] = Math.sin(angle) * distance * (seed < .76 ? .48 : .79);
    points[j + 5] = .48 + randomize() ** 1.23 * 5.65;
    points[j + 6] = randomize();
    points[j + 7] = .52 + randomize() * .43;
    points[j + 8] = seed;
  }

  const trigger = {
    left: text.bounds.left / view.width,
    top: text.bounds.top / view.height,
    w: text.bounds.width / view.width,
    h: text.bounds.height / view.height,
  };
  return { points, count, trigger, delays, width: view.width, height: view.height };
}

export function createHeroSentence(button) {
  const label = button.querySelector('.sentence-letters');
  const letters = Array.from(label.textContent, character => {
    const span = document.createElement('span');
    span.textContent = character;
    return span;
  });
  label.replaceChildren(...letters);

  const data = new Float32Array(8600 * 5);
  const draw = { data, count: 0, color: [...LETTER_COLOR], accent: [...LETTER_COLOR], paper: 0 };
  const ink = { x: .55, y: .72, center: BRUSH_TOP, level: 0, heat: 0, hue: .54, bendX: 0, bendY: 0, transfer: 0, move: 1 };
  const brushPoint = {}, destination = {}, deflected = {};
  let current = null, formation = null, phase = 'text', brush = null, projector = null;
  let started = 0, lastNear = 0, returnStarted = 0, heldPointer = null;
  let point = null, near = false, strokeHitPath = [];
  let lastMove = 0, bendX = 0, bendY = 0, hue = .54;

  function setPhase(next) {
    if (phase === next) return;
    phase = next;
    button.dataset.phase = next;
  }

  function reset() {
    if (phase === 'text') return;
    for (const letter of letters) letter.style.opacity = '';
    formation = null;
    near = false;
    point = null;
    heldPointer = null;
    ink.heat = ink.level = 0;
    ink.bendX = ink.bendY = bendX = bendY = 0;
    ink.hue = hue = .54;
    lastMove = 0;
    draw.count = 0;
    setPhase('text');
  }

  function fieldPoint(p) {
    if (!p || !formation || phase !== 'playing' || current.chapter > .62) return null;
    for (const vertex of strokeHitPath) {
      if (Math.hypot((p.x - vertex.x) * current.aspect, p.y - vertex.y) < .106) return p;
    }
    const { trigger } = formation;
    const u = (p.x - trigger.left) / trigger.w, v = (p.y - trigger.top) / trigger.h;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    const y = BRUSH_TOP - mix(.62, 4.38, u) + (.5 - v) * .34;
    const [x,z] = brushCenter(y,brush.compact);
    return projector(x,y,z);
  }

  function inputPoint(event) {
    return !current || (event.type === 'click' && event.detail === 0)
      ? null
      : { x: event.clientX / current.width, y: event.clientY / current.height };
  }

  function activate(origin, now) {
    if (!current || !brush || current.chapter > .19) return;
    if (phase === 'playing') {
      const position = fieldPoint(origin) ?? strokeHitPath[4];
      if (position) {
        point = position;
        ink.heat = .85;
        bendX = .65;
        bendY = -.32;
        hue = (hue + .51) % 1;
        lastMove = lastNear = now;
      }
      return;
    }
    if (phase !== 'text') return;
    const rect = button.getBoundingClientRect();
    const start = origin ?? {
      x: (rect.left + rect.width / 2) / current.width,
      y: (rect.top + rect.height / 2) / current.height,
    };
    formation = makeFormation(letters, label, current, start);
    if (!formation) return;
    started = lastNear = now;
    setPhase('scatter');
  }

  button.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch' && phase === 'text') activate(inputPoint(event), performance.now());
  });
  button.addEventListener('click', event => activate(inputPoint(event), performance.now()));
  button.addEventListener('keydown', event => {
    if (event.key === 'Escape') reset();
  });

  function move(p, now) {
    if (phase !== 'playing') return;
    const position = fieldPoint(p);
    near = Boolean(position);
    if (!near && heldPointer === null) return;
    const next = position ?? p;
    const elapsed = now - lastMove;
    if (point && elapsed < 170) {
      const speed = 720 / Math.max(11,elapsed);
      const dx = (next.x - point.x) * current.aspect;
      const dy = next.y - point.y;
      const impulse = Math.abs(dx) > .0025 ? dx : dy * .49;
      bendX = mix(bendX,clamp(impulse*speed,-1.25,1.25),.71);
      bendY = mix(bendY,clamp(dy*speed,-1,1),.66);
      if (Math.abs(impulse) > .0025) hue = impulse > 0 ? .98 : .045;
    }
    point = next;
    lastMove = lastNear = now;
  }

  function press(p, id, now) {
    const position = fieldPoint(p);
    if (!position) return false;
    heldPointer = id;
    near = true;
    point = position;
    ink.heat = Math.max(ink.heat,.69);
    hue = (hue + .49) % 1;
    bendX = hue > .50 ? .50 : -.50;
    lastMove = lastNear = now;
    return true;
  }

  function release(id) {
    if (heldPointer === id) heldPointer = null;
  }

  function frame(view, sky, now, dt, reduce) {
    current = view;
    if (!formation) return null;
    if (view.chapter > 1.43 || view.width !== formation.width || view.height !== formation.height) {
      reset();
      return null;
    }

    projector = brushProjection(sky.view);
    const transfer = smooth(.035, 1.02, view.chapter);
    const elapsed = Math.max((now - started) / 1000, PLAY_AT * smooth(.09, .63, view.chapter));
    if (phase === 'scatter' && (reduce || elapsed >= .88)) setPhase('gather');
    if (phase === 'gather' && (reduce || elapsed >= PLAY_AT)) setPhase('playing');
    if (view.chapter > .62) {
      near = false;
      heldPointer = null;
    }
    if (phase === 'playing' && view.chapter < .16 && !near && heldPointer === null && now - lastNear > 12800) {
      returnStarted = now;
      setPhase('returning');
    }

    let age = reduce ? PLAY_AT : Math.min(elapsed, PLAY_AT);
    if (phase === 'returning') {
      age = reduce ? 0 : PLAY_AT * (1 - smooth(0, 1420, now - returnStarted));
      if (age <= 0) {
        reset();
        return null;
      }
    }

    strokeHitPath = [];
    if (view.chapter <= .62 && phase === 'playing') {
      for (let i = 0; i < 22; i++) {
        const y = BRUSH_TOP - .26 - i * .42;
        const [x,z] = brushCenter(y,brush.compact);
        const entry = projector(x,y,z);
        if (entry.y > .09 && entry.y < 1.04) strokeHitPath.push(entry);
      }
    }

    const { points, count, delays } = formation;
    for (let i = 0; i < letters.length; i++) {
      const value = (1 - smooth(delays[i], delays[i] + .18, age)).toFixed(3);
      if (letters[i].style.opacity !== value) letters[i].style.opacity = value;
    }

    const breeze = 1 - Math.exp(-dt * 12);
    const contact = heldPointer !== null ? 1 : near ? .54 + .42 * Math.min(1,Math.abs(bendX)+Math.abs(bendY)) : 0;
    ink.heat += (contact - ink.heat) * (1 - Math.exp(-dt * (contact ? 11.5 : 4.6)));
    ink.bendX += (bendX - ink.bendX) * breeze;
    ink.bendY += (bendY - ink.bendY) * breeze;
    ink.hue += (hue - ink.hue) * (1 - Math.exp(-dt * 7.5));
    const release = Math.exp(-dt * (heldPointer !== null ? 1.8 : 3.9));
    bendX *= release;
    bendY *= release;
    if (point) {
      ink.x += (point.x - ink.x) * breeze;
      ink.y += (point.y - ink.y) * breeze;
    }
    ink.transfer = transfer;
    ink.center = BRUSH_TOP - 1.78 - view.chapter * 5.48;
    ink.level = Math.max(smooth(.91,2.58,age),transfer*.99) * (1 - smooth(.94,1.43,view.chapter));
    ink.move = reduce ? 0 : view.portrait ? .74 : 1;

    // The source grains hand off to the very same vertices that draw the brush.
    const opacity = (1 - smooth(2.26,PLAY_AT,age)) * (1 - smooth(.35,.87,view.chapter));
    if (opacity < .004) return { points:null,ink };

    const grade = smooth(.31, 1.95, age);
    const flightLight = smooth(.09, .35, age) * (1 - smooth(1.12, 2.28, age));
    for (let i = 0; i < 3; i++) {
      draw.color[i] = mix(mix(LETTER_COLOR[i], FIELD_COLOR[i], grade), FLIGHT_COLOR[i], flightLight * .70);
      draw.accent[i] = mix(mix(LETTER_COLOR[i], FIELD_EDGE[i], grade), FLIGHT_COLOR[i], flightLight * .44);
    }
    const {data:bristles,rows,columns}=brush;
    const advance=transfer*5.65;
    for (let i = 0; i < count; i++) {
      const j = i * 9, o = i * 5;
      const seed = points[j + 8];
      const scatter = smooth(points[j + 2], points[j + 2] + .63, age);
      const releaseAge = age - points[j + 2];
      const wake = smooth(.015, .13, releaseAge) * (1 - smooth(.26, .81, releaseAge));
      const gather = smooth(.70 + seed * .34, 2.17 + seed * .50, age);
      const flight = Math.sin(gather * Math.PI);
      const along = (points[j + 5] + advance) * columns / BRUSH_LENGTH;
      const column = Math.floor(along);
      const bristle = Math.floor(points[j + 6] * rows);
      const a = (column * rows + bristle) * 9;
      const b = a + rows * 9;
      const f = along - column;
      brushPoint.x = mix(bristles[a],bristles[b],f);
      brushPoint.y = mix(bristles[a+1],bristles[b+1],f);
      brushPoint.z = mix(bristles[a+2],bristles[b+2],f);
      projector(brushPoint.x,brushPoint.y,brushPoint.z,destination);
      flowResponse(destination.x,destination.y,brushPoint.y,seed,view.aspect,sky.time,ink,deflected);

      const baseX = points[j] + points[j + 3] * scatter;
      const baseY = points[j + 1] + points[j + 4] * scatter;
      const arc = flight * (.044 + .037 * seed);
      const brightness = points[j + 7] + deflected.contact * .33;
      const glint = seed ** 10;
      data[o] = mix(baseX, deflected.x, gather) + arc*.37;
      data[o + 1] = mix(baseY, deflected.y, gather) + arc;
      data[o + 2] = clamp(mix(scatter * (.57 + seed * .47 + glint * flightLight * .34) + wake * .32, brightness, gather)
        + gather * deflected.glow * .22) * opacity;
      data[o + 3] = mix(.72, (view.portrait ? .92 : 1.08) + seed ** 5 * 1.27 + flightLight * glint * 1.46
        + deflected.contact * .56, scatter)
        + wake * (.42 + glint * .56);
      data[o + 4] = clamp(seed * .83 + deflected.contact * .29 + transfer * .16);
    }
    draw.count = count;
    return { points:draw,ink };
  }

  return {
    frame, move, press, release, reset, setBrush: value => { brush = value; },
    activePointer: id => heldPointer === id,
    leave: () => { near = false; },
    hovering: () => near,
  };
}
