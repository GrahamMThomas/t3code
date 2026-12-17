import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { readPrimaryEnvironmentTarget } from "./target";

function installTestBrowser(url: string) {
  vi.stubGlobal("window", {
    location: new URL(url),
    history: {
      replaceState: vi.fn(),
    },
  });
}

describe("environmentBootstrap loopback urls", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    installTestBrowser("http://localhost/");
    vi.stubEnv("VITE_HTTP_URL", "http://127.0.0.1:13773");
    vi.stubEnv("VITE_WS_URL", "ws://127.0.0.1:13773");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("uses the page origin when a remote browser opens a build with loopback urls", () => {
    installTestBrowser("https://host.example.ts.net:8443/pair");

    expect(readPrimaryEnvironmentTarget()?.target).toEqual({
      httpBaseUrl: "https://host.example.ts.net:8443/",
      wsBaseUrl: "wss://host.example.ts.net:8443/",
    });
  });

  it("keeps loopback urls when the page is opened on the same machine", () => {
    expect(readPrimaryEnvironmentTarget()?.target).toEqual({
      httpBaseUrl: "http://127.0.0.1:13773/",
      wsBaseUrl: "ws://127.0.0.1:13773/",
    });
  });
});
