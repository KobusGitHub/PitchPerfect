import { IonIcon } from '@ionic/react';
import { chevronBack, chevronForward, close } from 'ionicons/icons';
import { useRef, useState } from 'react';

import { clampScale, clampTranslation, IDENTITY, type Point, type Transform, zoomAround } from './zoom';

const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_SCALE = 2.5;
const SWIPE_DISTANCE = 60;

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

type Gesture =
  | { kind: 'none' }
  | { kind: 'pan'; start: Transform; from: Point }
  | { kind: 'pinch'; start: Transform; distance: number; mid: Point };

interface ZoomableImageProps {
  src: string;
  alt: string;
  onSwipe: (direction: 1 | -1) => void;
}

/** One image that can be pinched, dragged and double-tapped to zoom. */
const ZoomableImage: React.FC<ZoomableImageProps> = ({ src, alt, onSwipe }) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture>({ kind: 'none' });
  const lastTap = useRef<{ time: number; point: Point } | null>(null);
  const [transform, setTransformState] = useState<Transform>(IDENTITY);
  const transformRef = useRef<Transform>(IDENTITY);
  const [animate, setAnimate] = useState(false);

  const setTransform = (next: Transform) => {
    const viewport = viewportRef.current;
    const image = imageRef.current;
    const clamped =
      viewport && image
        ? clampTranslation(
            next,
            { width: image.offsetWidth, height: image.offsetHeight },
            { width: viewport.clientWidth, height: viewport.clientHeight },
          )
        : next;
    transformRef.current = clamped;
    setTransformState(clamped);
  };

  // Pointer position relative to the centre of the viewport.
  const toPoint = (event: React.PointerEvent): Point => {
    const rect = viewportRef.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 };
  };

  const startGesture = () => {
    const points = [...pointers.current.values()];
    if (points.length >= 2) {
      gesture.current = {
        kind: 'pinch',
        start: transformRef.current,
        distance: distance(points[0], points[1]),
        mid: midpoint(points[0], points[1]),
      };
    } else if (points.length === 1) {
      gesture.current = { kind: 'pan', start: transformRef.current, from: points[0] };
    } else {
      gesture.current = { kind: 'none' };
    }
  };

  const onPointerDown = (event: React.PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = toPoint(event);
    pointers.current.set(event.pointerId, point);
    setAnimate(false);

    if (pointers.current.size === 1) {
      const previous = lastTap.current;
      if (previous && event.timeStamp - previous.time < DOUBLE_TAP_MS && distance(previous.point, point) < 30) {
        lastTap.current = null;
        setAnimate(true);
        const current = transformRef.current;
        setTransform(current.scale > 1 ? IDENTITY : zoomAround(current, point, DOUBLE_TAP_SCALE));
        gesture.current = { kind: 'none' };
        return;
      }
      lastTap.current = { time: event.timeStamp, point };
    }
    startGesture();
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, toPoint(event));
    const points = [...pointers.current.values()];
    const current = gesture.current;

    if (current.kind === 'pinch' && points.length >= 2) {
      const mid = midpoint(points[0], points[1]);
      const scale = clampScale((current.start.scale * distance(points[0], points[1])) / current.distance);
      const zoomed = zoomAround(current.start, current.mid, scale);
      // Follow the fingers if they move together while pinching.
      setTransform({ scale, x: zoomed.x + mid.x - current.mid.x, y: zoomed.y + mid.y - current.mid.y });
    } else if (current.kind === 'pan' && current.start.scale > 1) {
      setTransform({
        scale: current.start.scale,
        x: current.start.x + points[0].x - current.from.x,
        y: current.start.y + points[0].y - current.from.y,
      });
    }
  };

  const onPointerEnd = (event: React.PointerEvent) => {
    const current = gesture.current;
    const point = pointers.current.get(event.pointerId);
    pointers.current.delete(event.pointerId);

    // A sideways swipe on an image that is not zoomed moves to the next or previous image.
    if (current.kind === 'pan' && current.start.scale === 1 && point && pointers.current.size === 0) {
      const dx = point.x - current.from.x;
      const dy = point.y - current.from.y;
      if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) onSwipe(dx < 0 ? 1 : -1);
    }
    // When one finger lifts during a pinch, carry on panning with the other.
    startGesture();
  };

  return (
    <div
      ref={viewportRef}
      className="image-viewer-viewport"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      <img
        ref={imageRef}
        src={src}
        alt={alt}
        draggable={false}
        style={{
          transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
          transition: animate ? 'transform 0.2s ease-out' : 'none',
        }}
      />
    </div>
  );
};

interface ImageViewerProps {
  images: string[];
  startIndex: number;
  /** Describes image n (1-based), used as its alt text. */
  describe: (position: number) => string;
  onClose: () => void;
}

/** Full-screen photo viewer with pinch to zoom. Shown inside a modal. */
const ImageViewer: React.FC<ImageViewerProps> = ({ images, startIndex, describe, onClose }) => {
  const [index, setIndex] = useState(startIndex);
  const hasMany = images.length > 1;
  const go = (direction: 1 | -1) => {
    if (!hasMany) return;
    setIndex((current) => (current + direction + images.length) % images.length);
  };

  return (
    <div className="image-viewer">
      {/* Keyed by index so zoom resets when moving to another image. */}
      <ZoomableImage key={index} src={images[index]} alt={describe(index + 1)} onSwipe={go} />
      <div className="image-viewer-bar">
        <span>{hasMany ? `${index + 1} / ${images.length}` : ''}</span>
        <button type="button" aria-label="Close photo" onClick={onClose}>
          <IonIcon icon={close} aria-hidden="true" />
        </button>
      </div>
      {hasMany && (
        <>
          <button
            type="button"
            className="image-viewer-nav image-viewer-prev"
            aria-label="Previous photo"
            onClick={() => go(-1)}
          >
            <IonIcon icon={chevronBack} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="image-viewer-nav image-viewer-next"
            aria-label="Next photo"
            onClick={() => go(1)}
          >
            <IonIcon icon={chevronForward} aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
};

export default ImageViewer;
