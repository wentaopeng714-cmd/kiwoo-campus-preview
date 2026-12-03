const tau = Math.PI * 2;

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext('2d')];
}

export function spectrumPoster() {
  const [canvas, ctx] = surface(900, 860);
  ctx.save();
  ctx.translate(450, 430);
  ctx.rotate(-.12);
  ctx.strokeStyle = '#565575';
  ctx.lineWidth = 1.2;
  for (let at = -336; at <= 336; at += 56) {
    ctx.beginPath();
    ctx.moveTo(at, -350);
    ctx.lineTo(at, 350);
    ctx.moveTo(-350, at);
    ctx.lineTo(350, at);
    ctx.stroke();
  }
  const inks = ['#6a68ff', '#9875ff', '#ef8bc7', '#f3c980', '#d5f47b', '#8bf0de'];
  for (let track = 0; track < 67; track++) {
    const lane = track / 66, radius = 72 + lane * 250;
    ctx.lineWidth = 2.3 + (track % 6 === 0 ? 1.45 : 0);
    ctx.strokeStyle = inks[Math.min(inks.length - 1, Math.floor(lane * inks.length))];
    ctx.globalAlpha = .84 + .16 * Math.sin(track * 1.2);
    ctx.beginPath();
    for (let step = 0; step <= 238; step++) {
      const a = tau * step / 238;
      const crease = .40 * Math.sin(a * 3 - lane * 2.8);
      const torsion = a + .31 * Math.sin(a + lane * 1.7);
      const x = Math.cos(torsion) * radius * (1 + crease) + Math.sin(a * 2 + lane) * 35;
      const y = Math.sin(torsion) * radius * (.86 - crease) + Math.cos(a * 2 - lane * 4.6) * 56;
      if (step === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#d9f693';
  for (const [x, y] of [[-340, -340], [340, -340], [-340, 340], [340, 340]]) {
    ctx.fillRect(x - 11, y - 1, 22, 2.5);
    ctx.fillRect(x - 1, y - 11, 2.5, 22);
  }
  ctx.restore();
  return canvas;
}

export function refractedLamp() {
  const [canvas, ctx] = surface(900, 960);
  ctx.translate(450, 40);
  const foot = ctx.createRadialGradient(2, 814, 32, 2, 814, 184);
  foot.addColorStop(0, '#a9d5db8a');
  foot.addColorStop(1, '#68838f00');
  ctx.save();
  ctx.translate(0, 814);
  ctx.scale(1, .20);
  ctx.translate(0, -814);
  ctx.fillStyle = foot;
  ctx.fillRect(-192, 630, 384, 367);
  ctx.restore();

  const chrome = ctx.createLinearGradient(-135, 0, 145, 0);
  chrome.addColorStop(0, '#3d506f');
  chrome.addColorStop(.23, '#acc7d1');
  chrome.addColorStop(.46, '#edf7e4');
  chrome.addColorStop(.61, '#7791ad');
  chrome.addColorStop(1, '#475477');
  ctx.fillStyle = chrome;
  ctx.beginPath();
  ctx.ellipse(12, 805, 144, 29, 0, 0, tau);
  ctx.fill();
  ctx.fillStyle = '#cbd9c480';
  ctx.beginPath();
  ctx.ellipse(12, 798, 126, 19, 0, 0, tau);
  ctx.fill();
  const stem = ctx.createLinearGradient(-13, 0, 36, 0);
  stem.addColorStop(0, '#3e5677');
  stem.addColorStop(.48, '#e6f5db');
  stem.addColorStop(1, '#8189a9');
  ctx.fillStyle = stem;
  ctx.fillRect(-12, 361, 38, 445);

  const lampProfile = (angle, height) => {
    const petal = Math.cos(angle * 16 - height * 2.7);
    const radius = (47 + 265 * height ** 1.31) * (1 + petal * (.042 + .055 * height));
    const depth = Math.sin(angle) * radius;
    const x = Math.cos(angle) * radius + Math.sin(height * 3.9) * 10;
    const y = 128 + 322 * height + petal * 12 * height + depth * .205;
    return [x, y, depth];
  };
  const panels = [];
  const sides = 128, levels = 34;
  for (let row = 0; row < levels; row++) {
    const height = row / levels, upper = (row + 1) / levels;
    for (let side = 0; side < sides; side++) {
      const a = tau * side / sides, b = tau * (side + 1) / sides;
      const corners = [lampProfile(a, height), lampProfile(b, height), lampProfile(b, upper), lampProfile(a, upper)];
      const foldedLight = .48 + .30 * Math.cos(a * 16 - height * 2.7 - .8) + .21 * Math.sin(a - .61);
      const shine = foldedLight * .62 + height * .19;
      const rim = Math.max(0, (height - .97) * 30);
      const r = 53 + 190 * shine + 56 * rim;
      const g = 81 + 168 * shine + 31 * rim;
      const blue = 128 + 86 * shine - 43 * height;
      panels.push({ corners, depth: (corners[0][2] + corners[2][2]) * .5,
        fill: 'rgb(' + [r, g, blue].map(channel => Math.round(Math.min(255, channel))).join(',') + ')' });
    }
  }
  panels.sort((a, b) => a.depth - b.depth);
  for (const { corners, fill } of panels) {
    ctx.beginPath();
    ctx.moveTo(corners[0][0], corners[0][1]);
    for (const [x, y] of corners.slice(1)) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = fill;
    ctx.lineWidth = 1.1;
    ctx.fill();
    ctx.stroke();
  }
  return canvas;
}
