/** Helper DOM kecil agar tidak menyalin query/event berulang. */
(function () {
  const D = {
    $(sel, root = document) { return root.querySelector(sel); },
    $$(sel, root = document) { return [...root.querySelectorAll(sel)]; },
    on(el, type, fn, opts) { if (el) el.addEventListener(type, fn, opts); },
    delegate(root, type, selector, fn) {
      if (!root) return;
      root.addEventListener(type, (e) => {
        const t = e.target.closest(selector);
        if (t && root.contains(t)) fn(e, t);
      });
    },
    html(el, value) { if (el) el.innerHTML = value; },
  };
  window.AlKalamDom = D;
})();
