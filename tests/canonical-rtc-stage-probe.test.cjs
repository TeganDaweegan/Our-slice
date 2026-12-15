const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {test} = require('node:test');
const vm = require('node:vm');
const source = readFileSync(require('node:path').join(__dirname, 'support/rtc-stage-probe.js'), 'utf8');

class FakeChannel extends EventTarget {
  readyState = 'connecting';
}
class FakePeer extends EventTarget {
  async setLocalDescription(desc) { this.localDescription = desc; return 'set'; }
  async setRemoteDescription(desc) {
    if (!desc) throw new Error('sensitive payload');
    this.remoteDescription = desc;
  }
  createDataChannel() { return new FakeChannel(); }
}
function fixture() {
  const ctx = vm.createContext({RTCPeerConnection: FakePeer});
  vm.runInContext(source, ctx);
  return ctx;
}
test('QA trace distinguishes negotiated descriptions, candidate types and data open without storing payloads', async () => {
  const ctx = fixture();
  const pc = new ctx.RTCPeerConnection();
  assert.ok(pc instanceof FakePeer);
  const channel = pc.createDataChannel('secret room channel');
  assert.equal(await pc.setLocalDescription({type:'offer',sdp:'secret SDP'}), 'set');
  await pc.setRemoteDescription({type:'answer',sdp:'remote secret SDP'});
  const event = new Event('icecandidate');
  event.candidate = {type:'host',address:'private address',candidate:'unfiltered candidate'};
  pc.dispatchEvent(event);
  channel.dispatchEvent(new Event('open'));
  const log = Array.from(ctx.ourSliceRtcStages());
  assert.deepEqual(log,[
    'Peer 1 created','Peer 1 outgoing channel created: connecting',
    'Peer 1 setLocalDescription: offer','Peer 1 setRemoteDescription: answer',
    'Peer 1 local candidate type: host','Peer 1 outgoing channel open',
  ]);
  assert.doesNotMatch(log.join(' '),/secret|address|unfiltered/);
});
test('QA trace handles missing candidates, preserves rejection and caps output', async () => {
  const ctx = fixture();
  const pc = new ctx.RTCPeerConnection();
  const event = new Event('icecandidate');
  event.candidate = null;
  pc.dispatchEvent(event);
  await assert.rejects(pc.setRemoteDescription(null), /sensitive payload/);
  const log = ctx.ourSliceRtcStages();
  assert.equal(log[1], 'Peer 1 local candidate gathering ended');
  assert.equal(log[2], 'Peer 1 setRemoteDescription: rejected');
  for (let n = 0; n < 150; ++n) pc.dispatchEvent(event);
  assert.equal(ctx.ourSliceRtcStages().length, 120);
  log.push('not in internal trace');
  assert.equal(ctx.ourSliceRtcStages().length, 120);
});
