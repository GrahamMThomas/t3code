import { describe, expect, it } from "vite-plus/test";

import { repositoryCode } from "./repositoryCode";

describe("repositoryCode", () => {
  it("uses initials for a hyphenated name", () => {
    expect(repositoryCode("abridge/product-services")).toBe("PS");
  });

  it("uses the first letters of a single-word name", () => {
    expect(repositoryCode("abridge/bilrost")).toBe("BIL");
  });

  it("uses the last segment of a nested path", () => {
    expect(repositoryCode("t3tools/platform/t3code")).toBe("T3C");
  });
});
