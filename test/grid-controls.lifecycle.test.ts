import assert from 'node:assert/strict';
import { test, vi } from 'vitest';
import type { GridControlMount } from '@revolist/revogrid';
import { createApp, defineComponent, h, nextTick, shallowRef } from 'vue';
import {
  GridControlsProvider,
  GridControl,
  useGridControls,
} from '../lib/grid-controls';

class TestGrid extends HTMLElement {
  initialized = false;
  async isGridReady() {
    return this.initialized;
  }
  initialize() {
    this.initialized = true;
    this.dispatchEvent(new CustomEvent('aftergridinit', { bubbles: true }));
  }
}
customElements.define('revo-grid', TestGrid);

const sameGrids = (
  actual: HTMLRevoGridElement[],
  expected: HTMLRevoGridElement[],
) =>
  actual.length === expected.length &&
  actual.every((grid, index) => grid === expected[index]);

const until = (assertion: () => void) =>
  vi.waitFor(async () => {
    await nextTick();
    assertion();
  });

test('scope lifecycle, nested ownership and stable effective inputs', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  const key = shallowRef<number | null>(1);
  const override = shallowRef<HTMLRevoGridElement | null | undefined>(
    undefined,
  );
  const mounts: HTMLRevoGridElement[] = [];
  const releases: HTMLRevoGridElement[] = [];
  const mount: GridControlMount = (target, grid, signal) => {
    mounts.push(grid);
    target.append(document.createElement('revo-grid'));
    return () => {
      assert.equal(signal.aborted, true);
      releases.push(grid);
    };
  };
  const observed = new Map();
  const Probe = defineComponent({
    props: ['id'],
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
          h(Probe, { id: 'outer' }),
          h(GridControl, { grid: override.value, mount }),
          key.value && h('revo-grid', { id: 'outer', key: key.value }),
          h(GridControlsProvider, null, {
            default: () => [
              h(Probe, { id: 'inner' }),
              h('revo-grid', { id: 'inner' }),
            ],
          }),
        ],
      }),
  });
  try {
    app.mount(host);
    const first = host.querySelector('#outer') as TestGrid &
      HTMLRevoGridElement;
    const inner = host.querySelector('#inner') as TestGrid &
      HTMLRevoGridElement;
    assert.ok(observed.get('outer') === null);
    assert.equal(mounts.length, 0);
    inner.initialize();
    await until(() => assert.ok(observed.get('inner') === inner));
    assert.ok(observed.get('outer') === null);
    first.initialize();
    await until(() => assert.ok(sameGrids(mounts, [first])));
    assert.ok(observed.get('outer') === first);
    override.value = first;
    await nextTick();
    assert.ok(sameGrids(mounts, [first]));
    override.value = null;
    await until(() => assert.ok(sameGrids(releases, [first])));
    override.value = undefined;
    await until(() => assert.ok(sameGrids(mounts, [first, first])));
    key.value = 2;
    await nextTick();
    const second = host.querySelector('#outer') as TestGrid &
      HTMLRevoGridElement;
    assert.ok(second !== first);
    await until(() => assert.ok(observed.get('outer') === null));
    second.initialize();
    await until(() => assert.ok(mounts.at(-1) === second));
    key.value = null;
    await until(() => assert.ok(observed.get('outer') === null));
    assert.ok(sameGrids(releases, [first, first, second]));
    assert.ok(observed.get('inner') === inner);
  } finally {
    app.unmount();
    host.remove();
  }
});
