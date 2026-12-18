const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const {renderToStaticMarkup} = require('react-dom/server');

const source = fs.readFileSync(path.resolve(__dirname, '../src/features/payment/PaymentSandboxNotice.tsx'), 'utf8');
const compiled = ts.transpileModule(source, {compilerOptions: {
  module: ts.ModuleKind.CommonJS,
  jsx: ts.JsxEmit.ReactJSX,
}}).outputText;
const message = 'Môi trường thử nghiệm — dùng thẻ test của VNPay, không dùng thẻ hoặc tài khoản ngân hàng thật.';

function notice(data, get) {
  let query;
  const imports = {
    'react/jsx-runtime': require('react/jsx-runtime'),
    '@tanstack/react-query': {useQuery: (options) => {query = options; return {data};}},
    '@/lib/api-client': {getSharedHttpClient: () => ({get})},
  };
  const box = {exports: {}, require: (name) => {assert.ok(name in imports, name); return imports[name];}};
  vm.runInNewContext(compiled, box);
  return {html: renderToStaticMarkup(React.createElement(box.exports.default)), query};
}

test('sandbox notice renders the exact text and loads mode from the public API', async () => {
  const {html, query} = notice({paymentMode: 'sandbox'}, async (url) => {
    assert.equal(url, '/public/app-info');
    return {data: {data: {paymentMode: 'sandbox'}}};
  });
  assert.ok(html.includes(message));
  assert.ok(html.includes('role="note"'));
  assert.equal((await query.queryFn()).paymentMode, 'sandbox');
});

test('live or not-yet-loaded mode never claims that payments are sandbox', () => {
  assert.equal(notice({paymentMode: 'live'}).html, '');
  assert.equal(notice(undefined).html, '');
});
