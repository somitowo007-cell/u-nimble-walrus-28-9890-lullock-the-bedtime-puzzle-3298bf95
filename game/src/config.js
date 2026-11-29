// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The three rings of the moon dial, outermost first. Radii are in logical pixels. */
export const RINGS = [
  { radius: 252, width: 46, drift: 0.055, glyph: 'crescent' },
  { radius: 186, width: 40, drift: -0.042, glyph: 'star' },
  { radius: 126, width: 34, drift: 0.031, glyph: 'dot' },
];

/** How close (radians) a ring's mark must rest to the top line to settle, and for how long. */
export const SETTLE = { tolerance: 0.16, holdSeconds: 1.6 };

/** The player's gentle turning speed, radians per second, and how drags map to angle. */
export const TURN = { keySpeed: 0.55, dragScale: 1.0, ease: 3.2 };

/** Dimming: the scene starts at dusk and ends near dark; quiet follows the same curve. */
export const DIM = { start: 0.0, end: 0.82, easeSeconds: 90 };

/** The closing breath: in for 4, hold for 2, out for 6, three times, then rest. */
export const BREATH = { inSeconds: 4, holdSeconds: 2, outSeconds: 6, cycles: 3 };

/** Stars in the night sky behind the dial, placed once from the seed. */
export const STAR_COUNT = 110;

export const PALETTE = {
  duskTop: '#2b3350',
  duskBottom: '#141a2e',
  nightTop: '#0a0e1d',
  nightBottom: '#04060f',
  ring: '#8fa3cc',
  ringDim: '#3d4a6e',
  ringSettled: '#e8d9a8',
  mark: '#f5edd2',
  text: '#eef1f8',
  muted: '#9aa7c4',
  panel: 'rgba(10, 14, 29, 0.72)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
