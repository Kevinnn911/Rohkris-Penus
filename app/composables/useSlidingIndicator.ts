// File: app/composables/useSlidingIndicator.ts

import { onMounted, onUnmounted, ref, type CSSProperties, type Ref } from "vue";

export type SlidingIndicatorApi = {
  ready: Ref<boolean>;
  activeStyle: Ref<CSSProperties>;
  ghostStyle: Ref<CSSProperties>;
  syncActive: (targetSelector?: string) => void;
  onItemEnter: (target: EventTarget | null, isActive: boolean) => void;
  onContainerLeave: () => void;
};

/**
 * Mengelola indikator pil 2D yang meluncur halus (X, Y, lebar, tinggi)
 * beserta efek hover ghost pill tanpa kilatan awal saat SSR/hidrasi.
 */
export function useSlidingIndicator(
  containerRef: Ref<HTMLElement | null>,
  defaultActiveSelector = '[data-active="true"]',
): SlidingIndicatorApi {
  const ready = ref(false);
  const animated = ref(false);
  const activeStyle = ref<CSSProperties>({ opacity: 0 });
  const ghostStyle = ref<CSSProperties>({ opacity: 0 });

  let lastSelector = defaultActiveSelector;
  let resizeObserver: ResizeObserver | null = null;
  let rafId: number | null = null;
  let isUnmounted = false;

  // Ukur posisi berbasis layout (offsetLeft/offsetTop/offsetWidth/offsetHeight)
  // agar kebal terhadap transformasi CSS sementara seperti skala :active atau cascade.
  function computeRectStyle(target: HTMLElement, container: HTMLElement): CSSProperties | null {
    const width = target.offsetWidth;
    const height = target.offsetHeight;
    if (width <= 0 || height <= 0) {
      return null;
    }

    let left = 0;
    let top = 0;
    let node: HTMLElement | null = target;
    while (node && node !== container) {
      left += node.offsetLeft;
      top += node.offsetTop;
      node = node.offsetParent instanceof HTMLElement ? node.offsetParent : null;
    }

    if (node !== container) {
      const rTarget = target.getBoundingClientRect();
      const rContainer = container.getBoundingClientRect();
      if (rTarget.width <= 0 || rTarget.height <= 0) {
        return null;
      }
      return {
        width: `${rTarget.width}px`,
        height: `${rTarget.height}px`,
        transform: `translate3d(${rTarget.left - rContainer.left}px, ${rTarget.top - rContainer.top}px, 0)`,
        opacity: 1,
      };
    }

    return {
      width: `${width}px`,
      height: `${height}px`,
      transform: `translate3d(${left}px, ${top}px, 0)`,
      opacity: 1,
    };
  }

  function syncActive(targetSelector?: string) {
    if (targetSelector) {
      lastSelector = targetSelector;
    }
    if (!import.meta.client) return;

    const container = containerRef.value;
    if (!container) return;

    const activeEl = container.querySelector<HTMLElement>(lastSelector);
    if (!activeEl) {
      activeStyle.value = { opacity: 0 };
      ready.value = false;
      animated.value = false;
      return;
    }

    const rectStyle = computeRectStyle(activeEl, container);
    if (!rectStyle) return;

    activeStyle.value = animated.value
      ? rectStyle
      : {
          ...rectStyle,
          transition: "none",
        };
    ready.value = true;

    if (!animated.value) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      rafId = requestAnimationFrame(() => {
        animated.value = true;
        activeStyle.value = { ...rectStyle };
        rafId = null;
      });
    }
  }

  function onItemEnter(target: EventTarget | null, isActive: boolean) {
    if (!import.meta.client) return;
    if (isActive || !(target instanceof HTMLElement)) {
      ghostStyle.value = { ...ghostStyle.value, opacity: 0 };
      return;
    }
    const container = containerRef.value;
    if (!container) return;
    const rectStyle = computeRectStyle(target, container);
    if (!rectStyle) return;
    ghostStyle.value = rectStyle;
  }

  function onContainerLeave() {
    ghostStyle.value = { ...ghostStyle.value, opacity: 0 };
  }

  function handleWindowResize() {
    syncActive();
  }

  onMounted(() => {
    const container = containerRef.value;
    if (container && typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        syncActive();
      });
      resizeObserver.observe(container);
    }
    window.addEventListener("resize", handleWindowResize, { passive: true });
    syncActive();
    if (typeof document !== "undefined" && "fonts" in document && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!isUnmounted) {
          syncActive();
        }
      });
    }
  });

  onUnmounted(() => {
    isUnmounted = true;
    resizeObserver?.disconnect();
    resizeObserver = null;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (import.meta.client) {
      window.removeEventListener("resize", handleWindowResize);
    }
  });

  return {
    ready,
    activeStyle,
    ghostStyle,
    syncActive,
    onItemEnter,
    onContainerLeave,
  };
}
