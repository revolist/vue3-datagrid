import { Window } from "happy-dom";

export function installDom() {
  const window = new Window({ url: "http://localhost" });
  for (const name of [
    "document",
    "navigator",
    "HTMLElement",
    "Element",
    "Node",
    "MutationObserver",
    "Event",
    "CustomEvent",
    "customElements",
    "SVGElement",
    "Document",
    "HTMLDivElement",
    "getComputedStyle",
  ]) {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      writable: true,
      value:
        name === "getComputedStyle" ? window[name].bind(window) : window[name],
    });
  }
  // happy-dom uses a separate window object, unlike a real browser.
  // It already implements custom elements and needs no ES5 polyfill.
  Object.defineProperty(window, "Reflect", { value: undefined });
  globalThis.window = window;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  window.customElements.define(
    "revo-grid",
    class extends window.HTMLElement {
      initialized = false;
      async isGridReady() {
        return this.initialized;
      }
      initialize() {
        this.initialized = true;
        this.dispatchEvent(
          new window.CustomEvent("aftergridinit", { bubbles: true }),
        );
      }
    },
  );
  return window;
}

export async function until(assertion, flush = () => Promise.resolve()) {
  const deadline = Date.now() + 2000;
  while (true) {
    await flush();
    try {
      assertion();
      return;
    } catch (error) {
      if (Date.now() >= deadline) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }
}
