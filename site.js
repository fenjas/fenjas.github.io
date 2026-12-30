// Shared by every page: the motion switch, the looping gameplay clips and the screenshot viewer.
// Pages work without it: clips show their poster and screenshots still scroll.
window.Site = (() => {
  const root = document.documentElement;
  const listeners = [];
  let saved = null;
  try { saved = localStorage.getItem('motion'); } catch (e) { /* storage blocked */ }
  let on = saved ? saved === 'on' : !matchMedia('(prefers-reduced-motion: reduce)').matches;

  const button = document.querySelector('.motion');
  function apply() {
    root.classList.toggle('still', !on);
    if (button) button.textContent = on ? 'Pause motion' : 'Play motion';
    listeners.forEach(f => f(on));
  }

  // Runs start() while el is on screen and motion is on, and stop() otherwise.
  function whileVisible(el, start, stop) {
    let seen = false, running = false;
    const update = () => {
      const want = seen && on && !document.hidden;
      if (want === running) return;
      running = want;
      if (want) start(); else stop();
    };
    new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; update(); }, { rootMargin: '80px' }).observe(el);
    listeners.push(update);
    document.addEventListener('visibilitychange', update);
  }

  // A requestAnimationFrame loop that only runs while el is on screen. step(dt) gets seconds.
  function loop(el, step) {
    let id = 0, last = 0;
    const tick = now => {
      id = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      step(dt);
    };
    whileVisible(el, () => { last = performance.now(); id = requestAnimationFrame(tick); }, () => cancelAnimationFrame(id));
  }

  if (button) button.addEventListener('click', () => {
    on = !on;
    try { localStorage.setItem('motion', on ? 'on' : 'off'); } catch (e) { /* storage blocked */ }
    apply();
  });

  for (const v of document.querySelectorAll('video[data-loop]')) {
    whileVisible(v, () => { const p = v.play(); if (p) p.catch(() => {}); }, () => v.pause());
  }

  // Screenshot viewer
  const shots = [...document.querySelectorAll('.shots img')];
  if (shots.length && window.HTMLDialogElement) {
    const box = document.createElement('dialog');
    box.className = 'viewer';
    box.setAttribute('aria-label', 'Screenshot viewer');
    box.innerHTML = '<img alt=""><p></p><div><button type="button" data-go="-1">Previous</button><button type="button" data-go="1">Next</button><button type="button" data-close>Close</button></div>';
    document.body.append(box);
    let at = 0;
    const show = i => {
      at = (i + shots.length) % shots.length;
      box.querySelector('img').src = shots[at].src;
      box.querySelector('img').alt = shots[at].alt;
      box.querySelector('p').textContent = shots[at].alt;
    };
    shots.forEach((img, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'shot';
      b.setAttribute('aria-label', 'Enlarge: ' + img.alt);
      img.replaceWith(b);
      b.append(img);
      b.addEventListener('click', () => { show(i); box.showModal(); });
    });
    box.addEventListener('click', e => {
      if (e.target.dataset.go) show(at + Number(e.target.dataset.go));
      else if (e.target === box || 'close' in e.target.dataset) box.close();
    });
    box.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') show(at - 1);
      if (e.key === 'ArrowRight') show(at + 1);
    });
  }

  apply();
  return { loop, whileVisible, get on() { return on; } };
})();
