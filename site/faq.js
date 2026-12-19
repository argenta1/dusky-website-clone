// Tallied — FAQ accordion (vanilla, accessible)
// Each .faq-item contains a button[aria-expanded] + .faq-answer panel.
// Open/close animates via grid-template-rows 0fr -> 1fr; the plus icon rotates to a minus.
(() => {
  'use strict';

  function setOpen(item, open) {
    const btn = item.querySelector('button.faq-q');
    if (!btn) return;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    item.classList.toggle('open', open);
  }

  function init() {
    const items = Array.from(document.querySelectorAll('.faq-item'));
    items.forEach((item) => {
      const btn = item.querySelector('button.faq-q');
      if (!btn) return;
      btn.addEventListener('click', () => {
        const isOpen = btn.getAttribute('aria-expanded') === 'true';
        // Exclusive accordion: close the others, toggle this one.
        items.forEach((other) => { if (other !== item) setOpen(other, false); });
        setOpen(item, !isOpen);
      });
    });
    // Open the first item by default so the section never looks empty.
    if (items.length) setOpen(items[0], true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();