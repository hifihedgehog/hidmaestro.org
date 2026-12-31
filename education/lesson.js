// The practice questions. Nothing of them is loaded before somebody presses Start.
const practice = document.getElementById('practice');
if (practice) {
  const start = practice.querySelector('button'), place = start.parentElement, say = practice.querySelector('[role=status]');
  practice.hidden = false;
  start.addEventListener('click', async () => {
    if (start.getAttribute('aria-disabled') === 'true') return;
    start.setAttribute('aria-disabled', 'true');
    say.textContent = '';
    try {
      const look = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/education/bank/view.css' });
      const styled = new Promise((good, bad) => { look.onload = good; look.onerror = bad; });
      document.head.append(look);
      const [view] = await Promise.all([import('/education/bank/view.mjs'), styled]);
      await view.practice(place, practice.dataset.bank, { dark: true });
      place.querySelector('.as-ask')?.focus();
    } catch {
      start.setAttribute('aria-disabled', 'false');
      say.textContent = 'The questions didn\u2019t load. Check the connection and press Start again.';
    }
  });
}

// The choice above the standards works by the style sheet alone. Where the browser doesn't know
// :has() (Firefox before 121, Chrome before 105), this does the same.
const lists = document.querySelector('.ls-tables'), choice = lists?.querySelector('.ls-pick');
if (choice && !CSS.supports('selector(:has(a))')) {
  const pick = () => {
    const on = choice.querySelector('input:checked').id.slice(2);
    for (const t of lists.querySelectorAll('[data-fw]')) t.hidden = on !== '0' && t.dataset.fw !== on;
  };
  choice.addEventListener('change', pick);
  addEventListener('pageshow', pick);          // back on this page, the browser still has the choice
}

// A table that is wider than its place can be reached with Tab and read with the arrow keys.
for (const box of document.querySelectorAll('.scroll:not([tabindex], .broad)')) {
  new ResizeObserver(() => {
    const wide = box.scrollWidth > box.clientWidth + 1;
    for (const [k, v] of [['tabindex', '0'], ['role', 'region'], ['aria-label', 'Table']]) wide ? box.setAttribute(k, v) : box.removeAttribute(k);
  }).observe(box);
}

// "Get everything" is packed here from the files of the list, so that they lie on the
// server once. Without this script its link leads to the list.
for (const a of document.querySelectorAll('a[data-zip]')) {
  a.closest('li')?.removeAttribute('hidden');
  const label = a.firstChild, word = label.data, say = document.createElement('span');
  say.className = 'vh';
  say.setAttribute('role', 'status');
  a.after(say);
  a.addEventListener('click', async e => {
    e.preventDefault();
    if (a.getAttribute('aria-busy') === 'true') return;
    a.setAttribute('aria-busy', 'true');
    label.data = 'Packing\u2026';
    say.textContent = 'Packing the files.';
    try {
      const { pack } = await import('/education/zip.js'), folder = a.dataset.zip.replace(/\.zip$/, '');
      await pack(a.dataset.zip, a.dataset.files.split(' ').map(f => [`${folder}/${f}`, f]));
      say.textContent = 'The download has started.';
      say.className = 'vh';
    } catch {
      say.textContent = 'The files didn\u2019t load. Check the connection and press again.';
      say.className = 'ls-say';
    }
    label.data = word;
    a.setAttribute('aria-busy', 'false');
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
