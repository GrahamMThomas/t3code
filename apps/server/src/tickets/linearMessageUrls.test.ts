import { assert, it } from "@effect/vitest";

import { isTypedByUser, linearIssuesInText } from "./linearMessageUrls.ts";

const settings = { linearWorkspace: "acme" };

it("links each pasted issue in the workspace once, with its canonical URL", () => {
  const text = [
    "https://linear.app/acme/issue/NRX-5602/standardize-capitalization",
    "Can we tackle this? Also (https://linear.app/ACME/issue/nrx-5590).",
    "Again: https://linear.app/acme/issue/NRX-5602",
  ].join("\n");
  assert.deepStrictEqual(
    linearIssuesInText(text, settings).map(({ key, url }) => ({ key, url })),
    [
      { key: "NRX-5602", url: "https://linear.app/acme/issue/NRX-5602" },
      { key: "NRX-5590", url: "https://linear.app/acme/issue/NRX-5590" },
    ],
  );
});

it.each([
  ["another workspace", "https://linear.app/other/issue/NRX-1", settings],
  ["no workspace configured", "https://linear.app/acme/issue/NRX-1", { linearWorkspace: "" }],
  ["a bare key", "work NRX-1 next", settings],
  ["a project URL", "https://linear.app/acme/project/prechart-1", settings],
])("links nothing for %s", (_case, text, config) => {
  assert.deepStrictEqual(linearIssuesInText(text, config), []);
});

it.each([
  ["user", "user", false, true],
  ["user", "system", false, false],
  ["user", "agent", false, false],
  ["assistant", "agent", false, false],
  ["user", "user", true, false],
] as const)(
  "role %s by %s, streaming %s: typed by user is %s",
  (role, createdBy, streaming, expected) => {
    assert.equal(isTypedByUser({ role, createdBy, streaming }), expected);
  },
);
