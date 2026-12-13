// Game-style guide: the mascot talks to you in a frosted-glass dialogue box, typing letter by letter.
export function createGuide(root) {
  const el = document.createElement('div');
  el.className = 'guide';
  el.innerHTML = `
    <div class="guide-face"><img src="/assets/ui/mascot-256.png" alt=""><span class="guide-name">Bhavz</span></div>
    <p class="guide-text"><span class="guide-typed"></span><span class="guide-caret"></span></p>`;
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  root.appendChild(el);
  const typed = el.querySelector('.guide-typed');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let timer = null, current = '';

  function say(text) {
    if (text === current) return;
    current = text;
    clearTimeout(timer);
    if (!text) { el.classList.remove('on', 'talking'); return; }
    const show = () => {
      el.classList.add('on', 'talking');
      if (reduce) { typed.textContent = text; el.classList.remove('talking'); return; }
      let i = 0;
      typed.textContent = '';
      const step = () => {
        typed.textContent = text.slice(0, ++i);
        if (i >= text.length) { el.classList.remove('talking'); return; }
        const ch = text[i - 1];
        timer = setTimeout(step, /[.,!?—·]/.test(ch) ? 170 : 26 + Math.random() * 18); // brief pause at punctuation
      };
      step();
    };
    // a new message while one is showing: pop the box briefly so it reads as a fresh line
    if (el.classList.contains('on')) { el.classList.remove('on'); timer = setTimeout(show, 260); }
    else show();
  }
  return { say, el };
}
