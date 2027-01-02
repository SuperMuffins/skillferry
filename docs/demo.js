'use strict';

const get = id => document.getElementById(id);
const left = get('shared');
const right = get('claude');
const statusLine = get('status');
const sharedButton = get('match-shared');
const claudeButton = get('match');

function compare() {
  const match = left.value.replaceAll('\r\n', '\n') === right.value.replaceAll('\r\n', '\n');
  statusLine.textContent = match ? 'Identical copies · exit 0' : 'Different copies · exit 1';
  statusLine.dataset.match = String(match);
  // Keep focus on the activated button when its copies become identical.
  sharedButton.setAttribute('aria-disabled', String(match));
  claudeButton.setAttribute('aria-disabled', String(match));
}

left.addEventListener('input', compare);
right.addEventListener('input', compare);
function copyTo(button, source, target) {
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-disabled') === 'true') return;
    target.value = source.value;
    compare();
  });
}

copyTo(sharedButton, left, right);
copyTo(claudeButton, right, left);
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
