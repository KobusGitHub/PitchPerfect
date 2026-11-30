import { describe, expect, it } from 'vitest';

import { clampScale, clampTranslation, IDENTITY, MAX_SCALE, zoomAround } from './zoom';

describe('clampScale', () => {
  it('keeps the scale between 1 and the maximum', () => {
    expect(clampScale(0.5)).toBe(1);
    expect(clampScale(2)).toBe(2);
    expect(clampScale(99)).toBe(MAX_SCALE);
  });
});

describe('zoomAround', () => {
  it('keeps the point under the fingers in place while zooming', () => {
    const point = { x: 50, y: -20 };
    const zoomed = zoomAround(IDENTITY, point, 2);
    // The content point that was at (50, -20) must still be on screen at (50, -20).
    const contentX = (point.x - IDENTITY.x) / IDENTITY.scale;
    expect(zoomed.x + zoomed.scale * contentX).toBeCloseTo(point.x);
    expect(zoomed.scale).toBe(2);
  });

  it('does not move the image when zooming around the centre', () => {
    expect(zoomAround(IDENTITY, { x: 0, y: 0 }, 3)).toEqual({ scale: 3, x: 0, y: 0 });
  });
});

describe('clampTranslation', () => {
  const content = { width: 300, height: 200 };
  const viewport = { width: 400, height: 800 };

  it('centres an image that is not zoomed', () => {
    expect(clampTranslation({ scale: 1, x: 80, y: -40 }, content, viewport)).toEqual({ scale: 1, x: 0, y: 0 });
  });

  it('stops panning at the edge of a zoomed image', () => {
    // At 2x the image is 600 wide in a 400 viewport, so it can move 100 either way.
    expect(clampTranslation({ scale: 2, x: 500, y: 0 }, content, viewport).x).toBe(100);
    expect(clampTranslation({ scale: 2, x: -500, y: 0 }, content, viewport).x).toBe(-100);
  });

  it('keeps an axis centred while the zoomed image still fits on it', () => {
    // At 2x the image is 400 tall, still inside the 800 viewport.
    expect(clampTranslation({ scale: 2, x: 0, y: 150 }, content, viewport).y).toBe(0);
  });
});
