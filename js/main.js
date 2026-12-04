// Mobile nav toggle
const toggle = document.querySelector('.nav-toggle');
const links = document.querySelector('.nav-links');
if (toggle && links) {
  toggle.addEventListener('click', () => {
    links.classList.toggle('open');
    toggle.textContent = links.classList.contains('open') ? '\u2715' : '\u2630';
  });
  links.querySelectorAll('a').forEach(a =>
    a.addEventListener('click', () => {
      links.classList.remove('open');
      toggle.textContent = '\u2630';
    })
  );
}

// Scroll reveal
const els = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window && els.length) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  els.forEach(el => io.observe(el));
} else {
  els.forEach(el => el.classList.add('in'));
}

// Autoplay clips only while on screen, so a gallery page doesn't
// download every video up front. Videos use preload="none" and
// start loading the first time they scroll near the viewport.
const clips = document.querySelectorAll('video[data-autoplay]');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const tryPlay = v => { const p = v.play(); if (p) p.catch(() => {}); };
if ('IntersectionObserver' in window && clips.length) {
  const vo = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      const v = e.target;
      if (e.isIntersecting) {
        if (reduceMotion) { v.preload = 'metadata'; v.controls = true; }
        else tryPlay(v);
      } else if (!v.paused) {
        v.pause();
      }
    });
  }, { rootMargin: '200px 0px' });
  clips.forEach(v => vo.observe(v));
  // A clip that fails to load hides its tile instead of leaving a black box
  clips.forEach(v => v.addEventListener('error', () => {
    const tile = v.closest('.tile');
    if (tile) tile.hidden = true;
  }));
} else {
  clips.forEach(tryPlay);
}

// Hero reel: shuffle the clips, play one at a time, and crossfade
// into the next shortly before the current one ends. People who prefer
// reduced motion get the first clip's opening frame, held still.
const reel = document.querySelector('[data-hero-reel]');
if (reel && reduceMotion) {
  const first = reel.querySelector('video');
  if (first) { first.preload = 'auto'; first.classList.add('is-on'); }
} else if (reel) {
  const vids = [...reel.querySelectorAll('video')];
  for (let i = vids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [vids[i], vids[j]] = [vids[j], vids[i]];
  }
  const FADE = 1.6;
  let idx = 0;
  let startedAt = 0;

  const start = (v) => {
    v.preload = 'auto';
    v.currentTime = 0;
    startedAt = performance.now();
    const show = () => { if (v === vids[idx]) v.classList.add('is-on'); };
    if (v.readyState >= 3) show(); else v.addEventListener('canplay', show, { once: true });
    tryPlay(v);
  };

  // Skip clips that failed to load so a missing file can't stall the reel
  const advance = () => {
    const cur = vids[idx];
    let n = idx, tries = 0;
    do { n = (n + 1) % vids.length; } while (vids[n].dataset.broken && ++tries < vids.length);
    if (vids[n].dataset.broken) { cur.classList.remove('is-on'); return; }
    if (vids[n] === cur) { cur.currentTime = 0; tryPlay(cur); return; }
    idx = n;
    const next = vids[idx];
    start(next);
    cur.classList.remove('is-on');
    setTimeout(() => { if (cur !== vids[idx]) cur.pause(); }, FADE * 1000 + 200);
    vids[(idx + 1) % vids.length].preload = 'auto';
  };

  vids.forEach(v => {
    const check = () => {
      if (v !== vids[idx]) return;                         // only the active clip drives the reel
      if (performance.now() - startedAt < 1000) return;    // ignore stale times right after a restart
      if (v.ended || (v.duration && v.duration - v.currentTime < FADE)) advance();
    };
    v.addEventListener('timeupdate', check);
    v.addEventListener('ended', check);
    v.addEventListener('error', () => {
      v.dataset.broken = '1';
      if (v === vids[idx]) advance();
    });
  });

  start(vids[0]);
  if (vids[1]) vids[1].preload = 'auto';
}
