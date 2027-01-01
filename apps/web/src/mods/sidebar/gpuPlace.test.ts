import { expect, it } from "vite-plus/test";

import { gpuPlace } from "./gpuPlace";

it.each([
  [undefined, null],
  [["private", "wake:ci", "gpu:0", "gpu:soon"], null],
  [["private", "gpu:2"], { kind: "waiting", place: 2 }],
  [["gpu:hold"], { kind: "hold" }],
  [["gpu:10", "gpu:9"], { kind: "waiting", place: 9 }],
  [["gpu:1", "gpu:running"], { kind: "running" }],
])("reads the place in the GPU line from %j", (tags, expected) => {
  expect(gpuPlace(tags)).toEqual(expected);
});
