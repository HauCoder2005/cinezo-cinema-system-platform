const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

const root = path.resolve(__dirname, "..");

function loadPopoMascot() {
  const source = fs.readFileSync(
    path.join(root, "src/components/ai/PopoMascot.tsx"),
    "utf8",
  );
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;

  const imports = {
    react: React,
    "react/jsx-runtime": require("react/jsx-runtime"),
    "./PopoMascot.module.css": {
      default: { mascot: "popo_mascot_scoped" },
      mascot: "popo_mascot_scoped",
    },
  };

  const box = {
    exports: {},
    require: (key) => {
      assert.ok(key in imports, `Unexpected import: ${key}`);
      return imports[key];
    },
  };
  vm.runInNewContext(compiled, box);
  return box.exports.default;
}

test("PopoMascot applies exact st-* class, default size 44, and accessible attributes", () => {
  const PopoMascot = loadPopoMascot();

  for (const state of ["idle", "happy", "think", "sorry"]) {
    const html = renderToStaticMarkup(React.createElement(PopoMascot, { state }));
    assert.ok(html.includes(`st-${state}`), `Expected class st-${state}`);
    assert.ok(html.includes('width="44"') && html.includes('height="44"'));
    assert.ok(html.includes('role="img"'));
    assert.ok(html.includes('aria-label="Trợ lý Popo"'));
    assert.ok(!html.includes('aria-hidden="true"'));
  }

  const decorativeHtml = renderToStaticMarkup(
    React.createElement(PopoMascot, { state: "idle", size: 56, decorative: true }),
  );
  assert.ok(decorativeHtml.includes('width="56"') && decorativeHtml.includes('height="56"'));
  assert.ok(decorativeHtml.includes('aria-hidden="true"'));
  assert.ok(!decorativeHtml.includes("aria-label="));
});

test("PopoMascot CSS module preserves all keyframes and prefers-reduced-motion", () => {
  const css = fs.readFileSync(
    path.join(root, "src/components/ai/PopoMascot.module.css"),
    "utf8",
  );
  for (const kf of ["bob", "sh", "blink", "hop", "wave", "tilt", "dot", "drip"]) {
    assert.match(css, new RegExp(`@keyframes\\s+${kf}\\b`));
  }
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.ok(css.includes("st-idle") && css.includes("st-happy") && css.includes("st-think") && css.includes("st-sorry"));
});

test("Static Popo fallback assets exist in public/brand/popo", () => {
  const dir = path.join(root, "public/brand/popo");
  for (const state of ["idle", "happy", "think", "sorry"]) {
    assert.ok(fs.existsSync(path.join(dir, `popo-${state}.svg`)));
    assert.ok(fs.existsSync(path.join(dir, `popo-${state}-128.png`)));
    assert.ok(fs.existsSync(path.join(dir, `popo-${state}-512.png`)));
  }
});

test("useAssistantChat triggers think -> happy callback on reply, and sorry on error until retry", async () => {
  const source = fs.readFileSync(
    path.join(root, "src/features/assistant/useAssistantChat.ts"),
    "utf8",
  );
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;

  const state = [];
  let resolveNext;
  let rejectNext;
  let happyCalls = 0;

  const react = {
    useState: (initial) => {
      const i = state.length;
      state.push(initial);
      return [initial, (v) => { state[i] = v; }];
    },
    useRef: (value) => ({ current: value }),
    useCallback: (fn) => fn,
    useEffect: (fn) => { fn(); },
  };

  const box = {
    exports: {},
    require: (key) => {
      if (key === "react") return react;
      if (key === "./assistant.api") {
        return {
          sendAssistantChat: () =>
            new Promise((resolve, reject) => {
              resolveNext = resolve;
              rejectNext = reject;
            }),
        };
      }
      throw new Error(`Unexpected import: ${key}`);
    },
    setTimeout: () => 1,
    clearTimeout: () => {},
  };

  vm.runInNewContext(compiled, box);
  const chat = box.exports.useAssistantChat("customer", () => {
    happyCalls += 1;
  });

  // 1) Sending -> isSending=true (think), error=null
  assert.equal(chat.send("Phim nào đang chiếu?"), true);
  assert.equal(state[1], true, "isSending should be true while waiting (think)");
  assert.equal(state[3], null, "error should be null while waiting");
  assert.equal(happyCalls, 0);

  // 2) Reply arrives -> isSending=false, onReplySuccess invoked (happy 2s -> idle)
  resolveNext({ reply: "Tối nay có nhiều phim hay!" });
  await new Promise((r) => setImmediate(r));
  assert.equal(state[1], false);
  assert.equal(state[3], null);
  assert.equal(happyCalls, 1, "onReplySuccess must fire once reply finishes");

  // 3) Second send fails -> error set (sorry), onReplySuccess NOT invoked
  assert.equal(chat.send("Thử lỗi"), true);
  assert.equal(state[1], true);
  rejectNext({ status: 504, message: "timeout" });
  await new Promise((r) => setImmediate(r));
  assert.equal(state[1], false);
  assert.ok(typeof state[3] === "string" && state[3].length > 0, "error must stay set for sorry state");
  assert.equal(happyCalls, 1, "onReplySuccess must not fire on error");

  // 4) Retry clears error and re-enters sending (think)
  chat.retry();
  assert.equal(state[1], true, "retry must return to sending (think)");
  assert.equal(state[3], null, "retry must clear sorry error state");
  resolveNext({ reply: "Đã kết nối lại!" });
  await new Promise((r) => setImmediate(r));
  assert.equal(state[1], false);
  assert.equal(happyCalls, 2);
});
