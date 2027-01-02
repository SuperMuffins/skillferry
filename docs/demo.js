'use strict';

const get = id => document.getElementById(id);
const left = get('shared');
const right = get('claude');
const statusLine = get('status');

function compare() {
  const match = left.value.replaceAll('\r\n', '\n') === right.value.replaceAll('\r\n', '\n');
  statusLine.textContent = match ? 'Identical copies · exit 0' : 'Different copies · exit 1';
  statusLine.dataset.match = String(match);
  get('match').disabled = match;
}

left.addEventListener('input', compare);
right.addEventListener('input', compare);
get('match').addEventListener('click', () => {
  left.value = right.value;
  compare();
});
get('reset').addEventListener('click', () => {
  left.value = left.defaultValue;
  right.value = right.defaultValue;
  compare();
});
get('copy').addEventListener('click', async () => {
  const command = get('cmd');
  try {
    await navigator.clipboard.writeText(command.textContent);
    get('feedback').textContent = 'Command copied.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(command);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    get('feedback').textContent = 'Command selected. Use your device’s Copy action.';
  }
});
compare();
