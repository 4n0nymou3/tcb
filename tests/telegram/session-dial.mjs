import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const core = (f) => import(path.join(root, 'manual-worker/telegram/core', f));
const { Session, STREAM_STATE } = await core('session.js');
const { FRAME } = await core('protocol-v3.js');
const { buildClientHeader, FRAME_TAG } = await core('obfuscated2.js');
const { GLOBAL_LIMITS } = await core('limits.js');

let pass = 0, fail = 0;
const check = (name, cond, detail) => { if (cond) { pass++; console.log('[PASS] ' + name); } else { fail++; console.log('[FAIL] ' + name + (detail ? ' :: ' + detail : '')); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 1500) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(5); } return fn(); };

function fakeSocket(log) {
  const sock = { closeCalls: 0, writes: [] };
  sock.readable = new ReadableStream();
  sock.writable = new WritableStream({ write(c) { sock.writes.push(c); } });
  sock.closed = new Promise(() => {});
  sock.close = async () => { sock.closeCalls++; };
  log?.push(sock);
  return sock;
}

async function openStream({ candidates, connect, dialTimeoutMs }) {
  const sent = [];
  const closedClient = [];
  const session = new Session(
    (bytes) => sent.push(bytes),
    (code, reason) => closedClient.push([code, reason]),
    connect,
    { dcResolver: { resolveAll: async () => candidates }, dialTimeoutMs }
  );
  session.onFrame({ type: FRAME.HELLO, streamId: 0, payload: new Uint8Array([1]) });
  session.markWelcomeSent();
  session.onFrame({ type: FRAME.OPEN, streamId: 1, payload: new Uint8Array(0) });
  const client = await buildClientHeader(2, FRAME_TAG.ABRIDGED, null);
  session.onFrame({ type: FRAME.DATA, streamId: 1, payload: client.wireBytes });
  const types = () => sent.map((b) => b[0]);
  return { session, sent, types, closedClient };
}

{
  const s = new Session(() => {}, () => {}, async () => null, { dcResolver: { resolveAll: async () => [] } });
  check('default dial timeout is the 5000 ms backendDialTimeoutMs limit', s._dialTimeoutMs === 5000 && GLOBAL_LIMITS.backendDialTimeoutMs === 5000);
  const s2 = new Session(() => {}, () => {}, async () => null, { dcResolver: { resolveAll: async () => [] }, dialTimeoutMs: 123 });
  check('dialTimeoutMs option overrides the default', s2._dialTimeoutMs === 123);
}

{
  let calls = 0;
  const t0 = Date.now();
  const r = await openStream({ candidates: ['149.154.167.51:443'], dialTimeoutMs: 80, connect: () => { calls++; return new Promise(() => {}); } });
  const closed = await until(() => r.types().includes(FRAME.CLOSE), 1500);
  const dt = Date.now() - t0;
  check('hanging connect to the only candidate: stream is closed with a CLOSE frame after the timeout', closed && calls === 1, 'types=' + r.types());
  check('the close arrives near the configured timeout, not later', dt >= 70 && dt < 600, 'dt=' + dt);
  check('the stream is removed from the session after the failure', r.session.streamCount() === 0);
}

{
  const made = [];
  let calls = 0;
  const r = await openStream({
    candidates: ['149.154.167.51:443', '149.154.167.91:443'],
    dialTimeoutMs: 60,
    connect: (host) => {
      calls++;
      if (host === '149.154.167.51') return new Promise(() => {});
      return Promise.resolve(fakeSocket(made));
    }
  });
  const ok = await until(() => made.length === 1 && made[0].writes.length === 1, 1500);
  check('first candidate hangs, second candidate is used after the timeout', ok && calls === 2, 'calls=' + calls + ' made=' + made.length);
  check('the DC handshake header (64 bytes) is written to the second candidate', ok && made[0].writes[0].length === 64);
  check('no CLOSE frame is sent while the second candidate works', !r.types().includes(FRAME.CLOSE));
}

{
  const made = [];
  let release;
  const gate = new Promise((res) => { release = res; });
  const r = await openStream({
    candidates: ['149.154.167.51:443'],
    dialTimeoutMs: 40,
    connect: async () => { await gate; return fakeSocket(made); }
  });
  await until(() => r.types().includes(FRAME.CLOSE), 1000);
  release();
  await sleep(30);
  check('a socket that opens after the timeout is closed instead of leaking', made.length === 1 && made[0].closeCalls === 1 && made[0].writes.length === 0, 'made=' + made.length + ' closes=' + (made[0] && made[0].closeCalls));
}

{
  const made = [];
  const r = await openStream({
    candidates: ['149.154.167.51:443'],
    dialTimeoutMs: 1000,
    connect: async () => { await sleep(10); return fakeSocket(made); }
  });
  const ok = await until(() => made.length === 1 && made[0].writes.length === 1, 800);
  await sleep(50);
  check('a connect that finishes well inside the timeout is unaffected', ok && !r.types().includes(FRAME.CLOSE) && made[0].closeCalls === 0);
}

{
  const made = [];
  let calls = 0;
  const r = await openStream({
    candidates: ['149.154.167.51:443', '149.154.167.91:443'],
    dialTimeoutMs: 500,
    connect: (host) => { calls++; if (host === '149.154.167.51') return Promise.reject(new Error('refused')); return Promise.resolve(fakeSocket(made)); }
  });
  const ok = await until(() => made.length === 1 && made[0].writes.length === 1, 800);
  check('an immediate connection failure still falls through to the next candidate', ok && calls === 2 && !r.types().includes(FRAME.CLOSE));
}

{
  const r = await openStream({
    candidates: ['149.154.167.51:443', '149.154.167.91:443'],
    dialTimeoutMs: 40,
    connect: () => new Promise(() => {})
  });
  const t0 = Date.now();
  const ok = await until(() => r.types().includes(FRAME.CLOSE), 1500);
  const dt = Date.now() - t0;
  check('all candidates hanging: the stream closes after one timeout per candidate', ok && dt >= 70 && dt < 700, 'dt=' + dt);
}

console.log(`\n${pass}/${pass + fail} session dial checks passed.`);
process.exit(fail ? 1 : 0);
