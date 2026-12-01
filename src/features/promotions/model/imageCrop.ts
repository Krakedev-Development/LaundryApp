import type { PromoImageCrop } from "../../../domain/models";

// Encuadre de la imagen promocional en un formato. El administrador lo define en LaundryWeb
// (features/commercial/promotions/imageCrop.ts hace el mismo cálculo para la vista previa).
// zoom 1 = la imagen cubre justo el marco (cover); cx, cy = centro visible como fracción de la
// imagen original.

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

type Size = { width: number; height: number };

function visibleFraction(image: Size, aspect: number, zoom: number) {
  const imageAspect = image.width / image.height;
  return aspect >= imageAspect
    ? { w: 1 / zoom, h: imageAspect / aspect / zoom }
    : { w: aspect / imageAspect / zoom, h: 1 / zoom };
}

/** Tamaño y posición de la imagen dentro de un marco de `box` puntos para mostrar el encuadre. */
export function cropPlacement(crop: PromoImageCrop, image: Size, box: Size) {
  const aspect = box.width / box.height;
  const zoom = clamp(crop.zoom, MIN_ZOOM, MAX_ZOOM);
  const { w, h } = visibleFraction(image, aspect, zoom);
  // El marco nunca sale de la imagen: no quedan bordes vacíos.
  const cx = clamp(crop.cx, w / 2, 1 - w / 2);
  const cy = clamp(crop.cy, h / 2, 1 - h / 2);
  const width = box.width / w;
  const height = box.height / h;
  return { width, height, left: box.width / 2 - cx * width, top: box.height / 2 - cy * height };
}

/** Acepta solo encuadres válidos del servidor; lo demás se ignora (imagen centrada). */
export function parseImageCrop(raw: unknown): PromoImageCrop | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const { zoom, cx, cy } = raw as Record<string, unknown>;
  const ok = [zoom, cx, cy].every((v) => typeof v === "number" && Number.isFinite(v));
  return ok ? { zoom: zoom as number, cx: cx as number, cy: cy as number } : undefined;
}
