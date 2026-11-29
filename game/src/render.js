// Drawing only: the night sky, the three-ring moon dial, the dimming veil, and the four
// quiet screens (welcome, turning, breathing, goodnight). The renderer reads the world's
// state and never changes it. Everything is canvas shapes and text: no images, no fonts
// to fetch, nothing over the network.
import { FIELD, FONT, PALETTE } from './config.js';

export const SCREEN_WELCOME = 0;
export const SCREEN_TURN = 1;
export const SCREEN_BREATHE = 2;
export const SCREEN_GOODNIGHT = 3;

const TAU = Math.PI * 2;

function mixColor(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const mixed = pa.map((value, index) => Math.round(value + (pb[index] - value) * t));
  return `rgb(${mixed[0]}, ${mixed[1]}, ${mixed[2]})`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawSky(state) {
    const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, mixColor(PALETTE.duskTop, PALETTE.nightTop, state.dim));
    gradient.addColorStop(1, mixColor(PALETTE.duskBottom, PALETTE.nightBottom, state.dim));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Stars come out as the scene dims.
    for (const star of state.stars) {
      const alpha = 0.15 + state.dim * 0.75 * (0.6 + 0.4 * Math.sin(state.elapsed * 0.4 + star.twinkle));
      ctx.fillStyle = `rgba(238, 241, 248, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(star.x * FIELD.width, star.y * FIELD.height * 0.85, star.size, 0, TAU);
      ctx.fill();
    }
  }

  function drawMark(cx, cy, radius, angle, glyph, settled) {
    const x = cx + Math.sin(angle) * radius;
    const y = cy - Math.cos(angle) * radius;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = settled ? PALETTE.ringSettled : PALETTE.mark;
    if (glyph === 'crescent') {
      // A crescent as one filled path: the outer circle cut by an offset inner arc,
      // so it sits cleanly on the ring whatever is behind it.
      ctx.beginPath();
      ctx.arc(0, 0, 13, Math.PI * 0.35, Math.PI * 1.65);
      ctx.arc(5, -2, 10.5, Math.PI * 1.5, Math.PI * 0.5, true);
      ctx.closePath();
      ctx.fill();
    } else if (glyph === 'star') {
      ctx.beginPath();
      for (let point = 0; point < 8; point += 1) {
        const r = point % 2 === 0 ? 13 : 5;
        const a = (point / 8) * TAU;
        const px = Math.sin(a) * r;
        const py = -Math.cos(a) * r;
        if (point === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDial(state) {
    const cx = FIELD.width / 2;
    const cy = FIELD.height / 2 + 10;
    // The top line every mark comes home to: a small fixed star and a faint guide.
    ctx.strokeStyle = 'rgba(238, 241, 248, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 300);
    ctx.lineTo(cx, cy - 92);
    ctx.stroke();
    ctx.fillStyle = PALETTE.mark;
    ctx.beginPath();
    ctx.arc(cx, cy - 308, 4, 0, TAU);
    ctx.fill();

    for (let index = 0; index < state.rings.length; index += 1) {
      const ring = state.rings[index];
      const selected = index === state.selected && !ring.settled;
      ctx.strokeStyle = ring.settled
        ? PALETTE.ringSettled
        : mixColor(PALETTE.ring, PALETTE.ringDim, state.dim * 0.7);
      ctx.lineWidth = ring.width;
      ctx.globalAlpha = selected ? 0.95 : 0.62;
      ctx.beginPath();
      ctx.arc(cx, cy, ring.radius, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // A soft glow grows on a settled ring.
      if (ring.glow > 0) {
        ctx.strokeStyle = `rgba(232, 217, 168, ${(ring.glow * 0.35).toFixed(3)})`;
        ctx.lineWidth = ring.width + 10;
        ctx.beginPath();
        ctx.arc(cx, cy, ring.radius, 0, TAU);
        ctx.stroke();
      }
      // Tick marks around the ring so its slow turning is visible.
      ctx.fillStyle = 'rgba(238, 241, 248, 0.35)';
      for (let tick = 0; tick < 12; tick += 1) {
        const a = ring.angle + (tick / 12) * TAU;
        ctx.beginPath();
        ctx.arc(cx + Math.sin(a) * ring.radius, cy - Math.cos(a) * ring.radius, 2.2, 0, TAU);
        ctx.fill();
      }
      drawMark(cx, cy, ring.radius, ring.angle, ring.glyph, ring.settled);
    }

    // The still centre: a small moon that brightens as the dial settles.
    const centreGlow = 0.35 + state.quiet * 0.65;
    ctx.fillStyle = `rgba(245, 237, 210, ${centreGlow.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, TAU);
    ctx.fill();
    ctx.fillStyle = mixColor(PALETTE.duskBottom, PALETTE.nightBottom, state.dim);
    ctx.beginPath();
    ctx.arc(cx + 11, cy - 6, 22, 0, TAU);
    ctx.fill();
  }

  function drawVeil(state) {
    // The dimming veil: the whole scene sinks toward dark as the session goes on.
    if (state.dim <= 0) return;
    ctx.fillStyle = `rgba(2, 3, 8, ${(state.dim * 0.55).toFixed(3)})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function centredText(text, y, size, colour, weight = 400) {
    ctx.fillStyle = colour;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, FIELD.width / 2, y);
  }

  function drawWelcome(state) {
    drawSky(state);
    drawDial(state);
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(FIELD.width / 2 - 330, 92, 660, 168);
    centredText('Lullock', 140, 54, PALETTE.text, 300);
    centredText('a slow puzzle for switching off', 186, 20, PALETTE.muted);
    centredText('Press Space or click to begin', 224, 17, PALETTE.text);
    centredText('Turn each ring until its mark rests at the top. The room will dim as you go.', FIELD.height - 64, 16, PALETTE.muted);
  }

  function drawTurn(state) {
    drawSky(state);
    drawDial(state);
    drawVeil(state);
    centredText('Lullock', 48, 26, PALETTE.text, 300);
    const ringNames = ['outer ring', 'middle ring', 'inner ring'];
    const hint = state.rings[state.selected].settled
      ? 'that ring rests — choose another with 1, 2, 3 or Tab'
      : `turning the ${ringNames[state.selected]} · drag, or use ← → · 1 2 3 choose a ring`;
    centredText(hint, FIELD.height - 40, 16, PALETTE.muted);
  }

  function drawBreathe(state) {
    drawSky(state);
    drawDial(state);
    drawVeil(state);
    const cx = FIELD.width / 2;
    const cy = FIELD.height / 2 + 10;
    // The breath circle grows inside the innermost ring, around the still moon.
    const radius = 52 + state.breath.scale * 48;
    ctx.strokeStyle = 'rgba(245, 237, 210, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(245, 237, 210, 0.10)';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TAU);
    ctx.fill();
    const words = { in: 'breathe in…', hold: 'hold…', out: 'and out…' };
    centredText(words[state.breath.phase], FIELD.height - 44, 24, PALETTE.text, 300);
  }

  function drawGoodnight(state) {
    drawSky(state);
    drawDial(state);
    drawVeil(state);
    centredText('sleep well', FIELD.height / 2 - 8, 44, PALETTE.text, 300);
    centredText('press R whenever you would like to turn again', FIELD.height / 2 + 40, 17, PALETTE.muted);
  }

  function draw(state, screen) {
    const ratio = window.devicePixelRatio || 1;
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.nightBottom;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
    void ratio;
    if (screen === SCREEN_WELCOME) drawWelcome(state);
    else if (screen === SCREEN_BREATHE) drawBreathe(state);
    else if (screen === SCREEN_GOODNIGHT) drawGoodnight(state);
    else drawTurn(state);
  }

  return { draw };
}
