import test from 'node:test';
import assert from 'node:assert/strict';
import {mountWordRotator} from '../lib/word-rotator.js';
import {mountMarquee} from '../lib/marquee.js';

// Issue #6 (UI-01 do PR #7): no Chromium, estilo alterado via el.style só vira atributo quando
// é lido. Um removeAttribute('style') sem leitura prévia é seguido de style="" recriado na
// próxima sincronização. O dublê abaixo modela esse comportamento observado no Chrome; não
// substitui o teste em navegador registrado no PR.
class LazyEl extends EventTarget {
  constructor(tag = 'span', style = null) {
    super(); this.tag = tag; this.childNodes = []; this.parentNode = null; this.attrs = new Map(); this.text = '';
    if (style !== null) this.attrs.set('style', style);
    this.dirty = false; const self = this;
    this.style = new Proxy({}, {set(o, k, v) { o[k] = v; self.dirty = true; return true; }});
  }
  sync() { if (this.dirty) { this.dirty = false; this.attrs.set('style', Object.entries(this.style).map(([k, v]) => `${k}: ${v};`).join(' ')); } }
  getAttribute(k) { if (k === 'style') this.sync(); return this.attrs.get(k) ?? null; }
  setAttribute(k, v) { if (k === 'style') this.dirty = false; this.attrs.set(k, String(v)); }
  removeAttribute(k) {
    this.attrs.delete(k);
    if (k === 'style') { for (const key of Object.keys(this.style)) delete this.style[key]; } // dirty continua: recria style=""
  }
  get children() { return this.childNodes; }
  set textContent(v) { this.text = v; }
  append(...xs) { for (const x of xs) { x.remove(); x.parentNode = this; this.childNodes.push(x); } }
  replaceChildren(...xs) { for (const x of [...this.childNodes]) x.remove(); this.append(...xs); }
  remove() { if (this.parentNode) { this.parentNode.childNodes = this.parentNode.childNodes.filter(x => x !== this); this.parentNode = null; } }
  contains(x) { return x === this || this.childNodes.some(c => c.contains(x)); }
  querySelectorAll() { return []; }
  matches() { return false; }
  get offsetLeft() { return this.parentNode ? this.parentNode.childNodes.indexOf(this) * 100 : 0; }
  cloneNode() { return new LazyEl(this.tag); }
  animate() { return {cancel() {}}; }
}
function env(t) {
  const mq = Object.assign(new EventTarget(), {matches: false});
  const globals = {
    document: Object.assign(new EventTarget(), {hidden: false, activeElement: null, createElement: tag => new LazyEl(tag)}),
    matchMedia: () => mq,
    IntersectionObserver: class { observe() {} disconnect() {} },
    ResizeObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: () => 1, cancelAnimationFrame() {}, setInterval: () => 1, clearInterval() {},
  };
  const original = Object.fromEntries(Object.keys(globals).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(globals)) Object.defineProperty(globalThis, k, {value: v, writable: true, configurable: true});
  t.after(() => { for (const [k, d] of Object.entries(original)) d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k]; });
}
test('rotator sem style original termina sem o atributo, mesmo sem leitura intermediária', t => {
  env(t); const el = new LazyEl('span');
  mountWordRotator(el, {words: ['Chile', 'Brasil']}).dispose();
  assert.equal(el.getAttribute('style'), null);
  mountWordRotator(el, {words: ['Chile', 'Brasil']}); mountWordRotator(el, {words: ['Chile', 'Brasil']}).dispose();
  assert.equal(el.getAttribute('style'), null);
});
test('rotator preserva style original existente', t => {
  env(t); const el = new LazyEl('span', 'color: red;');
  mountWordRotator(el, {words: ['A', 'B']}).dispose();
  assert.equal(el.getAttribute('style'), 'color: red;');
});
test('marquee sem style original termina sem o atributo', t => {
  env(t); const track = new LazyEl('div'); track.append(new LazyEl('span'), new LazyEl('span'));
  mountMarquee(track, {speed: 40}).dispose();
  assert.equal(track.getAttribute('style'), null);
  assert.equal(track.children.length, 2);
});
