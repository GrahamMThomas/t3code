import * as DateTime from "effect/DateTime";
import { describe, expect, it } from "vite-plus/test";

import { parseSnoozeUntil } from "./threadSnoozeUntil.ts";

const NOW = DateTime.makeUnsafe("2026-06-10T12:00:00.000Z");

describe("parseSnoozeUntil", () => {
  it("normalizes a future time with a zone to UTC", () => {
    expect(parseSnoozeUntil("2026-06-10T15:00:00+02:00", NOW)).toEqual({
      ok: true,
      iso: "2026-06-10T13:00:00.000Z",
    });
  });

  it.each(["tomorrow", "2026-06-11", "2026-06-11T10:00:00", "2026-13-40T10:00:00Z"])(
    "rejects %s",
    (raw) => {
      expect(parseSnoozeUntil(raw, NOW).ok).toBe(false);
    },
  );

  it("rejects a time that has passed", () => {
    expect(parseSnoozeUntil("2026-06-10T11:59:00Z", NOW)).toMatchObject({ ok: false });
  });
});
