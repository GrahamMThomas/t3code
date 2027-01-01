/** The thread's place in the graphics card's line, as harbord's `gpu:` tags give it. */
export type GpuPlace =
  | { readonly kind: "running" }
  | { readonly kind: "waiting"; readonly place: number }
  | { readonly kind: "hold" };

const WAITING_TAG = /^gpu:([1-9]\d*)$/;

/**
 * harbord sets the new tag before it removes the old one, so a thread can carry two for a moment;
 * the one nearest the card wins.
 */
export function gpuPlace(tags: ReadonlyArray<string> | undefined): GpuPlace | null {
  if (tags === undefined) return null;
  if (tags.includes("gpu:running")) return { kind: "running" };
  const places = tags.flatMap((tag) => {
    const place = WAITING_TAG.exec(tag)?.[1];
    return place === undefined ? [] : [Number(place)];
  });
  if (places.length > 0) return { kind: "waiting", place: Math.min(...places) };
  return tags.includes("gpu:hold") ? { kind: "hold" } : null;
}
