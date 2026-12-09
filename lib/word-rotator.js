// VN Motion — rotating word inside a headline ("Transporte para o [Chile | Brasil | Uruguai]").
// No dependencies; uses the Web Animations API. Screen readers get the full sentence once through
// aria-label instead of hearing every swap. Reduced motion shows the first word without rotating.

/** Index of the word shown at `ms` milliseconds for `count` words changing every `interval` ms. */
export function rotatorIndex(ms, count, interval = 2400) {
  if (!(count > 0) || !(interval > 0) || !Number.isFinite(ms) || ms < 0) return 0;
  return Math.floor(ms / interval) % count;
}

/** Accessible label: "a, b ou c" style list joined with the given conjunction. */
export function rotatorLabel(words, conjunction = 'ou') {
  const list = words.filter(Boolean);
  return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' ' + conjunction + ' ' + list[list.length - 1];
}

// Mount owns the headline's child nodes, aria-label and inline style until dispose.
const mounted = new WeakMap();
const noop = () => ({show() {}, dispose() {}});
function restore(el, name, value) {
  // Chromium sincroniza o atributo style de forma preguiçosa: sem esta leitura, o
  // removeAttribute é seguido de um style="" recriado depois (issue #6, UI-01 do PR #7).
  el.getAttribute(name);
  if (value === null) el.removeAttribute(name); else el.setAttribute(name, value);
}

export function mountWordRotator(el, {words = [], interval = 2400, conjunction = 'ou', duration = 520} = {}) {
  if (!el || typeof matchMedia !== 'function' || typeof IntersectionObserver !== 'function') return noop();
  mounted.get(el)?.dispose();
  const list = Array.isArray(words) ? words.filter(w => typeof w === 'string' && w.trim()) : [];
  if (!list.length) return noop();
  interval = Number.isFinite(interval) && interval > 0 ? Math.max(250, interval) : 2400;
  duration = Number.isFinite(duration) && duration >= 0 ? Math.min(duration, interval) : Math.min(520, interval);
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const originalNodes = [...el.childNodes], originalStyle = el.getAttribute('style'), originalLabel = el.getAttribute('aria-label');
  el.setAttribute('aria-label', rotatorLabel(list, conjunction));
  el.replaceChildren();
  Object.assign(el.style, {display:'inline-grid', verticalAlign:'bottom', overflow:'hidden'});
  const spans = list.map((w,i) => {
    const s = document.createElement('span'); s.textContent = w; s.setAttribute('aria-hidden','true');
    Object.assign(s.style, {gridArea:'1/1', whiteSpace:'nowrap', opacity:i?'0':'1'});
    el.append(s); return s;
  });
  let index = 0, timer = 0, visible = false, dead = false, animations = [];
  const supported = spans.every(s => typeof s.animate === 'function');
  const active = () => !dead && visible && !document.hidden && !mq.matches && supported && spans.length > 1;
  const cancel = () => { for (const animation of animations) animation.cancel(); animations = []; };
  const settle = next => {
    cancel(); index = next;
    spans.forEach((s,i) => { s.style.opacity = i === index ? '1' : '0'; });
  };
  const ease = 'cubic-bezier(.2,.7,.2,1)';
  function show(next) {
    if (dead || mq.matches || !Number.isInteger(next) || !spans[next] || next === index) return;
    const old = index;
    settle(next);
    if (!active() || duration === 0) return;
    const options = {duration,easing:ease,fill:'none'};
    try {
      animations.push(spans[old].animate([{transform:'translateY(0)',opacity:1,filter:'blur(0)'},{transform:'translateY(-60%)',opacity:0,filter:'blur(4px)'}],options));
      animations.push(spans[next].animate([{transform:'translateY(60%)',opacity:0,filter:'blur(4px)'},{transform:'translateY(0)',opacity:1,filter:'blur(0)'}],options));
    } catch { settle(next); }
  }
  const stop = () => { clearInterval(timer); timer = 0; settle(index); };
  const start = () => { if (!timer && active()) timer = setInterval(() => show((index+1)%spans.length),interval); };
  const io = new IntersectionObserver(([e]) => {
    if (dead || !e) return; visible = e.isIntersecting; visible ? start() : stop();
  });
  const onVisibility = () => { if (!dead) document.hidden ? stop() : start(); };
  const onPreference = () => { if (dead) return; if (mq.matches) { stop(); settle(0); } else start(); };
  const api = {
    show(i) { if (!dead && Number.isInteger(i)) show(((i%spans.length)+spans.length)%spans.length); },
    dispose() {
      if (dead) return; dead = true; stop(); io.disconnect();
      document.removeEventListener('visibilitychange',onVisibility); mq.removeEventListener('change',onPreference);
      el.replaceChildren(...originalNodes); restore(el,'style',originalStyle); restore(el,'aria-label',originalLabel);
      mounted.delete(el);
    }
  };
  document.addEventListener('visibilitychange',onVisibility); mq.addEventListener('change',onPreference);
  io.observe(el); mounted.set(el,api);
  return api;
}
