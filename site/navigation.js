// Both pages use the same links on desktop and in the compact navigation.
(() => {
  'use strict';
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('sections');
  const expanded = () => toggle.getAttribute('aria-expanded') === 'true';
  const close = () => toggle.setAttribute('aria-expanded', 'false');
  toggle.hidden = false;
  toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', String(!expanded())));
  document.addEventListener('click', (event) => {
    if (expanded() && !toggle.contains(event.target)) close();
  });
  document.addEventListener('focusin', (event) => {
    if (expanded() && !toggle.contains(event.target) && !nav.contains(event.target)) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && expanded()) {
      event.preventDefault();
      close();
      toggle.focus();
    }
  });
  window.matchMedia('(max-width: 1040px)').addEventListener('change', close);

  // Existing links to the privacy and comparison sections should open their FAQ items.
  function revealSection() {
    const section = document.getElementById(location.hash.slice(1));
    if (section?.matches('details')) section.open = true;
  }
  window.addEventListener('hashchange', revealSection);
  revealSection();
})();
