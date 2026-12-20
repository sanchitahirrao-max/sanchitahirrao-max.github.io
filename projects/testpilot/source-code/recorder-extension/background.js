// Background service worker — owns recording state, aggregates steps from content scripts,
// broadcasts start/stop, and emits the final JSON on download.

const STATE_KEY = 'cxRecorderState';

async function getState() {
  const { [STATE_KEY]: state } = await chrome.storage.local.get(STATE_KEY);
  return state || { recording: false, steps: [], startedAt: null, title: 'CX Recording' };
}

async function setState(state) {
  await chrome.storage.local.set({ [STATE_KEY]: state });
}

async function broadcastToActiveTab(msg) {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  for (const tab of tabs) {
    try { await chrome.tabs.sendMessage(tab.id, msg); } catch (_) { /* content script not injected */ }
  }
}

async function startRecording() {
  const initialSteps = [
    { type: 'setViewport', width: 1280, height: 800, deviceScaleFactor: 1, isMobile: false, hasTouch: false, isLandscape: false }
  ];
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tabs[0]?.url) {
    initialSteps.push({
      type: 'navigate',
      url: tabs[0].url,
      assertedEvents: [{ type: 'navigation', url: tabs[0].url, title: tabs[0].title || '' }]
    });
  }
  await setState({ recording: true, steps: initialSteps, startedAt: Date.now(), title: `CX Recording ${new Date().toISOString()}` });
  await broadcastToActiveTab({ type: 'RECORDING_STARTED' });
}

async function stopRecording() {
  const s = await getState();
  s.recording = false;
  await setState(s);
  await broadcastToActiveTab({ type: 'RECORDING_STOPPED' });
}

async function clearRecording() {
  await setState({ recording: false, steps: [], startedAt: null, title: 'CX Recording' });
}

async function appendStep(step) {
  const s = await getState();
  if (!s.recording) return;
  // De-dupe: identical consecutive steps (same type + same primary selector + same value) collapse
  const last = s.steps[s.steps.length - 1];
  if (last && sameStep(last, step)) return;
  s.steps.push(step);
  await setState(s);
}

function sameStep(a, b) {
  if (a.type !== b.type) return false;
  if (a.type === 'change' && a.value !== b.value) return false;
  const aSel = JSON.stringify(a.selectors);
  const bSel = JSON.stringify(b.selectors);
  return aSel === bSel && (a.value ?? null) === (b.value ?? null);
}

async function download() {
  const s = await getState();
  const json = JSON.stringify({ title: s.title, steps: s.steps }, null, 4);
  const dataUrl = 'data:application/json;charset=utf-8,' + encodeURIComponent(json);
  await chrome.downloads.download({
    url: dataUrl,
    filename: `cx-recording-${Date.now()}.json`,
    saveAs: true
  });
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    switch (msg.type) {
      case 'GET_STATE':
        sendResponse(await getState());
        break;
      case 'START':
        await startRecording();
        sendResponse({ ok: true });
        break;
      case 'STOP':
        await stopRecording();
        sendResponse({ ok: true });
        break;
      case 'CLEAR':
        await clearRecording();
        sendResponse({ ok: true });
        break;
      case 'DOWNLOAD':
        await download();
        sendResponse({ ok: true });
        break;
      case 'STEP':
        await appendStep(msg.step);
        sendResponse({ ok: true });
        break;
      default:
        sendResponse({ ok: false, error: 'unknown message type' });
    }
  })();
  return true; // keep the channel open for async sendResponse
});
