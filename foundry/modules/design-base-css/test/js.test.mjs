// The vanilla scripts: motion preference, count-up, scroll reveal, stagger, skip link, viewport meta, print in light.
// Fakes stand in for the window; a jsdom leg (when FOUNDRY_JSDOM_DIR or the app provides jsdom) runs the DOM parts
// against a real DOM implementation.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import {
  MOTION_STORAGE_KEY, applyMotion, countUp, currentMotion, ensureViewportFit, focusTarget, initMotion, initSkipLinks,
  observeReveal, prefersReducedMotion, printInLight, readStoredMotion, setMotionPreference, staggerIndex,
} from "../js/index.js";

class FakeEl {
  constructor(attrs = {}) { this.attrs = new Map(Object.entries(attrs)); this.classes = new Set(); this.textContent = ""; this.props = new Map(); this.listeners = new Map(); this.children = []; }
  getAttribute(n) { return this.attrs.has(n) ? this.attrs.get(n) : null; }
  setAttribute(n, v) { this.attrs.set(n, String(v)); }
  removeAttribute(n) { this.attrs.delete(n); }
  hasAttribute(n) { return this.attrs.has(n); }
  get classList() { const c = this.classes; return { add: (x) => c.add(x), remove: (x) => c.delete(x), contains: (x) => c.has(x) }; }
  get style() { return { setProperty: (k, v) => this.props.set(k, v) }; }
}

/** A window whose OS setting, storage and frame clock the test controls. */
function fakeWindow({ reduce = false, stored = null, storage = true, raf = true } = {}) {
  const root = new FakeEl();
  const mql = { matches: reduce, listeners: new Set(), addEventListener: (t, f) => mql.listeners.add(f), removeEventListener: (t, f) => mql.listeners.delete(f) };
  const store = new Map(stored ? [[MOTION_STORAGE_KEY, stored]] : []);
  const frames = [];
  const events = new Map();
  const win = {
    document: { documentElement: root },
    matchMedia: (q) => { assert.equal(q, "(prefers-reduced-motion: reduce)"); return mql; },
    addEventListener: (t, f) => events.set(t, f),
    removeEventListener: (t) => events.delete(t),
    setOs(v) { mql.matches = v; for (const f of mql.listeners) f(); },
    tick(now) { const due = frames.splice(0); for (const f of due) f(now); },
    events, mql, root, store, frames,
  };
  if (storage === "throws") Object.defineProperty(win, "localStorage", { get() { throw new Error("denied"); } });
  else if (storage) win.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  if (raf) {
    win.requestAnimationFrame = function (cb) { assert.equal(this, win, "called with its window as this"); frames.push(cb); return frames.length; };
    win.cancelAnimationFrame = function () { assert.equal(this, win); frames.length = 0; };
  }
  return win;
}

test("[INV-design-base-css-17] the stored preference is applied, capped by the OS, and followed when the OS setting changes", () => {
  const win = fakeWindow({ stored: "full" });
  const { level, dispose } = initMotion({ win });
  assert.equal(level, "full");
  assert.equal(win.root.getAttribute("data-motion"), null, "full removes the attribute");
  win.setOs(true);
  assert.equal(win.root.getAttribute("data-motion"), "reduced", "the OS caps a stored full");
  assert.equal(currentMotion(win), "reduced");
  win.setOs(false);
  assert.equal(win.root.getAttribute("data-motion"), null, "and the stored full comes back");
  dispose();
  assert.equal(win.mql.listeners.size, 0);

  const still = fakeWindow({ reduce: true, stored: "static" });
  assert.equal(initMotion({ win: still }).level, "static", "static is never loosened");
  assert.equal(initMotion({ win: fakeWindow({ stored: "nonsense" }) }).level, "full");
  assert.equal(initMotion({ win: fakeWindow({ storage: "throws", reduce: true }) }).level, "reduced", "blocked storage still honours the OS");

  const chooser = fakeWindow({ reduce: true });
  assert.equal(setMotionPreference("full", { win: chooser }), "reduced");
  assert.equal(chooser.store.get(MOTION_STORAGE_KEY), "full", "the choice is kept for when the OS setting goes away");
  assert.equal(setMotionPreference("static", { win: chooser }), "static");
  assert.throws(() => setMotionPreference("fast", { win: chooser }), TypeError);
  assert.throws(() => initMotion({ win: {} }), TypeError);
  assert.equal(readStoredMotion({ getItem: () => { throw new Error("x"); } }), null);
  assert.equal(prefersReducedMotion({ matchMedia: () => { throw new Error("x"); } }), false);
  assert.equal(prefersReducedMotion({}), false);
  assert.equal(applyMotion({ documentElement: new FakeEl() }, "reduced"), "reduced");
});

test("[INV-design-base-css-18] countUp ends on the exact value, and writes it at once when motion is reduced or static", () => {
  const win = fakeWindow();
  const el = { textContent: "" };
  countUp(el, 1284, { win, duration: 100 });
  assert.equal(el.textContent, "0");
  win.tick(0);
  win.tick(50);
  const mid = Number(el.textContent);
  assert.ok(mid > 0 && mid < 1284, `mid-way value ${mid}`);
  win.tick(100);
  assert.equal(el.textContent, "1284");
  assert.equal(win.frames.length, 0, "no frame after the end");

  const cancelled = { textContent: "" };
  const cancel = countUp(cancelled, 42.5, { win, duration: 1000, format: (n) => n.toFixed(1) });
  win.tick(0);
  cancel();
  assert.equal(cancelled.textContent, "42.5", "a cancel writes the final value");
  for (const level of ["reduced", "static"]) {
    const quiet = { textContent: "" };
    countUp(quiet, 7, { win, level });
    assert.equal(quiet.textContent, "7");
  }
  const reduced = fakeWindow({ reduce: true });
  const out = { textContent: "" };
  countUp(out, 9, { win: reduced });
  assert.equal(out.textContent, "9", "the OS setting is enough");
  assert.equal(reduced.frames.length, 0);
  const noRaf = { textContent: "" };
  countUp(noRaf, 3, { win: fakeWindow({ raf: false }) });
  assert.equal(noRaf.textContent, "3");
  assert.throws(() => countUp(out, Number.NaN, { win }), TypeError);
});

/** A container whose querySelectorAll returns the given elements, and a fake IntersectionObserver class. */
function revealFixture(count) {
  const els = Array.from({ length: count }, () => new FakeEl());
  const root = { querySelectorAll: (sel) => { assert.equal(sel, ".fd-reveal"); return els; } };
  const observers = [];
  class IO {
    constructor(cb, opts) { this.cb = cb; this.opts = opts; this.watched = new Set(); this.connected = true; observers.push(this); }
    observe(el) { this.watched.add(el); }
    unobserve(el) { this.watched.delete(el); }
    disconnect() { this.connected = false; this.watched.clear(); }
    fire(el, isIntersecting = true) { this.cb([{ target: el, isIntersecting }], this); }
  }
  return { els, root, IO, observers };
}

test("[INV-design-base-css-19] a reveal hides nothing without script, without IntersectionObserver or under static", () => {
  const { els, root, IO, observers } = revealFixture(3);
  const win = fakeWindow();
  win.IntersectionObserver = IO;
  const dispose = observeReveal(root, { win });
  assert.deepEqual(els.map((e) => e.getAttribute("data-reveal")), ["pending", "pending", "pending"]);
  const [io] = observers;
  io.fire(els[0], false);
  assert.equal(els[0].getAttribute("data-reveal"), "pending");
  io.fire(els[0]);
  assert.equal(els[0].getAttribute("data-reveal"), "shown");
  assert.equal(io.watched.has(els[0]), false, "shown once, then unobserved");
  dispose();
  assert.deepEqual(els.map((e) => e.getAttribute("data-reveal")), ["shown", "shown", "shown"], "dispose shows the rest");
  assert.equal(io.connected, false);

  const still = revealFixture(2);
  const staticWin = fakeWindow({ stored: "static" });
  staticWin.IntersectionObserver = still.IO;
  initMotion({ win: staticWin });
  observeReveal(still.root, { win: staticWin });
  assert.equal(still.observers.length, 0, "no observer under static");
  assert.deepEqual(still.els.map((e) => e.getAttribute("data-reveal")), ["shown", "shown"]);

  const old = revealFixture(1);
  observeReveal(old.root, { win: fakeWindow() });
  assert.equal(old.els[0].getAttribute("data-reveal"), "shown", "no IntersectionObserver: shown at once");
});

test("[INV-design-base-css-20] stagger numbers children, the skip link moves focus, the viewport meta is fixed and print goes light", () => {
  const lists = [{ children: [new FakeEl(), new FakeEl(), new FakeEl()] }, { children: [new FakeEl()] }];
  assert.equal(staggerIndex({ querySelectorAll: () => lists }), 4);
  assert.deepEqual(lists[0].children.map((c) => c.props.get("--fd-i")), ["0", "1", "2"]);

  // The skip link, against a fake document.
  const handlers = new Map();
  const doc = { activeElement: null, addEventListener: (t, f) => handlers.set(t, f), removeEventListener: (t) => handlers.delete(t), getElementById: (id) => (id === "main" ? main : null) };
  const main = Object.assign(new FakeEl(), { ownerDocument: doc, focus() { if (this.hasAttribute("tabindex")) doc.activeElement = this; }, blurFns: [], addEventListener(t, f) { this.blurFns.push(f); } });
  const link = (href) => ({ closest: (sel) => (sel.includes("fd-skip-link") ? { getAttribute: () => href } : null) });
  const offSkip = initSkipLinks(doc);
  let prevented = false;
  handlers.get("click")({ target: link("#main"), preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(doc.activeElement, main);
  assert.equal(main.getAttribute("tabindex"), "-1");
  main.blurFns[0]();
  assert.equal(main.hasAttribute("tabindex"), false, "the tabindex goes on blur");
  for (const href of ["#nowhere", "#", "/elsewhere", "#%E0%A4%A"]) {
    prevented = false;
    handlers.get("click")({ target: link(href), preventDefault: () => { prevented = true; } });
    assert.equal(prevented, false, `${href} is left to the browser`);
  }
  handlers.get("click")({ target: { closest: () => null }, preventDefault: () => assert.fail("not a skip link") });
  offSkip();
  assert.equal(handlers.size, 0);

  const win = fakeWindow();
  win.root.setAttribute("data-mode", "dark");
  win.root.classList.add("dark");
  const off = printInLight(win);
  win.events.get("beforeprint")();
  assert.equal(win.root.getAttribute("data-mode"), "light");
  assert.equal(win.root.classList.contains("dark"), false);
  win.events.get("afterprint")();
  assert.equal(win.root.getAttribute("data-mode"), "dark");
  assert.equal(win.root.classList.contains("dark"), true);
  off();
  assert.equal(win.events.size, 0);
  const plain = fakeWindow();
  printInLight(plain);
  plain.events.get("beforeprint")();
  plain.events.get("afterprint")();
  assert.equal(plain.root.getAttribute("data-mode"), null, "an unset mode stays unset");
  assert.doesNotThrow(() => printInLight({})());
});

function jsdomDir() {
  for (const r of [process.env.FOUNDRY_JSDOM_DIR, process.cwd()].filter(Boolean)) {
    const dir = join(resolve(r), "node_modules", "jsdom");
    if (existsSync(join(dir, "package.json"))) return dir;
  }
  try { return resolve(createRequire(import.meta.url).resolve("jsdom"), "..", ".."); } catch { return null; }
}
const JSDOM_DIR = jsdomDir();

test("[INV-design-base-css-21] in a real DOM the skip link focuses main without making it a Tab stop", { skip: JSDOM_DIR ? false : "jsdom is not installed (set FOUNDRY_JSDOM_DIR)" }, async () => {
  const { JSDOM } = await import(pathToFileURL(join(JSDOM_DIR, "lib", "api.js")).href);
  const dom = new JSDOM('<!doctype html><head></head><body><a class="fd-skip-link" href="#main">Skip</a><nav><a href="#x">x</a></nav><main id="main"><h1>Hi</h1></main><a data-skip-link href="#missing">m</a><a data-skip-link href="#%E0%A4%A">bad</a></body>');
  const doc = dom.window.document;
  const off = initSkipLinks(doc);
  const main = doc.getElementById("main");
  const click = (el) => el.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, cancelable: true }));
  assert.equal(click(doc.querySelector(".fd-skip-link")), false, "default prevented");
  assert.equal(doc.activeElement, main);
  assert.equal(main.getAttribute("tabindex"), "-1");
  main.blur();
  assert.equal(main.hasAttribute("tabindex"), false, "no lasting Tab stop");
  assert.equal(click(doc.querySelector('[href="#missing"]')), true, "a missing target is left to the browser");
  assert.equal(click(doc.querySelector('[href="#%E0%A4%A"]')), true, "a malformed fragment is left to the browser");
  off();
  assert.equal(click(doc.querySelector(".fd-skip-link")), true, "removed");
  const button = doc.createElement("button");
  doc.body.append(button);
  assert.equal(focusTarget(button), true);
  assert.equal(button.hasAttribute("tabindex"), false, "an already focusable element gets no tabindex");
  // The viewport meta: created when missing, fixed when present.
  assert.equal(ensureViewportFit(doc), "width=device-width, initial-scale=1, viewport-fit=cover");
  assert.equal(doc.querySelectorAll('meta[name="viewport"]').length, 1);
  doc.querySelector('meta[name="viewport"]').setAttribute("content", "width=device-width");
  ensureViewportFit(doc);
  assert.match(doc.querySelector('meta[name="viewport"]').getAttribute("content"), /viewport-fit=cover/);
  // Stagger with real elements sets the custom property inline.
  doc.body.insertAdjacentHTML("beforeend", '<ul class="fd-stagger"><li>a</li><li>b</li></ul>');
  staggerIndex(doc);
  assert.equal(doc.querySelector(".fd-stagger li:last-child").style.getPropertyValue("--fd-i"), "1");
  dom.window.close();
});
