// Content script — runs in the page's isolated world, at document_start.
// Captures user interactions across shadow DOM (via composedPath) and detects
// combobox / OVS picks that Chrome's built-in Recorder misses.

let recording = false;

console.info('[CX Recorder+] content script loaded on', location.href);

// -------- helpers --------

function deepQuery(sel, root = document) {
  const found = root.querySelector(sel);
  if (found) return found;
  for (const el of root.querySelectorAll('*')) {
    if (el.shadowRoot) {
      const hit = deepQuery(sel, el.shadowRoot);
      if (hit) return hit;
    }
  }
  return null;
}

// Build a Chrome-Recorder-compatible selector array from the true event target.
// Priority: aria label, testid chain in composed path, pierce/ selectors.
function buildSelectorsFromPath(path) {
  const testidChain = [];
  for (const node of path) {
    if (node.nodeType !== 1) continue;
    const tid = node.getAttribute?.('data-testid');
    if (tid) testidChain.push(tid);
    if (testidChain.length >= 3) break;
  }
  const selectors = [];

  // aria selector: role + accessible name of the deepest element
  const el = path.find((n) => n.nodeType === 1);
  if (el) {
    const role = el.getAttribute?.('role') || implicitRole(el);
    const name = accessibleName(el);
    if (role && name) selectors.push([`aria/${name}[role="${role}"]`]);
    else if (name) selectors.push([`aria/${name}`]);
  }

  if (testidChain.length >= 2) {
    const combined = `[data-testid='${testidChain[1]}'] [data-testid='${testidChain[0]}']`;
    selectors.push([combined]);
    selectors.push([`pierce/${combined}`]);
  } else if (testidChain.length === 1) {
    selectors.push([`[data-testid='${testidChain[0]}']`]);
    selectors.push([`pierce/[data-testid='${testidChain[0]}']`]);
  }

  // fallback: text-content selector when the element has short text
  if (el && el.textContent && el.textContent.trim().length && el.textContent.trim().length < 60) {
    selectors.push([`text/${el.textContent.trim()}`]);
  }

  return selectors;
}

function implicitRole(el) {
  const tag = el.tagName?.toLowerCase();
  if (tag === 'button') return 'button';
  if (tag === 'a') return 'link';
  if (tag === 'input') {
    const t = el.getAttribute('type');
    if (t === 'checkbox') return 'checkbox';
    if (t === 'radio') return 'radio';
    return 'textbox';
  }
  return null;
}

function accessibleName(el) {
  const label = el.getAttribute?.('aria-label');
  if (label) return label;
  const labelledby = el.getAttribute?.('aria-labelledby');
  if (labelledby) {
    const target = document.getElementById(labelledby);
    if (target?.textContent) return target.textContent.trim();
  }
  const text = el.textContent?.trim();
  if (text && text.length < 60) return text;
  return null;
}

function send(step) {
  if (!recording) return;
  console.debug('[CX Recorder+] step', step.type, step);
  chrome.runtime.sendMessage({ type: 'STEP', step });
}

// -------- combobox detection --------

// web applications heuristics: combobox host has [data-testid$='_combo-box'] or role="combobox";
// options carry testids ending in '_combo-card-title' or role="option".
function isComboboxHost(el) {
  if (!el || el.nodeType !== 1) return false;
  const tid = el.getAttribute?.('data-testid') || '';
  if (tid.includes('combo-box') || tid.includes('combo_box')) return true;
  if (el.getAttribute?.('role') === 'combobox') return true;
  if (el.getAttribute?.('aria-haspopup') === 'listbox') return true;
  return false;
}

function findComboboxAncestor(path) {
  for (const node of path) {
    if (isComboboxHost(node)) return node;
  }
  return null;
}

function isOptionElement(el) {
  if (!el || el.nodeType !== 1) return false;
  const tid = el.getAttribute?.('data-testid') || '';
  if (
    tid.includes('combo-list-item') ||
    tid.includes('combo-card-title') ||
    tid.includes('combo-card') ||
    tid.includes('_option') ||
    tid.endsWith('-item')
  ) return true;
  const role = el.getAttribute?.('role');
  if (role === 'option' || role === 'listitem') return true;
  const tag = el.tagName?.toLowerCase();
  if (
    tag === 'div' ||
    tag === 'div' ||
    tag === 'div'
  ) return true;
  // Clickable web-component wrapper convention
  if (el.hasAttribute?.('clickable')) return true;
  return false;
}

// From a click path that landed on a nested span/text node inside an option,
// walk up to the semantic option element (the one carrying the option testid
// or the div container) — that's the stable selector target.
function normalizeOptionElement(el) {
  let cur = el;
  while (cur) {
    const tid = cur.getAttribute?.('data-testid') || '';
    if (tid.includes('combo-list-item')) return cur;
    if (cur.tagName?.toLowerCase() === 'div') return cur;
    cur = cur.parentElement || cur.getRootNode?.()?.host;
  }
  return el; // fallback to the first-detected option-ish element
}

function findOptionInPath(path) {
  for (const node of path) {
    if (isOptionElement(node)) return node;
  }
  return null;
}

// Track which combobox is currently open so we can attribute the pick to it,
// even when the popover renders in a portal outside the combobox subtree.
let openComboboxContext = null; // { hostTestid, hostText, openedAt }

function comboboxHostSummary(host) {
  return {
    hostTestid: host.getAttribute('data-testid'),
    hostText: host.textContent?.trim().slice(0, 100) || null,
    ariaControls: host.getAttribute('aria-controls'),
    parentTestid: host.closest?.('[data-testid]')?.getAttribute('data-testid') || null
  };
}

// -------- click / pointerdown handler --------
//
// web-component web components frequently commit selection on `mousedown` / `pointerdown`
// and close the popover before `click` fires. Our capture-phase `click`
// listener never sees the option. To fix: also listen to `pointerdown`
// (fires first, unified across mouse/touch/pen) — and de-dupe against the
// subsequent `click` on the same target within a short window.

let lastHandledEvent = null; // { path0: Element, at: number }

function handleInteraction(e, source) {
  if (!recording) return;
  const path = e.composedPath();
  const first = path.find((n) => n.nodeType === 1);

  // De-dupe: if pointerdown just handled this exact element, the follow-up
  // click is redundant. 750ms window covers slow taps.
  const now = Date.now();
  if (lastHandledEvent && lastHandledEvent.path0 === first && (now - lastHandledEvent.at) < 750) {
    console.debug('[CX Recorder+] deduped', source, 'on same target as recent event');
    return;
  }
  lastHandledEvent = { path0: first, at: now };

  // Flush any pending typed value before the interaction step, so order is preserved.
  flushPendingInput();

  console.debug(`[CX Recorder+] ${source} path[0..3]:`, path.slice(0, 4).map((n) => ({
    tag: n.tagName,
    testid: n.getAttribute?.('data-testid'),
    role: n.getAttribute?.('role'),
    clickable: n.hasAttribute?.('clickable')
  })), 'openCombobox?', !!openComboboxContext);

  // 1) Combobox host? Mark it as open.
  const comboHost = findComboboxAncestor(path);
  if (comboHost) {
    openComboboxContext = { ...comboboxHostSummary(comboHost), openedAt: Date.now(), hostElement: comboHost };
    send({
      type: 'click',
      target: 'main',
      selectors: buildSelectorsFromPath(path),
      _cxHint: 'combobox-open'
    });
    return;
  }

  // 2) Option pick inside an open combobox?
  const optionRaw = findOptionInPath(path);
  console.debug('[CX Recorder+] optionRaw?', optionRaw?.tagName, optionRaw?.getAttribute?.('data-testid'));
  if (optionRaw && openComboboxContext) {
    const option = normalizeOptionElement(optionRaw);
    const optionTestid = option.getAttribute('data-testid');
    const titleNode = option.querySelector?.('[data-testid$="combo-card-title"]');
    const optionText = (titleNode?.textContent || option.textContent || '').trim() || null;
    send({
      type: 'comboboxSelect',
      target: 'main',
      combobox: {
        hostTestid: openComboboxContext.hostTestid,
        parentTestid: openComboboxContext.parentTestid
      },
      option: {
        testid: optionTestid,
        titleTestid: titleNode?.getAttribute?.('data-testid') || null,
        text: optionText,
        role: option.getAttribute('role')
      },
      selectors: buildSelectorsFromPath(path),
      _cxSource: source
    });
    openComboboxContext = null;
    return;
  }

  // 2b) Click inside an open combobox that didn't match option heuristics.
  if (openComboboxContext) {
    console.warn('[CX Recorder+] interaction inside open-combobox window did NOT match option heuristics — path:', path.slice(0, 6).map((n) => ({
      tag: n.tagName,
      testid: n.getAttribute?.('data-testid'),
      role: n.getAttribute?.('role')
    })));
    send({
      type: 'click',
      target: 'main',
      selectors: buildSelectorsFromPath(path),
      _cxHint: 'unresolved-option-click',
      _cxSource: source
    });
    return;
  }

  // 3) Regular click.
  send({
    type: 'click',
    target: 'main',
    selectors: buildSelectorsFromPath(path)
  });
  openComboboxContext = null;
}

// pointerdown fires FIRST — critical for capturing web-component popover picks before
// the popover closes on the mousedown handler.
document.addEventListener('pointerdown', (e) => handleInteraction(e, 'pointerdown'), { capture: true });
document.addEventListener('click', (e) => handleInteraction(e, 'click'), { capture: true });

// -------- change / input handler --------

// web-component custom inputs emit `input` on the inner native <input> and often don't
// bubble a `change` event to the outer host. We listen to both and de-dupe.
// To avoid a step per keystroke, we debounce per-target: only the latest
// value at "focus lost" (or when the target changes) is sent.

let pendingInput = null; // { target, value, selectors }

function flushPendingInput() {
  if (!pendingInput) return;
  send({
    type: 'change',
    value: String(pendingInput.value),
    selectors: pendingInput.selectors,
    target: 'main'
  });
  pendingInput = null;
}

function handleValueEvent(e) {
  if (!recording) return;
  const target = e.composedPath().find((n) => n.nodeType === 1);
  if (!target) return;
  // Prefer .value; fall back to innerText for contenteditable.
  const value = target.value !== undefined ? target.value : target.innerText;
  if (value === undefined || value === null) return;

  // Ignore empty-value events on combobox hosts — web-component fires spurious change("")
  // when the popover opens, which would clobber a real pick.
  if (String(value).trim() === '' && findComboboxAncestor(e.composedPath())) {
    console.debug('[CX Recorder+] skipping empty-value change on combobox host');
    return;
  }

  // If we're accumulating on a different element, flush the previous one.
  if (pendingInput && pendingInput.target !== target) {
    flushPendingInput();
  }
  pendingInput = {
    target,
    value: String(value),
    selectors: buildSelectorsFromPath(e.composedPath())
  };
}

document.addEventListener('input', handleValueEvent, { capture: true });
document.addEventListener('change', handleValueEvent, { capture: true });

// Commit on blur or focus-out so the accumulated value lands as one step.
document.addEventListener('blur', flushPendingInput, { capture: true });
document.addEventListener('focusout', flushPendingInput, { capture: true });

// -------- keyboard --------

document.addEventListener('keydown', (e) => {
  if (!recording) return;
  // Only record modifier + navigation keys — regular typing shows up as `change`.
  if (['Meta', 'Control', 'Alt', 'Shift', 'Enter', 'Tab', 'Escape', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
    send({ type: 'keyDown', target: 'main', key: e.key });
  }
}, { capture: true });

document.addEventListener('keyup', (e) => {
  if (!recording) return;
  if (['Meta', 'Control', 'Alt', 'Shift', 'Enter', 'Tab', 'Escape', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
    send({ type: 'keyUp', target: 'main', key: e.key });
  }
}, { capture: true });

// -------- popover / aria observers (fallback for weird web-component comboboxes) --------

// When aria-expanded transitions true → false on a combobox we tracked, and
// no option click was seen (portal case), diff the host's displayed text.
const attrObserver = new MutationObserver((mutations) => {
  if (!recording) return;
  for (const m of mutations) {
    if (m.type !== 'attributes' || m.attributeName !== 'aria-expanded') continue;
    const el = m.target;
    if (el.getAttribute('aria-expanded') === 'false' && openComboboxContext) {
      // Popover closed without an option click reaching our capture-phase listener.
      // Emit a synthetic pick from the host's now-displayed text.
      const host = openComboboxContext.hostElement;
      const newText = host?.textContent?.trim() || null;
      if (newText && newText !== openComboboxContext.hostText) {
        send({
          type: 'comboboxSelect',
          target: 'main',
          combobox: {
            hostTestid: openComboboxContext.hostTestid,
            parentTestid: openComboboxContext.parentTestid
          },
          option: { testid: null, text: newText, role: null },
          selectors: [[`[data-testid='${openComboboxContext.hostTestid}']`]],
          _cxHint: 'inferred-from-host-text'
        });
      }
      openComboboxContext = null;
    }
  }
});
attrObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['aria-expanded'], subtree: true });

// -------- start/stop from background --------

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'RECORDING_STARTED') {
    recording = true;
    console.info('[CX Recorder+] recording ON');
  } else if (msg.type === 'RECORDING_STOPPED') {
    recording = false;
    console.info('[CX Recorder+] recording OFF');
  }
});

// Poll state so content scripts injected mid-recording pick up the flag.
async function syncState() {
  try {
    const state = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
    if (state?.recording && !recording) {
      recording = true;
      console.info('[CX Recorder+] recording ON (from poll)');
    } else if (!state?.recording && recording) {
      recording = false;
      console.info('[CX Recorder+] recording OFF (from poll)');
    }
  } catch (_) {}
}
syncState();
setInterval(syncState, 2000);
