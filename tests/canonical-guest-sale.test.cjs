const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '../index.html'), 'utf8');
const start = html.indexOf('function requestTimberSale78(');
const end = html.indexOf('function bunnings77(', start);
assert.ok(start >= 0 && end > start);

function reservation(fail) {
  const stored = { pocket: 6, van: 2, pending: null };
  const writes = [];
  const sent = [];
  const ctx = {
    inventory: { Timber: 6 },
    econ77: { vanTimber: 2 },
    pendingSale78: null,
    netRoom: 'TEST77',
    netConn: { send: message => { writes.push('send'); sent.push(message); } },
    say() {},
    hud() {},
  };
  function write(key, value) {
    writes.push(key);
    if (key === fail) return false;
    stored[key] = value;
    return true;
  }
  ctx.save = () => write('pocket', ctx.inventory.Timber);
  ctx.saveEcon77 = () => write('van', ctx.econ77.vanTimber);
  ctx.persistTransactions78 = () => write('pending', ctx.pendingSale78);
  runInNewContext(html.slice(start, end) + '\nrequestTimberSale78(8)', ctx);
  return { stored, writes, sent, ctx };
}

for (const key of ['pocket', 'van', 'pending']) {
  test(`a failed ${key} write prevents an outbound guest sale`, () => {
    const { stored, sent, ctx } = reservation(key);
    assert.deepEqual(stored, { pocket: 6, van: 2, pending: null });
    assert.equal(ctx.inventory.Timber, 6);
    assert.equal(ctx.econ77.vanTimber, 2);
    assert.equal(ctx.pendingSale78, null);
    assert.equal(sent.length, 0);
  });
}

test('a guest sale sends only after saving both debits and the request ID', () => {
  const { stored, writes, sent } = reservation();
  assert.deepEqual(writes, ['pocket', 'van', 'pending', 'send']);
  assert.equal(stored.pocket, 0);
  assert.equal(stored.van, 0);
  assert.equal(stored.pending.id, sent[0].id);
  assert.equal(sent[0].qty, 8);
});
