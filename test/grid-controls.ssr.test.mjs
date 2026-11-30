import assert from "node:assert/strict";
import { test } from "node:test";
import { createSSRApp, defineComponent, h } from "vue";
import { renderToString } from "vue/server-renderer";
import {
  GridControl,
  GridControlsProvider,
  useGridControls,
} from "../dist/vue3-datagrid.js";

test("scope and controls render on the server without a DOM", async () => {
  assert.equal(typeof window, "undefined");
  assert.equal(typeof document, "undefined");
  const Probe = defineComponent({
    setup() {
      assert.equal(useGridControls().value, null);
      return () => h("span", "waiting");
    },
  });
  const app = createSSRApp({
    render: () =>
      h(GridControlsProvider, null, {
        default: () => [
          h(Probe),
          h(GridControl, {
            mount() {
              throw new Error("Mounted during SSR");
            },
          }),
          h("revo-grid"),
        ],
      }),
  });
  const html = await renderToString(app);
  assert.match(html, /data-rv-grid-controls-scope/);
  assert.match(html, /waiting/);
});
