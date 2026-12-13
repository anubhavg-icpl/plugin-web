// Shared test environment setup for happy-dom + Motion + React Flow under Bun
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

// happy-dom's Web Animations API rejects `animation.finished` on cancel(), which Motion
// triggers during component unmount. Swallow expected AbortError rejections on `.finished`.
if (typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function') {
  const originalAnimate = Element.prototype.animate;
  Element.prototype.animate = function (...args) {
    const anim = originalAnimate.apply(this, args);
    if (anim && anim.finished && typeof anim.finished.catch === 'function') {
      anim.finished.catch(() => {});
    }
    return anim;
  };
}
