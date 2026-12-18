const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '../src/features/assistant');
function load(name, imports, globals = {}) {
  const source = fs.readFileSync(path.join(root, name), 'utf8');
  const js = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS}}).outputText;
  const box = {exports: {}, require: (key) => {assert.ok(key in imports, key); return imports[key];}, ...globals};
  vm.runInNewContext(js, box);
  return box.exports;
}
test('assistant request allows 180 seconds without changing shared client defaults', async () => {
  let config;
  const api = load('assistant.api.ts', {'@/lib/api-client': {getSharedHttpClient: () => ({post: async (url, body, options) => {
    assert.equal(url, '/assistant/chat'); config = options;
    return {data: {data: {reply: 'OK'}}};
  }})}});
  const result = await api.sendAssistantChat([{role: 'user', content: 'xin chào'}]);
  assert.equal(config.timeout, 180000);
  assert.equal(result.reply, 'OK');
});
test('long wait activates after 8 seconds and clears after completion', async () => {
  const state = [];
  const timers = [];
  let done;
  let cleared = false;
  const react = {
    useState: (initial) => {const i = state.length; state.push(initial); return [initial, (v) => {state[i] = v;}];},
    useRef: (value) => ({current: value}), useCallback: (fn) => fn, useEffect: (fn) => fn(),
  };
  const hooks = load('useAssistantChat.ts', {react, './assistant.api': {sendAssistantChat: () => new Promise((resolve) => {done = resolve;})}}, {
    setTimeout: (fn, delay) => {timers.push({fn, delay}); return 1;}, clearTimeout: () => {cleared = true;},
  });
  const chat = hooks.useAssistantChat();
  assert.equal(chat.send('xin chào'), true);
  assert.equal(timers[0].delay, 8000);
  assert.equal(state[2], false);
  timers[0].fn();
  assert.equal(state[2], true);
  done({reply: 'Chào bạn'});
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(cleared, true);
  assert.equal(state[2], false);
  assert.equal(state[1], false);
});
