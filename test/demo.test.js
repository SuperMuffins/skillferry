import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8');
const script = readFileSync(new URL('../docs/demo.js', import.meta.url), 'utf8');

function demo() {
  // Exercise the real demo script without adding a DOM or browser dependency.
  // The fixture uses only its small event/attribute interface.
  const elements = new Map();
  for (const [, id] of html.matchAll(/\bid="([^"]+)"/g)) {
    const events = new Map();
    const attributes = new Map();
    const text = html.match(new RegExp(`<textarea[^>]*id="${id}"[^>]*>([\\s\\S]*?)</textarea>`))?.[1];
    elements.set(id, {
      value: text, defaultValue: text, dataset: {},
      addEventListener: (name, callback) => events.set(name, callback),
      dispatch: name => events.get(name)(),
      setAttribute: (name, value) => attributes.set(name, value),
      getAttribute: name => attributes.get(name),
    });
  }
  const get = id => {
    assert.ok(elements.has(id), `Missing element: ${id}`);
    return elements.get(id);
  };
  runInNewContext(script, { document: { getElementById: get } });
  return get;
}

test('demo copies either edited version to both, then restores the original copies', () => {
  const get = demo();
  const shared = get('shared');
  const claude = get('claude');
  const sharedButton = get('match-shared');
  const claudeButton = get('match');
  const status = get('status');
  const reset = get('reset');
  assert.notEqual(shared.value, claude.value);
  assert.equal(status.textContent, 'Different copies · exit 1');

  shared.value = 'Edited shared example';
  shared.dispatch('input');
  sharedButton.dispatch('click');
  assert.equal(claude.value, 'Edited shared example');
  assert.equal(shared.value, claude.value);
  assert.equal(status.textContent, 'Identical copies · exit 0');
  assert.equal(sharedButton.getAttribute('aria-disabled'), 'true');
  assert.equal(claudeButton.getAttribute('aria-disabled'), 'true');

  claude.value = 'Edited Claude example';
  claude.dispatch('input');
  assert.equal(status.textContent, 'Different copies · exit 1');
  assert.equal(sharedButton.getAttribute('aria-disabled'), 'false');
  assert.equal(claudeButton.getAttribute('aria-disabled'), 'false');
  claudeButton.dispatch('click');
  assert.equal(shared.value, 'Edited Claude example');
  assert.equal(shared.value, claude.value);
  assert.equal(status.textContent, 'Identical copies · exit 0');

  reset.dispatch('click');
  assert.equal(shared.value, shared.defaultValue);
  assert.equal(claude.value, claude.defaultValue);
  assert.equal(status.textContent, 'Different copies · exit 1');
  assert.equal(sharedButton.getAttribute('aria-disabled'), 'false');
  assert.equal(claudeButton.getAttribute('aria-disabled'), 'false');
});
