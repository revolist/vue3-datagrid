import {
  computed,
  defineComponent,
  h,
  inject,
  onBeforeUnmount,
  onMounted,
  provide,
  shallowRef,
  watch,
} from "vue";
import type { ComputedRef, InjectionKey, PropType, ShallowRef } from "vue";
import { mountGridControl, observeScopedGrid } from "@revolist/revogrid";
import type { GridControlMount } from "@revolist/revogrid";

const scopeKey: InjectionKey<ShallowRef<HTMLRevoGridElement | null>> = Symbol(
  "RevoGrid controls scope",
);
/** Read the ready grid in the nearest provider as a readonly reactive value. */
export function useGridControls(): ComputedRef<HTMLRevoGridElement | null> {
  const scope = inject(scopeKey, undefined);
  return computed(() => scope?.value ?? null);
}
export const GridControlsProvider = defineComponent({
  name: "GridControlsProvider",
  inheritAttrs: false,
  setup(_props, { slots }) {
    const grid = shallowRef<HTMLRevoGridElement | null>(null);
    const host = shallowRef<HTMLElement | null>(null);
    provide(scopeKey, grid);
    let dispose: (() => void) | undefined;
    onMounted(() => {
      if (host.value) {
        dispose = observeScopedGrid(host.value, (next) => {
          grid.value = next;
        });
      }
    });
    onBeforeUnmount(() => dispose?.());
    return () =>
      h(
        "div",
        {
          ref: host,
          "data-rv-grid-controls-scope": "",
          style: { display: "contents" },
        },
        slots.default?.(),
      );
  },
});
export const GridControl = defineComponent({
  name: "GridControl",
  props: {
    grid: {
      type: Object as PropType<HTMLRevoGridElement | null | undefined>,
      default: undefined,
    },
    mount: { type: Function as PropType<GridControlMount>, required: true },
  },
  setup(props) {
    const scope = useGridControls();
    const host = shallowRef<HTMLElement | null>(null);
    let stop: (() => void) | undefined;
    onMounted(() => {
      stop = watch(
        [
          () => (props.grid === undefined ? scope.value : props.grid),
          () => props.mount,
        ],
        ([grid, mount], _previous, onCleanup) => {
          if (host.value && grid) {
            onCleanup(mountGridControl(host.value, grid, mount));
          }
        },
        { immediate: true, flush: "post" },
      );
    });
    onBeforeUnmount(() => stop?.());
    return () => h("div", { ref: host });
  },
});
