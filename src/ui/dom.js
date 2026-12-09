// Tiny DOM helpers for UI modules (each module owns its CSS, injected once via injectCSS).

/** Inject a <style id> once (re-injecting the same id replaces it — handy while iterating). */
export function injectCSS(id, css) {
  let s = document.getElementById('css-' + id);
  if (!s) { s = document.createElement('style'); s.id = 'css-' + id; document.head.appendChild(s); }
  if (s.textContent !== css) s.textContent = css;
  return s;
}

/** Load an external CSS stylesheet into <head> once by id. */
export function loadCSS(id, href) {
  let link = document.getElementById('css-' + id);
  if (!link) {
    link = document.createElement('link');
    link.id = 'css-' + id;
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  } else if (href && link.getAttribute('href') !== href) {
    link.href = href;
  }
  return link;
}

/**
 * Create an element. props: {class, id, text, html, style (string|object), attrs, dataset, on: {event: fn},
 * onclick..., title, value, type, ...any property}. Children: nodes, strings, arrays, null.
 */
export function el(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null) continue;
    if (k === 'class' || k === 'className') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'style') { if (typeof v === 'string') e.style.cssText = v; else Object.assign(e.style, v); }
    else if (k === 'attrs') for (const [a, av] of Object.entries(v)) e.setAttribute(a, av);
    else if (k === 'dataset') Object.assign(e.dataset, v);
    else if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k.startsWith('data-')) e.setAttribute(k, v);
    else e[k] = v;
  }
  append(e, children);
  return e;
}

function append(parent, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(parent, c);
    else parent.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
}

export function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); return node; }
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/** Toggle switch element bound to a getter/setter. */
export function toggle(label, get, set) {
  const t = el('label', { class: 'toggle interactive' }, el('span', { class: 'knob' }), el('span', { text: label }));
  const sync = () => t.classList.toggle('on', !!get());
  t.addEventListener('click', (e) => { e.preventDefault(); set(!get()); sync(); });
  sync();
  t.sync = sync;
  return t;
}

/** Segmented control: options [{value, label}]. */
export function segmented(options, get, set) {
  const s = el('div', { class: 'seg interactive' });
  const sync = () => { for (const b of s.children) b.classList.toggle('active', b.dataset.value === String(get())); };
  for (const o of options) s.appendChild(el('button', { text: o.label, dataset: { value: String(o.value) }, onclick: () => { set(o.value); sync(); } }));
  sync();
  s.sync = sync;
  return s;
}

/** Fade an element in/out with a CSS transition; resolves when done. */
export function fade(node, show, ms = 300) {
  return new Promise((res) => {
    node.style.transition = `opacity ${ms}ms ease`;
    if (show) {
      node.classList.remove('hidden');
      node.style.opacity = '0';
      requestAnimationFrame(() => { node.style.opacity = '1'; setTimeout(res, ms); });
    } else {
      node.style.opacity = '0';
      setTimeout(() => { node.classList.add('hidden'); res(); }, ms);
    }
  });
}
