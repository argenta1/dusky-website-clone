// Dusky clone — FAQ accordion (vanilla replica of the Framer interactive component)
// Mechanism (from live CSS):
//   .framer-xsFZe.framer-17qmyvw            -> height:min-content  (OPEN)
//   .framer-xsFZe.framer-v-53nd30.framer-17qmyvw -> height:52px   (CLOSED)
// Opening = remove `framer-v-53nd30` from the root + reveal the Answer (opacity 1).
// The plus/minus icon swaps its <use> href between #465907804 (plus) and #650073895 (minus).
(() => {
  'use strict';

  const PLUS = '#465907804';
  const MINUS = '#650073895';

  // Inject the minus sprite if the page doesn't already carry it.
  function ensureSprite() {
    if (document.getElementById('650073895')) return;
    const holder = document.createElement('div');
    holder.innerHTML =
      '<svg id="650073895" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style="display:none">' +
      '<path d="M 5 12 C 5 11.448 5.448 11 6 11 L 18 11 C 18.552 11 19 11.448 19 12 C 19 12.552 18.552 13 18 13 L 6 13 C 5.448 13 5 12.552 5 12 Z" fill="currentColor"/></svg>';
    holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;';
    document.body.appendChild(holder);
  }

  function setOpen(item, open) {
    const root = item.querySelector('[name="FAQ Item"]');
    if (!root) return;
    const answer = item.querySelector('[data-framer-name="Answer"]');
    const iconUse = item.querySelector('svg[data-framer-name] use') || item.querySelector('.framer-fjhtxm use');

    if (open) {
      root.classList.remove('framer-v-53nd30');
      root.classList.add('framer-v-17qmyvw'); // live swaps the variant class when opening
      root.setAttribute('data-framer-name', 'Open');
      root.setAttribute('aria-expanded', 'true');
      if (answer) answer.style.opacity = '1';
      if (iconUse) iconUse.setAttribute('href', MINUS);
      const svg = iconUse.closest('svg');
      if (svg) svg.setAttribute('data-framer-name', 'Minus');
    } else {
      root.classList.remove('framer-v-17qmyvw');
      root.classList.add('framer-v-53nd30');
      root.setAttribute('data-framer-name', 'Closed');
      root.setAttribute('aria-expanded', 'false');
      if (answer) answer.style.opacity = '0';
      if (iconUse) iconUse.setAttribute('href', PLUS);
      const svg = iconUse.closest('svg');
      if (svg) svg.setAttribute('data-framer-name', 'Plus');
    }
  }

  function init() {
    ensureSprite();
    const items = Array.from(document.querySelectorAll('[data-framer-name="FAQ Item"]'));
    items.forEach((item) => {
      const root = item.querySelector('[name="FAQ Item"]');
      if (!root || root.dataset.faqBound) return;
      root.dataset.faqBound = '1';
      root.setAttribute('role', 'button');
      root.setAttribute('tabindex', '0');
      const toggle = () => {
        const isOpen = !root.classList.contains('framer-v-53nd30');
        setOpen(item, !isOpen);
      };
      root.addEventListener('click', (e) => {
        if (e.target.closest('a')) return; // let inner links work
        toggle();
      });
      root.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
