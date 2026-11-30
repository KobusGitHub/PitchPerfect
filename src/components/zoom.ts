// Pan and zoom maths for the full-screen image viewer.
// Points are measured from the centre of the viewport; the image is drawn with
// `translate(x, y) scale(scale)` around its centre.

export interface Transform {
  scale: number;
  x: number;
  y: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export const MIN_SCALE = 1;
export const MAX_SCALE = 4;
export const IDENTITY: Transform = { scale: 1, x: 0, y: 0 };

export const clampScale = (scale: number): number => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

/** Changes the scale while keeping the content under `point` fixed on screen. */
export const zoomAround = (from: Transform, point: Point, scale: number): Transform => {
  const contentX = (point.x - from.x) / from.scale;
  const contentY = (point.y - from.y) / from.scale;
  return { scale, x: point.x - scale * contentX, y: point.y - scale * contentY };
};

const clampAxis = (offset: number, contentLength: number, viewportLength: number): number => {
  const limit = Math.max(0, (contentLength - viewportLength) / 2);
  // `+ 0` turns -0 into 0 so a centred image always reports 0.
  return Math.min(limit, Math.max(-limit, offset)) + 0;
};

/** Stops the image being dragged past its edges, and centres it on an axis where it fits. */
export const clampTranslation = (transform: Transform, content: Size, viewport: Size): Transform => ({
  scale: transform.scale,
  x: clampAxis(transform.x, content.width * transform.scale, viewport.width),
  y: clampAxis(transform.y, content.height * transform.scale, viewport.height),
});
