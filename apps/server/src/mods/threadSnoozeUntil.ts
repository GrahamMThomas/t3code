import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";

const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

export type SnoozeUntilResult =
  | { readonly ok: true; readonly iso: string }
  | { readonly ok: false; readonly detail: string };

/** Validates `--until`: an ISO time with a zone, in the future. */
export function parseSnoozeUntil(raw: string, now: DateTime.Utc): SnoozeUntilResult {
  const value = raw.trim();
  const parsed = ISO_WITH_ZONE.test(value) ? DateTime.make(value) : Option.none();
  if (Option.isNone(parsed)) {
    return {
      ok: false,
      detail: `--until "${raw}" is not an ISO time with a zone, such as 2026-06-10T12:00:00Z.`,
    };
  }
  if (DateTime.isLessThanOrEqualTo(parsed.value, now)) {
    return { ok: false, detail: `--until "${raw}" is in the past.` };
  }
  return { ok: true, iso: DateTime.formatIso(parsed.value) };
}
