// Popup UI — talks to the background service worker.

const $ = (id) => document.getElementById(id);

async function refresh() {
  const { recording, steps } = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
  $('status').textContent = recording ? 'Recording…' : 'Idle';
  $('count').textContent = String(steps?.length || 0);
  $('start').classList.toggle('hidden', recording);
  $('stop').classList.toggle('hidden', !recording);
  $('download').classList.toggle('hidden', !steps || steps.length === 0);
}

$('start').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'START' });
  refresh();
});

$('stop').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'STOP' });
  refresh();
});

$('download').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'DOWNLOAD' });
});

$('clear').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'CLEAR' });
  refresh();
});

refresh();
setInterval(refresh, 500);
