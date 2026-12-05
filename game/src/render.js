// Starlight Charter: everything the player sees. A camera that follows the ship over a
// seeded starfield and nebulae, code-drawn planets with their own palettes, the station,
// the ship with its engine flame, and the whole interface: fuel and hull, cargo, the
// mission log, the objective, a minimap, and the title, pause, lost and complete screens.

import { FUEL, PLANETS, STAR, STATION, WORLD } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const TAU = Math.PI * 2;
const FONT = "'Courier New', ui-monospace, monospace";

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function buildStars(random, count, width, height) {
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: random() * width,
      y: random() * height,
      size: 0.6 + random() * 1.6,
      bright: 0.35 + random() * 0.65,
      twinkle: random() * TAU,
    });
  }
  return stars;
}

function buildNebulae(random) {
  const hues = ['#1b3a6b', '#4a235a', '#0f4a44', '#5a2a1a', '#233a5e', '#3a1a4a'];
  const blobs = [];
  for (let i = 0; i < 6; i += 1) {
    blobs.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      radius: 320 + random() * 420,
      color: hues[i % hues.length],
    });
  }
  return blobs;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const fieldRandom = createRandom(20261204);
  const layers = [
    { factor: 0.15, stars: buildStars(fieldRandom, 130, 1600, 1000) },
    { factor: 0.35, stars: buildStars(fieldRandom, 110, 1600, 1000) },
    { factor: 0.6, stars: buildStars(fieldRandom, 80, 1600, 1000) },
  ];
  const nebulae = buildNebulae(fieldRandom);

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width, height };
  }

  function cameraFor(state, view, focus) {
    const centre = focus ?? state.ship;
    const maxX = Math.max(0, WORLD.width - view.width);
    const maxY = Math.max(0, WORLD.height - view.height);
    return {
      x: clamp(centre.x - view.width / 2, 0, maxX),
      y: clamp(centre.y - view.height / 2, 0, maxY),
    };
  }

  function drawStarfield(cam, view, time) {
    ctx.fillStyle = '#04060d';
    ctx.fillRect(0, 0, view.width, view.height);
    for (const layer of layers) {
      for (const star of layer.stars) {
        const x = (((star.x - cam.x * layer.factor) % view.width) + view.width) % view.width;
        const y = (((star.y - cam.y * layer.factor) % view.height) + view.height) % view.height;
        const twinkle = 0.75 + 0.25 * Math.sin(time * 1.4 + star.twinkle);
        ctx.globalAlpha = star.bright * twinkle;
        ctx.fillStyle = '#dfeaff';
        ctx.fillRect(x, y, star.size, star.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawNebulae(cam) {
    for (const blob of nebulae) {
      const x = blob.x - cam.x;
      const y = blob.y - cam.y;
      if (x < -blob.radius || x > 1600 + blob.radius || y < -blob.radius || y > 1200 + blob.radius) continue;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, blob.radius);
      gradient.addColorStop(0, blob.color);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, blob.radius, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(cam, time) {
    const x = STAR.x - cam.x;
    const y = STAR.y - cam.y;
    const pulse = 1 + 0.03 * Math.sin(time * 0.8);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, STAR.radius * 2.6);
    glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
    glow.addColorStop(0.45, 'rgba(255, 150, 60, 0.18)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, STAR.radius * 2.6, 0, TAU);
    ctx.fill();
    const body = ctx.createRadialGradient(x - 30, y - 30, 10, x, y, STAR.radius * pulse);
    body.addColorStop(0, '#fff6d8');
    body.addColorStop(0.55, '#ffd76a');
    body.addColorStop(1, '#ff8c2e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, STAR.radius * pulse, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 246, 216, 0.9)';
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SOLACE', x, y + STAR.radius + 22);
  }

  function drawPlanet(cam, planet, time) {
    const x = planet.x - cam.x;
    const y = planet.y - cam.y;
    const r = planet.radius;
    if (x < -r - 80 || x > 1600 + r + 80 || y < -r - 80 || y > 1200 + r + 80) return;
    const glow = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.7);
    glow.addColorStop(0, planet.light + '44');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.7, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    const body = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r * 1.15);
    body.addColorStop(0, planet.light);
    body.addColorStop(0.45, planet.base);
    body.addColorStop(1, planet.dark);
    ctx.fillStyle = body;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.fillStyle = planet.band;
    ctx.globalAlpha = 0.55;
    const drift = Math.sin(time * 0.12 + planet.shimmer) * 6;
    ctx.fillRect(x - r, y - r * 0.45 + drift, r * 2, r * 0.16);
    ctx.fillRect(x - r, y + r * 0.1 - drift, r * 2, r * 0.12);
    ctx.fillRect(x - r, y + r * 0.5 + drift * 0.5, r * 2, r * 0.1);
    ctx.globalAlpha = 1;
    if (planet.key === 'cinder') {
      ctx.fillStyle = '#ffd23c';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(x - r * 0.3, y + r * 0.2, 4, 0, TAU);
      ctx.arc(x + r * 0.35, y - r * 0.3, 3, 0, TAU);
      ctx.arc(x + r * 0.1, y + r * 0.5, 2.5, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (planet.key === 'brine') {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(x - r * 0.2, y - r * 0.25, r * 0.55, r * 0.14, -0.3, 0, TAU);
      ctx.ellipse(x + r * 0.25, y + r * 0.3, r * 0.45, r * 0.12, 0.25, 0, TAU);
      ctx.stroke();
    }
    if (planet.key === 'glaciem') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(x, y - r * 0.82, r * 0.6, r * 0.2, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    if (planet.key === 'glaciem' || planet.key === 'umbra') {
      ctx.strokeStyle = planet.key === 'glaciem' ? 'rgba(210,230,255,0.55)' : 'rgba(177,140,255,0.4)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.45, r * 0.32, -0.35, 0, TAU);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = planet.charted ? '#8fe08a' : '#ffe27a';
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(planet.name.toUpperCase(), x, y + r + 22);
    if (planet.charted) {
      ctx.strokeStyle = '#8fe08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r + 10, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#8fe08a';
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText('CHARTED ✓', x, y + r + 40);
    } else {
      ctx.fillStyle = 'rgba(255,226,122,0.9)';
      ctx.font = `700 12px ${FONT}`;
      ctx.fillText('UNCHARTED — press E to scan', x, y + r + 40);
    }
    for (const node of planet.nodes) {
      if (node.taken) continue;
      const nx = node.x - cam.x;
      const ny = node.y - cam.y;
      const bob = Math.sin(time * 2 + node.x * 0.01) * 3;
      ctx.fillStyle = node.kind === 'relic' ? '#c9a0ff' : '#ffe27a';
      ctx.beginPath();
      ctx.arc(nx, ny + bob, 7, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,226,122,0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(nx, ny + bob, 11, 0, TAU);
      ctx.stroke();
    }
  }

  function drawStation(cam, state, time) {
    const x = STATION.x - cam.x;
    const y = STATION.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(time * 0.25);
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, STATION.radius, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-STATION.radius, 0);
    ctx.lineTo(STATION.radius, 0);
    ctx.moveTo(0, -STATION.radius);
    ctx.lineTo(0, STATION.radius);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#d6ecff';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#9fd8ff';
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('HEARTHGATE', x, y - STATION.radius - 12);
    if (state.docked) {
      ctx.strokeStyle = 'rgba(127,224,255,0.5)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, STATION.dockRange, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawAsteroids(cam, state) {
    for (const rock of state.asteroids) {
      const x = rock.x - cam.x;
      const y = rock.y - cam.y;
      if (x < -60 || x > 1600 + 60 || y < -60 || y > 1200 + 60) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rock.rotation);
      ctx.fillStyle = '#6e6257';
      ctx.strokeStyle = '#3d362e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const points = 8;
      for (let i = 0; i <= points; i += 1) {
        const angle = (i / points) * TAU;
        const wobble = 1 + 0.18 * Math.sin(i * 2.7 + rock.radius);
        const px = Math.cos(angle) * rock.radius * wobble;
        const py = Math.sin(angle) * rock.radius * wobble;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPods(cam, state, time) {
    for (const pod of state.pods) {
      if (pod.taken) continue;
      const x = pod.x - cam.x;
      const y = pod.y - cam.y;
      const bob = Math.sin(time * 2 + pod.bob) * 3;
      ctx.fillStyle = '#7ae0ff';
      ctx.beginPath();
      ctx.arc(x, y + bob, 6, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(122,224,255,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y + bob, 10, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#7ae0ff';
      ctx.font = `700 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('FUEL', x, y + bob - 14);
    }
  }

  function drawShip(cam, state, view, time) {
    const ship = state.ship;
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle + Math.PI / 2);
    if (view.thrusting) {
      const flicker = 14 + 8 * Math.sin(time * 40);
      const flame = ctx.createLinearGradient(0, 12, 0, 12 + flicker + 14);
      flame.addColorStop(0, '#ffe27a');
      flame.addColorStop(0.5, '#ff9a3c');
      flame.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, 12 + flicker + 14);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e8eef7';
    ctx.strokeStyle = '#7ae0ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(13, 12);
    ctx.lineTo(5, 7);
    ctx.lineTo(-5, 7);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1b3a6b';
    ctx.beginPath();
    ctx.arc(0, -6, 4, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (state.scanTarget && state.scanProgress > 0) {
      ctx.strokeStyle = '#7ae0ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + state.scanProgress * TAU);
      ctx.stroke();
      ctx.fillStyle = '#7ae0ff';
      ctx.font = `700 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`SCANNING ${state.scanTarget.name.toUpperCase()}… ${Math.round(state.scanProgress * 100)}%`, x, y - 44);
    }
  }

  function drawParticles(cam, state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - cam.x, p.y - cam.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawBar(x, y, width, label, fraction, color) {
    ctx.fillStyle = 'rgba(4,10,20,0.72)';
    ctx.fillRect(x - 8, y - 8, width + 130, 52);
    ctx.strokeStyle = 'rgba(122,224,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 8, y - 8, width + 130, 52);
    ctx.fillStyle = '#cfe9ff';
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y + 4);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + 52, y - 5, width, 12);
    ctx.fillStyle = color;
    ctx.fillRect(x + 52, y - 5, width * clamp(fraction, 0, 1), 12);
    ctx.fillStyle = '#dfeaff';
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(fraction * 100)}`, x + 52 + width + 34, y + 5);
  }

  function drawHud(state, view, best) {
    const charted = state.planets.filter((p) => p.charted).length;
    drawBar(16, 24, 130, 'FUEL', state.fuel / FUEL.max, state.fuel <= FUEL.lowWarn ? '#ff5a3c' : '#ffb347');
    drawBar(16, 84, 130, 'HULL', state.hull / 100, state.hull <= 30 ? '#ff5a3c' : '#7ae0ff');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe27a';
    ctx.font = `700 15px ${FONT}`;
    const objective = state.won
      ? 'SURVEY COMPLETE — THE KESTREL IS HOME'
      : charted === state.planets.length
        ? 'ALL WORLDS CHARTED — RETURN TO HEARTHGATE'
        : `OBJECTIVE: CHART ${state.planets.length} WORLDS — ${charted}/${state.planets.length}`;
    ctx.fillText(objective, view.width / 2, 30);
    ctx.fillStyle = '#cfe9ff';
    ctx.font = `400 12px ${FONT}`;
    ctx.fillText('W thrust · A/D steer · S brake · E scan · click to set course · P pause · M mute', view.width / 2, 50);

    const panelX = view.width - 236;
    ctx.fillStyle = 'rgba(4,10,20,0.72)';
    ctx.fillRect(panelX - 8, 12, 228, 108);
    ctx.strokeStyle = 'rgba(122,224,255,0.35)';
    ctx.strokeRect(panelX - 8, 12, 228, 108);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe27a';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`CREDITS  ${state.credits}`, panelX + 6, 34);
    ctx.font = `400 12px ${FONT}`;
    const cargo = [
      ['He-3', state.cargo.helium, '#9fc6e8'],
      ['Ore', state.cargo.ore, '#f2c14e'],
      ['Crystal', state.cargo.crystal, '#5fd6cf'],
      ['Sample', state.cargo.sample, '#8fe08a'],
      ['Relic', state.cargo.relic, '#b18cff'],
    ];
    cargo.forEach(([name, count, color], i) => {
      const y = 56 + i * 13;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(panelX + 12, y - 4, 4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#dfeaff';
      ctx.fillText(`${name}`, panelX + 24, y);
      ctx.textAlign = 'right';
      ctx.fillText(`× ${count}`, panelX + 204, y);
      ctx.textAlign = 'left';
    });

    const logLines = state.log.slice(-5);
    ctx.fillStyle = 'rgba(4,10,20,0.66)';
    ctx.fillRect(8, view.height - 24 - logLines.length * 18, 560, logLines.length * 18 + 12);
    ctx.font = `400 12px ${FONT}`;
    ctx.textAlign = 'left';
    logLines.forEach((entry, i) => {
      const y = view.height - 16 - (logLines.length - 1 - i) * 18;
      ctx.fillStyle = i === logLines.length - 1 ? '#ffe27a' : '#9fc3dd';
      ctx.fillText(`[${entry.at}] ${entry.text}`, 16, y);
    });

    if (state.docked && !state.won) {
      ctx.fillStyle = '#7ae0ff';
      ctx.font = `700 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('DOCKED AT HEARTHGATE — REFUELLING · REPAIRING', view.width / 2, view.height - 24);
    }
    if (state.fuel <= FUEL.lowWarn && !state.docked && Math.sin(state.time * 6) > 0) {
      ctx.fillStyle = '#ff5a3c';
      ctx.font = `700 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('⚠ LOW FUEL — HEAD FOR HEARTHGATE OR A FUEL POD', view.width / 2, view.height - 24);
    }
    drawMinimap(state, view);
  }

  function drawMinimap(state, view) {
    const mapW = 200;
    const mapH = 136;
    const x0 = view.width - mapW - 16;
    const y0 = view.height - mapH - 16;
    const scaleX = mapW / WORLD.width;
    const scaleY = mapH / WORLD.height;
    ctx.fillStyle = 'rgba(4,10,20,0.72)';
    ctx.fillRect(x0 - 6, y0 - 6, mapW + 12, mapH + 12);
    ctx.strokeStyle = 'rgba(122,224,255,0.35)';
    ctx.strokeRect(x0 - 6, y0 - 6, mapW + 12, mapH + 12);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(x0 + STAR.x * scaleX, y0 + STAR.y * scaleY, 5, 0, TAU);
    ctx.fill();
    for (const planet of state.planets) {
      ctx.fillStyle = planet.base;
      ctx.beginPath();
      ctx.arc(x0 + planet.x * scaleX, y0 + planet.y * scaleY, planet.charted ? 5 : 4, 0, TAU);
      ctx.fill();
      if (planet.charted) {
        ctx.strokeStyle = '#8fe08a';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x0 + planet.x * scaleX, y0 + planet.y * scaleY, 7, 0, TAU);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#9fd8ff';
    ctx.fillRect(x0 + STATION.x * scaleX - 3, y0 + STATION.y * scaleY - 3, 6, 6);
    const ship = state.ship;
    ctx.save();
    ctx.translate(x0 + ship.x * scaleX, y0 + ship.y * scaleY);
    ctx.rotate(ship.angle + Math.PI / 2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#9fc3dd';
    ctx.font = `700 10px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('THE VERGE', x0, y0 - 10);
  }

  function drawOverlay(view, title, lines, accent) {
    ctx.fillStyle = 'rgba(2,4,10,0.62)';
    ctx.fillRect(0, 0, view.width, view.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = `700 44px ${FONT}`;
    ctx.fillText(title, view.width / 2, view.height / 2 - 90);
    ctx.fillStyle = '#dfeaff';
    ctx.font = `400 16px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillText(line, view.width / 2, view.height / 2 - 40 + i * 26);
    });
  }

  function drawTitle(state, view, best) {
    ctx.fillStyle = 'rgba(2,4,10,0.55)';
    ctx.fillRect(0, 0, view.width, view.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe27a';
    ctx.font = `700 54px ${FONT}`;
    ctx.fillText('STARLIGHT CHARTER', view.width / 2, view.height / 2 - 130);
    ctx.fillStyle = '#7ae0ff';
    ctx.font = `400 19px ${FONT}`;
    ctx.fillText('Chart the six worlds of the Verge — and bring the Kestrel home.', view.width / 2, view.height / 2 - 92);
    ctx.fillStyle = '#dfeaff';
    ctx.font = `400 15px ${FONT}`;
    const lines = [
      'W / ↑ thrust      A / D or ← / → steer      S / ↓ brake',
      'Hold E near a world to scan it · fly through glowing nodes to collect',
      'Fuel burns when you thrust — dock at Hearthgate or grab a fuel pod',
      'Click anywhere to set a course · asteroids hurt · chart all six, then come home',
    ];
    lines.forEach((line, i) => {
      ctx.fillText(line, view.width / 2, view.height / 2 - 44 + i * 26);
    });
    if (Math.sin(state.time * 3) > -0.2) {
      ctx.fillStyle = '#ffe27a';
      ctx.font = `700 20px ${FONT}`;
      ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', view.width / 2, view.height / 2 + 96);
    }
    if (best > 0) {
      ctx.fillStyle = '#9fc3dd';
      ctx.font = `400 14px ${FONT}`;
      ctx.fillText(`Best survey so far: ${best} credits`, view.width / 2, view.height / 2 + 128);
    }
  }

  function drawStats(state, view, lines) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#dfeaff';
    ctx.font = `400 16px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillText(line, view.width / 2, view.height / 2 + 64 + i * 26);
    });
  }

  function statsLines(state) {
    const charted = state.planets.filter((p) => p.charted).length;
    const minutes = Math.floor(state.time / 60);
    const seconds = Math.floor(state.time % 60);
    return [
      `Worlds charted: ${charted} / ${state.planets.length}`,
      `Credits earned: ${state.credits}`,
      `Cargo — helium-3 ×${state.cargo.helium} · ore ×${state.cargo.ore} · crystals ×${state.cargo.crystal} · samples ×${state.cargo.sample} · relics ×${state.cargo.relic}`,
      `Mission time: ${minutes}:${String(seconds).padStart(2, '0')} · Fuel left: ${Math.round(state.fuel)}% · Hull: ${Math.max(0, Math.round(state.hull))}%`,
    ];
  }

  return {
    /** Turn a screen point (CSS pixels, as a click reports) into a world point. */
    toWorld(state, screenX, screenY) {
      const size = { width: canvas.clientWidth, height: canvas.clientHeight };
      const cam = cameraFor(state, size);
      return { x: screenX + cam.x, y: screenY + cam.y };
    },
    draw(state, screen, best, view) {
      const size = resize();
      // The title frames the star and the station, not the parked ship.
      const focus = screen === SCREEN_TITLE ? { x: 1850, y: 1500 } : state.ship;
      const cam = cameraFor(state, size, focus);
      const time = state.time;
      drawStarfield(cam, size, time);
      drawNebulae(cam);
      drawStar(cam, time);
      for (const planet of state.planets) drawPlanet(cam, planet, time);
      drawStation(cam, state, time);
      drawAsteroids(cam, state);
      drawPods(cam, state, time);
      drawParticles(cam, state);
      drawShip(cam, state, view, time);
      if (screen === SCREEN_TITLE) {
        drawTitle(state, size, best);
      } else if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        drawHud(state, size, best);
        if (screen === SCREEN_PAUSED) {
          drawOverlay(size, 'PAUSED', ['Press P or Enter to keep flying', 'M mutes the sound'], '#7ae0ff');
        }
      } else if (screen === SCREEN_OVER) {
        drawHud(state, size, best);
        const reason = state.overReason === 'hull'
          ? 'The Kestrel broke apart on the rocks of the Verge.'
          : 'Out of fuel, the Kestrel drifts silent between the stars.';
        drawOverlay(size, 'MISSION LOST', [reason, '', 'Press Enter to fly again'], '#ff5a3c');
        drawStats(state, size, statsLines(state));
      } else if (screen === SCREEN_WIN) {
        drawHud(state, size, best);
        drawOverlay(size, 'SURVEY COMPLETE', ['Every world of the Verge is charted. The Kestrel is home.', '', 'Press Enter to fly again'], '#8fe08a');
        drawStats(state, size, statsLines(state));
      }
    },
  };
}

export { PLANETS };
