// VN Motion — infinite marquee (logos, partners, keywords). No dependencies.
// The track's children are cloned once so the strip loops seamlessly. Motion runs on its own
// clock, pauses on hover/focus, off screen and in hidden tabs, and stays still for reduced motion.

/** Horizontal offset in px for a loop of `width` px moving at `speed` px/s (negative = leftwards). */
export function marqueeOffset(seconds, speed, width, direction = 'left') {
  if (!(width > 0) || !Number.isFinite(seconds) || !Number.isFinite(speed)) return 0;
  const d = (seconds * Math.abs(speed)) % width;
  return direction === 'right' ? d - width : -d;
}

// Mount owns track inline styles and its generated clones until dispose.
const mounted = new WeakMap();
const noop = () => ({setPaused() {}, dispose() {}});
function restoreStyle(el, value) {
  // Lê antes de remover: o Chromium sincroniza o style alterado via CSSOM de forma
  // preguiçosa e recriaria style="" depois do removeAttribute (issue #6).
  el.getAttribute('style');
  if (value === null) el.removeAttribute('style'); else el.setAttribute('style', value);
}

export function mountMarquee(track, {speed = 40, direction = 'left', pauseOnHover = true, gap = 0} = {}) {
  if (!track || typeof matchMedia !== 'function' || typeof IntersectionObserver !== 'function' ||
      typeof ResizeObserver !== 'function' || typeof requestAnimationFrame !== 'function') return noop();
  mounted.get(track)?.dispose();
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const originals = [...track.children];
  if (!originals.length || !Number.isFinite(speed) || speed === 0) return noop();
  const originalStyle = track.getAttribute('style');
  const clones = originals.map(el => {
    const c = el.cloneNode(true);
    c.setAttribute('aria-hidden', 'true');
    c.setAttribute('inert', '');
    c.style.pointerEvents = 'none';
    for (const n of [c, ...c.querySelectorAll('*')]) {
      n.removeAttribute('id');
      if (n.matches('a,button,input,select,textarea,[tabindex],[contenteditable],summary,iframe,audio,video')) n.setAttribute('tabindex', '-1');
      if (n.matches('button,input,select,textarea,fieldset')) n.setAttribute('disabled', '');
      n.removeAttribute('autofocus');
    }
    return c;
  });
  let raf = 0, last = null, time = 0, visible = false, hover = false;
  let focused = track.contains(document.activeElement), paused = false, dead = false, loop = 0;
  const measure = () => { loop = clones[0].parentNode === track ? clones[0].offsetLeft - originals[0].offsetLeft : 0; };
  const active = () => !dead && visible && !paused && !hover && !focused && !document.hidden && !mq.matches && loop > 0;
  function frame(now) {
    raf = 0;
    if (!active()) { last = null; return; }
    time += last === null ? 0 : Math.max(0, Math.min(.1, (now-last)/1000));
    last = now;
    track.style.transform = `translate3d(${marqueeOffset(time, speed, loop, direction)}px,0,0)`;
    raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf && active()) raf = requestAnimationFrame(frame); };
  const sleep = () => { if (raf) cancelAnimationFrame(raf); raf = 0; last = null; };
  const sync = () => { if (active()) wake(); else sleep(); };
  const apply = () => {
    if (dead) return;
    if (mq.matches) {
      sleep(); clones.forEach(c => c.remove()); restoreStyle(track, originalStyle);
      time = 0; loop = 0;
    } else {
      if (clones[0].parentNode !== track) track.append(...clones);
      Object.assign(track.style, {display:'flex', width:'max-content', gap: Number.isFinite(gap) && gap > 0 ? gap+'px' : track.style.gap, willChange:'transform'});
      measure(); sync();
    }
  };
  const io = new IntersectionObserver(([e]) => { if (dead || !e) return; visible = e.isIntersecting; sync(); });
  const ro = new ResizeObserver(() => { if (dead) return; measure(); sync(); });
  const enter = () => { hover = true; sync(); };
  const leave = () => { hover = false; sync(); };
  const focusIn = () => { focused = true; sync(); };
  const focusOut = e => { focused = !!e.relatedTarget && track.contains(e.relatedTarget); sync(); };
  const onVisibility = () => sync();
  const api = {
    setPaused(v) { if (dead) return; paused = !!v; sync(); },
    dispose() {
      if (dead) return;
      dead = true; sleep(); io.disconnect(); ro.disconnect();
      track.removeEventListener('pointerenter', enter); track.removeEventListener('pointerleave', leave);
      track.removeEventListener('focusin', focusIn); track.removeEventListener('focusout', focusOut);
      document.removeEventListener('visibilitychange', onVisibility); mq.removeEventListener('change', apply);
      clones.forEach(c => c.remove()); restoreStyle(track, originalStyle); mounted.delete(track);
    }
  };
  if (pauseOnHover) { track.addEventListener('pointerenter', enter); track.addEventListener('pointerleave', leave); }
  track.addEventListener('focusin', focusIn); track.addEventListener('focusout', focusOut);
  document.addEventListener('visibilitychange', onVisibility); mq.addEventListener('change', apply);
  apply(); io.observe(track); ro.observe(track); mounted.set(track, api);
  return api;
}
