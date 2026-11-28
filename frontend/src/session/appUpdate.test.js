import { describe, expect, it, vi } from "vitest";
import { reloadOnAppUpdate } from "./appUpdate.js";

function workers(controller) {
  const target = new EventTarget();
  target.controller = controller;
  return target;
}
const change = (target) => target.dispatchEvent(new Event("controllerchange"));

describe("reloadOnAppUpdate", () => {
  it("reloads once when a new worker takes over a page an older one was serving", () => {
    const sw = workers({});
    const reload = vi.fn();
    reloadOnAppUpdate(sw, reload);
    change(sw);
    change(sw);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("does not reload on the first install, but does on the update after it", () => {
    const sw = workers(null);
    const reload = vi.fn();
    reloadOnAppUpdate(sw, reload);
    change(sw);
    expect(reload).not.toHaveBeenCalled();
    change(sw);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("does nothing without service workers, and stops listening when asked", () => {
    expect(reloadOnAppUpdate(undefined, vi.fn())()).toBeUndefined();
    const sw = workers({});
    const reload = vi.fn();
    reloadOnAppUpdate(sw, reload)();
    change(sw);
    expect(reload).not.toHaveBeenCalled();
  });
});
