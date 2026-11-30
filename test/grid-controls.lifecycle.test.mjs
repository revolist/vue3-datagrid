import assert from "node:assert/strict";
import { test } from "node:test";
import { installDom, until } from "./scope-dom.mjs";

const window = installDom();
const { createApp, defineComponent, h, nextTick, shallowRef } = await import(
  "vue"
);
const { GridControlsProvider, GridControl, useGridControls } = await import(
  "../dist/vue3-datagrid.js"
);

test("scope lifecycle, nested ownership and stable effective inputs", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const key = shallowRef(1);
  const override = shallowRef(undefined);
  const mounts = [];
  const releases = [];
  const mount = (target, grid, signal) => {
    mounts.push(grid);
    target.append(document.createElement("revo-grid"));
    return () => {
      assert.equal(signal.aborted, true);
      releases.push(grid);
    };
  };
  const observed = new Map();
  const Probe = defineComponent({
    props: ["id"],
    setup(props) {
      const grid = useGridControls();
      return () => {
        observed.set(props.id, grid.value);
        return null;
      };
    },
  });
  const app = createApp({
    render: () =>
      h(GridControlsProvider, null, {
        default: () => [
          h(Probe, { id: "outer" }),
          h(GridControl, { grid: override.value, mount }),
          key.value && h("revo-grid", { id: "outer", key: key.value }),
          h(GridControlsProvider, null, {
            default: () => [
              h(Probe, { id: "inner" }),
              h("revo-grid", { id: "inner" }),
            ],
          }),
        ],
      }),
  });
  try {
    app.mount(host);
    const first = host.querySelector("#outer");
    const inner = host.querySelector("#inner");
    assert.equal(observed.get("outer"), null);
    assert.equal(mounts.length, 0);
    inner.initialize();
    await until(() => assert.equal(observed.get("inner"), inner), nextTick);
    assert.equal(observed.get("outer"), null);
    first.initialize();
    await until(() => assert.deepEqual(mounts, [first]), nextTick);
    assert.equal(observed.get("outer"), first);
    override.value = first;
    await nextTick();
    assert.deepEqual(mounts, [first]);
    override.value = null;
    await until(() => assert.deepEqual(releases, [first]), nextTick);
    override.value = undefined;
    await until(() => assert.deepEqual(mounts, [first, first]), nextTick);
    key.value = 2;
    await nextTick();
    const second = host.querySelector("#outer");
    assert.notEqual(second, first);
    await until(() => assert.equal(observed.get("outer"), null), nextTick);
    second.initialize();
    await until(() => assert.equal(mounts.at(-1), second), nextTick);
    key.value = null;
    await until(() => assert.equal(observed.get("outer"), null), nextTick);
    assert.deepEqual(releases, [first, first, second]);
    assert.equal(observed.get("inner"), inner);
  } finally {
    app.unmount();
    host.remove();
    await window.happyDOM.close();
  }
});
