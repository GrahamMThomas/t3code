import * as Electron from "electron";

/** Renderers report motion as allowed even when the OS asks for reduced motion. Call before app ready. */
export function ignoreReducedMotion(): void {
  Electron.app.commandLine.appendSwitch("force-prefers-no-reduced-motion");
}
