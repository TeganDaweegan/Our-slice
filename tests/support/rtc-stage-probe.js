// QA-only. Inject before PeerJS in an isolated preview. No addresses, SDP,
// identifiers, error payloads, or game messages are retained or transmitted.
(() => {
  const g = globalThis;
  const Native = g.RTCPeerConnection;
  if (!Native || g.ourSliceRtcStages) return;
  const trace = [];
  let sequence = 0;
  const stateValues = new Set(['new','checking','connecting','connected','completed','disconnected','failed','closed','gathering','complete','stable','have-local-offer','have-remote-offer','have-local-pranswer','have-remote-pranswer','open','closing']);
  const types = new Set(['host','srflx','prflx','relay']);
  const updateOutput = () => {
    const target = g.document?.getElementById('rtc-probe-output');
    if (target) target.textContent = trace.join('\n');
  };
  g.ourSliceRtcStages = () => trace.slice();
  g.document?.addEventListener('DOMContentLoaded', () => {
    const output = g.document.createElement('pre');
    output.id = 'rtc-probe-output';
    output.textContent = 'QA probe ready';
    output.style.cssText = 'position:fixed;bottom:0;right:0;z-index:99999;background:#17241e;color:white;max-height:25vh;overflow:hidden;pointer-events:none';
    g.document.body.appendChild(output);
    if (trace.length) updateOutput();
  });
  g.RTCPeerConnection = new Proxy(Native, {
    construct(Target, args, newTarget) {
      const pc = Reflect.construct(Target, args, newTarget);
      const index = ++sequence;
      const add = (label, value) => {
        if (trace.length >= 120) return;
        trace.push('Peer ' + index + ' ' + label + (value ? ': ' + value : ''));
        updateOutput();
      };
      add('created');
      for (const [event, key] of [
        ['signalingstatechange','signalingState'],['icegatheringstatechange','iceGatheringState'],
        ['iceconnectionstatechange','iceConnectionState'],['connectionstatechange','connectionState'],
      ]) pc.addEventListener(event, () => add(key, stateValues.has(pc[key]) ? pc[key] : 'other'));
      const seen = new Set();
      pc.addEventListener('icecandidate', ({candidate}) => {
        if (!candidate) return add('local candidate gathering ended');
        const type = types.has(candidate.type) ? candidate.type : 'other';
        if (!seen.has(type)) { seen.add(type); add('local candidate type', type); }
      });
      for (const method of ['setLocalDescription','setRemoteDescription']) {
        const apply = pc[method].bind(pc);
        pc[method] = async (...values) => {
          try {
            const result = await apply(...values);
            const type = pc[method === 'setLocalDescription' ? 'localDescription' : 'remoteDescription']?.type;
            add(method, type === 'offer' || type === 'answer' ? type : 'other');
            return result;
          } catch (error) { add(method, 'rejected'); throw error; }
        };
      }
      const channel = (direction, dc) => {
        add(direction + ' channel created', stateValues.has(dc.readyState) ? dc.readyState : 'other');
        for (const event of ['open','close','error']) dc.addEventListener(event, () => add(direction + ' channel ' + event));
        return dc;
      };
      const create = pc.createDataChannel.bind(pc);
      pc.createDataChannel = (...values) => channel('outgoing', create(...values));
      pc.addEventListener('datachannel', ({channel: incoming}) => channel('incoming', incoming));
      return pc;
    },
  });
})();
