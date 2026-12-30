// The practice questions. Nothing of them is loaded before somebody presses Start.
const practice = document.getElementById('practice');
if (practice) {
  const start = practice.querySelector('button'), place = start.parentElement, say = practice.querySelector('[role=status]');
  practice.hidden = false;
  start.addEventListener('click', async () => {
    if (start.ariaDisabled === 'true') return;
    start.ariaDisabled = 'true';
    say.textContent = '';
    try {
      const look = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/education/bank/view.css' });
      const styled = new Promise((good, bad) => { look.onload = good; look.onerror = bad; });
      document.head.append(look);
      const [view] = await Promise.all([import('/education/bank/view.mjs'), styled]);
      await view.practice(place, practice.dataset.bank, { dark: true });
      place.querySelector('.as-ask')?.focus();
    } catch {
      start.ariaDisabled = 'false';
      say.textContent = 'The questions didn\u2019t load. Check the connection and press Start again.';
    }
  });
}

// Opens a slide large, with the next and the last one a key away. Without this
// script each small picture is a link to the large one.
const box = document.getElementById('viewer'), links = [...document.querySelectorAll('a[data-slide]')];
if (box?.showModal && links.length) {
  const img = document.getElementById('lvImg'), at = document.getElementById('lvAt');
  const [back, next] = ['-1', '1'].map(v => box.querySelector(`[data-go="${v}"]`));
  let n = 0;
  const show = i => {
    n = Math.max(0, Math.min(links.length - 1, i));
    img.src = links[n].href;
    img.alt = links[n].querySelector('img').alt;
    at.textContent = `Slide ${n + 1} of ${links.length}`;
    back.disabled = n === 0;
    next.disabled = n === links.length - 1;
    if (n + 1 < links.length) new Image().src = links[n + 1].href;
  };
  links.forEach((a, i) => a.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    show(i);
    box.showModal();
  }));
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-go]');
    if (b && b.dataset.go !== 'x') show(n + +b.dataset.go);
    else if (b || e.target === box) box.close();
  });
  box.addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (step && !(e.key === ' ' && e.target.closest('button'))) { e.preventDefault(); show(n + step); }
    if (e.key === 'Home') show(0);
    if (e.key === 'End') show(links.length - 1);
  });
  box.addEventListener('close', () => links[n].focus());
}

// A wide figure scrolls on a phone. There it takes the focus, so that the arrow keys move it.
const broad = document.querySelectorAll('.broad');
const reach = () => broad.forEach(b => {
  if (b.scrollWidth > b.clientWidth + 1) {
    b.tabIndex = 0;
    b.setAttribute('role', 'region');
    b.setAttribute('aria-label', 'Figure');
  } else ['tabindex', 'role', 'aria-label'].forEach(a => b.removeAttribute(a));
});
if (broad.length) { reach(); addEventListener('resize', reach); }
