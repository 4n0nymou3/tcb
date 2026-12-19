import crypto from 'node:crypto';
import {
  sources, TOKEN, installFakeTimers, installRuntimeFakes, loadWorker, makeDoh, makeCheck, bodyController, readUntilDone,
  vlessHeader, vlessHeaderDomain, hexToBytes, dnsQuery, frame, cat, okAnswer, sleep, RealResponse
} from './worker-harness.mjs';

const { s, check } = makeCheck();
const ft = installFakeTimers([3000, 5000]);
installRuntimeFakes();
const unhandled = [];
process.on('unhandledRejection', (e) => unhandled.push(e));
const srcs = await sources();
const RealRequest = Request;
const enc = new TextEncoder();
const td = new TextDecoder();

let keep = true;
function mkSocket(chunks = []) {
  const sock = { closeCalls: 0, writes: [] };
  sock.opened = Promise.resolve();
  sock.readable = new ReadableStream({ start(c) { for (const ch of chunks) c.enqueue(enc.encode(ch)); if (!keep) c.close(); } });
  sock.writable = new WritableStream({ write(c) { sock.writes.push(td.decode(c)); } });
  sock.close = () => { sock.closeCalls++; };
  return sock;
}

let connects = [];
let made = [];
globalThis.__tcbConnect = (o) => { connects.push(o); const sk = mkSocket(['REMOTE']); sk.target = o; made.push(sk); return sk; };
const reset = () => { connects = []; made = []; ft.clear(); };

const trojanHash = crypto.createHash('sha224').update('pw-test').digest('hex');
const trojanHeader = (cmd, port, addr, hash = trojanHash, crlf = true) => {
  const a = Uint8Array.from(addr.split('.').map(Number));
  return cat(enc.encode(hash), Uint8Array.from([13, 10, cmd, 1, ...a, port >> 8, port & 255]), crlf ? Uint8Array.from([13, 10]) : new Uint8Array(0));
};
const trojanHeaderDomain = (port, name) => {
  const n = enc.encode(name);
  return cat(enc.encode(trojanHash), Uint8Array.from([13, 10, 1, 3, n.length, ...n, port >> 8, port & 255, 13, 10]));
};
const toAB = (u) => u.buffer.slice(u.byteOffset, u.byteOffset + u.length);
const b64url = (u) => Buffer.from(u).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function wsOpen(worker, protocol) {
  const headers = { upgrade: 'websocket' };
  if (protocol) headers['sec-websocket-protocol'] = protocol;
  const res = await worker.fetch(new RealRequest('https://w.example/', { headers }));
  const cl = res.webSocket;
  cl.accept();
  const msgs = [];
  let closed = 0;
  cl.addEventListener('message', (e) => msgs.push(new Uint8Array(e.data)));
  cl.addEventListener('close', () => { closed++; });
  return { res, cl, sv: cl.peer, msgs, closed: () => closed };
}
const until = async (fn, ms = 1000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(5); } return fn(); };
const send = (w, u) => w.cl.send(toAB(u));
const text = (u) => td.decode(u);

async function xhttp(worker, header, payload = '') {
  const bc = bodyController();
  const res = await worker.fetch(new RealRequest('https://w.example/', { method: 'POST', body: bc.stream, duplex: 'half' }));
  bc.push(cat(header, enc.encode(payload)));
  return { bc, res };
}

async function suite(label, worker) {
  const p = (n) => `${label}: ${n}`;
  const doh = makeDoh();
  doh.handler = async (c) => okAnswer(c);
  keep = true;

  {
    reset();
    const w = await wsOpen(worker);
    send(w, cat(vlessHeader(1, 80, '93.184.216.34'), enc.encode('PING')));
    await until(() => w.msgs.length > 0);
    check(p('vless ws: a complete TCP header connects once and the answer arrives behind the [0,0] header'), connects.length === 1 && connects[0].hostname === '93.184.216.34' && connects[0].port === 80 && w.msgs[0][0] === 0 && w.msgs[0][1] === 0 && text(w.msgs[0].slice(2)) === 'REMOTE' && made[0].writes.join('') === 'PING');
  }

  {
    reset();
    const w = await wsOpen(worker);
    const h = cat(vlessHeader(1, 80, '93.184.216.34'), enc.encode('PING'));
    send(w, h.slice(0, 10));
    await sleep(20);
    check(p('vless ws: a header cut inside the UUID waits for more data instead of failing'), connects.length === 0 && w.closed() === 0);
    send(w, h.slice(10, 22));
    await sleep(20);
    check(p('vless ws: a header cut inside the address still waits'), connects.length === 0 && w.closed() === 0);
    send(w, h.slice(22));
    await until(() => w.msgs.length > 0);
    check(p('vless ws: the reassembled header connects to the right target with the trailing payload'), connects.length === 1 && connects[0].hostname === '93.184.216.34' && made[0].writes.join('') === 'PING');
  }

  {
    reset();
    const w = await wsOpen(worker);
    const h = vlessHeaderDomain(1, 443, 'example.org');
    send(w, h.slice(0, h.length - 4));
    await sleep(20);
    const waiting = connects.length === 0 && w.closed() === 0;
    send(w, h.slice(h.length - 4));
    await until(() => connects.length === 1);
    check(p('vless ws: a domain cut in the middle is reassembled, not connected with a truncated name'), waiting && connects.length === 1 && connects[0].hostname === 'example.org' && connects[0].port === 443);
  }

  {
    reset();
    const w = await wsOpen(worker);
    const bad = vlessHeader(1, 80, '93.184.216.34'); bad[16] ^= 1;
    send(w, bad);
    await until(() => w.closed() > 0);
    check(p('vless ws: a wrong UUID closes the socket and never connects'), w.closed() === 1 && connects.length === 0);
  }

  {
    reset();
    const w = await wsOpen(worker);
    send(w, vlessHeader(3, 80, '93.184.216.34'));
    await until(() => w.closed() > 0);
    check(p('vless ws: the mux command is rejected and closes the socket'), w.closed() === 1 && connects.length === 0);
  }

  {
    reset();
    const w = await wsOpen(worker);
    send(w, cat(vlessHeader(2, 443, '93.184.216.34'), enc.encode('UDP-PAYLOAD')));
    await until(() => w.closed() > 0);
    check(p('vless ws: UDP to a non-DNS target is rejected instead of being sent over TCP'), w.closed() === 1 && connects.length === 0);
  }

  {
    reset();
    doh.calls.length = 0;
    const w = await wsOpen(worker);
    send(w, cat(vlessHeader(2, 53, '1.1.1.1'), frame(dnsQuery(0x2222))));
    await until(() => w.msgs.length > 0);
    check(p('vless ws: UDP DNS to a built-in resolver is still answered over DoH without any TCP connect'), connects.length === 0 && doh.calls.length === 1 && w.msgs[0][0] === 0 && w.msgs[0][1] === 0 && ((w.msgs[0][2] << 8) | w.msgs[0][3]) === dnsQuery(0x2222).length + 4);
  }

  {
    reset();
    const w = await wsOpen(worker);
    send(w, Uint8Array.from([...vlessHeaderDomain(1, 80, 'x').slice(0, 21), 0, 80, 2, 0]));
    await until(() => w.closed() > 0);
    check(p('vless ws: an empty domain name is rejected'), w.closed() === 1 && connects.length === 0);
  }

  {
    reset();
    const w = await wsOpen(worker);
    send(w, Uint8Array.from([0, ...hexToBytes(TOKEN.replace(/-/g, '')), 0, 1, 0, 80, 9, 1, 2, 3, 4]));
    await until(() => w.closed() > 0);
    check(p('vless ws: an unknown address type is rejected'), w.closed() === 1 && connects.length === 0);
  }

  {
    reset();
    const w = await wsOpen(worker);
    send(w, cat(Uint8Array.from([0]), new Uint8Array(9000)));
    await until(() => w.closed() > 0);
    check(p('vless ws: a first message that never forms a valid header is dropped at 8 KiB'), w.closed() === 1 && connects.length === 0);
  }

  {
    reset();
    const early = cat(vlessHeader(1, 80, '93.184.216.34'), enc.encode('EARLY'));
    const w = await wsOpen(worker, b64url(early));
    await until(() => w.msgs.length > 0);
    check(p('vless ws: valid early data in Sec-WebSocket-Protocol is used as the first message and echoed back'), connects.length === 1 && made[0].writes.join('') === 'EARLY' && w.res.headers.get('Sec-WebSocket-Protocol') === b64url(early));
  }

  {
    reset();
    const huge = cat(vlessHeader(1, 80, '93.184.216.34'), new Uint8Array(8300));
    const w = await wsOpen(worker, b64url(huge));
    await sleep(30);
    send(w, vlessHeader(1, 80, '93.184.216.34'));
    await until(() => connects.length === 1);
    check(p('vless ws: early data above 8 KiB is ignored and the real first message still works'), connects.length === 1 && w.closed() === 0);
  }

  {
    reset();
    const w = await wsOpen(worker, b64url(enc.encode('not-a-header-at-all')));
    send(w, vlessHeader(1, 80, '93.184.216.34'));
    await until(() => connects.length === 1);
    check(p('vless ws: a subprotocol value that is not a valid header is not treated as early data'), connects.length === 1);
  }

  {
    reset();
    const w = await wsOpen(worker);
    send(w, cat(trojanHeader(1, 80, '93.184.216.34'), enc.encode('PING')));
    await until(() => w.msgs.length > 0);
    check(p('trojan ws: a valid header connects and the reply carries no protocol header'), connects.length === 1 && connects[0].hostname === '93.184.216.34' && text(w.msgs[0]) === 'REMOTE' && made[0].writes.join('') === 'PING');
  }

  {
    reset();
    const w = await wsOpen(worker);
    const h = cat(trojanHeader(1, 80, '93.184.216.34'), enc.encode('PING'));
    send(w, h.slice(0, 40));
    await sleep(20);
    const early = connects.length === 0 && w.closed() === 0;
    send(w, h.slice(40, 61));
    await sleep(20);
    const mid = connects.length === 0 && w.closed() === 0;
    send(w, h.slice(61));
    await until(() => w.msgs.length > 0);
    check(p('trojan ws: a header split across messages is reassembled'), early && mid && connects.length === 1 && made[0].writes.join('') === 'PING');
  }

  {
    reset();
    const w = await wsOpen(worker);
    send(w, trojanHeaderDomain(443, 'example.org'));
    await until(() => connects.length === 1);
    check(p('trojan ws: a domain target is parsed'), connects.length === 1 && connects[0].hostname === 'example.org' && connects[0].port === 443);
  }

  {
    reset();
    const w = await wsOpen(worker);
    send(w, trojanHeader(1, 80, '93.184.216.34', 'a'.repeat(56)));
    await until(() => w.closed() > 0);
    check(p('trojan ws: a wrong password closes the socket and never connects'), w.closed() === 1 && connects.length === 0);
  }

  {
    reset();
    const w = await wsOpen(worker);
    send(w, trojanHeader(3, 53, '93.184.216.34'));
    await until(() => w.closed() > 0);
    check(p('trojan ws: UDP ASSOCIATE is rejected instead of being connected as TCP'), w.closed() === 1 && connects.length === 0);
  }

  {
    reset();
    const w = await wsOpen(worker);
    send(w, cat(trojanHeader(1, 80, '93.184.216.34', trojanHash, false), enc.encode('XX')));
    await until(() => w.closed() > 0);
    check(p('trojan ws: a request without the trailing CRLF is rejected'), w.closed() === 1 && connects.length === 0);
  }

  {
    reset();
    const w = await wsOpen(worker);
    send(w, enc.encode('GET / HTTP/1.1\r\nHost: x\r\n\r\n'.padEnd(70, ' ')));
    await until(() => w.closed() > 0);
    check(p('ws: a first message that is neither VLESS nor Trojan closes the socket'), w.closed() === 1 && connects.length === 0);
  }

  {
    reset();
    const w = await wsOpen(worker);
    send(w, cat(vlessHeader(1, 80, '93.184.216.34'), enc.encode('A')));
    await until(() => w.msgs.length > 0);
    send(w, enc.encode('B'));
    send(w, enc.encode('C'));
    await until(() => made[0].writes.length >= 3);
    check(p('vless ws: messages after the header go straight to the open connection in order'), made[0].writes.join('') === 'ABC');
  }

  {
    reset();
    const w = await wsOpen(worker);
    const stuck = new Promise(() => {});
    globalThis.__tcbConnect = (o) => { connects.push(o); return { opened: stuck, readable: new ReadableStream(), writable: new WritableStream(), close() {} }; };
    send(w, vlessHeader(1, 80, '93.184.216.34'));
    await sleep(20);
    const chunk = new Uint8Array(1024 * 1024);
    for (let i = 0; i < 12; i++) w.cl.send(toAB(chunk));
    await until(() => w.closed() > 0, 1500);
    globalThis.__tcbConnect = (o) => { connects.push(o); const sk = mkSocket(['REMOTE']); sk.target = o; made.push(sk); return sk; };
    ft.clear();
    check(p('ws: more than 8 MiB queued behind a stalled connect closes the socket'), w.closed() === 1);
  }

  const stallConnect = () => {
    globalThis.__tcbConnect = (o) => { connects.push(o); return { opened: new Promise(() => {}), readable: new ReadableStream(), writable: new WritableStream(), close() {} }; };
  };
  const restoreConnect = () => {
    globalThis.__tcbConnect = (o) => { connects.push(o); const sk = mkSocket(['REMOTE']); sk.target = o; made.push(sk); return sk; };
    ft.clear();
  };
  const MiB = 1024 * 1024;

  {
    reset();
    stallConnect();
    const w = await wsOpen(worker);
    send(w, vlessHeader(1, 80, '93.184.216.34'));
    await sleep(20);
    w.cl.send(toAB(new Uint8Array(9 * MiB)));
    const closedAtOnce = await until(() => w.closed() > 0, 300);
    restoreConnect();
    check(p('ws queue: a single 9 MiB message behind a stalled connect closes the socket immediately'), closedAtOnce && w.closed() === 1);
  }

  {
    reset();
    stallConnect();
    const w = await wsOpen(worker);
    send(w, vlessHeader(1, 80, '93.184.216.34'));
    await sleep(20);
    for (let i = 0; i < 8; i++) w.cl.send(toAB(new Uint8Array(MiB)));
    await sleep(30);
    const atLimit = w.closed() === 0;
    w.cl.send(toAB(new Uint8Array(1)));
    const closed = await until(() => w.closed() > 0, 300);
    restoreConnect();
    check(p('ws queue: exactly 8 MiB queued is accepted and one more byte is rejected'), atLimit && closed && w.closed() === 1);
  }

  {
    reset();
    stallConnect();
    const w = await wsOpen(worker);
    send(w, vlessHeader(1, 80, '93.184.216.34'));
    await sleep(20);
    w.cl.send(toAB(new Uint8Array(7 * MiB)));
    await sleep(30);
    const before = w.closed() === 0;
    w.cl.send(toAB(new Uint8Array(MiB + 1)));
    const closed = await until(() => w.closed() > 0, 300);
    restoreConnect();
    check(p('ws queue: a message that would push the queue past 8 MiB is rejected before it is enqueued'), before && closed && w.closed() === 1);
  }

  {
    reset();
    stallConnect();
    const w = await wsOpen(worker);
    send(w, vlessHeader(1, 80, '93.184.216.34'));
    await sleep(20);
    w.cl.send('text message');
    const closed = await until(() => w.closed() > 0, 300);
    restoreConnect();
    check(p('ws queue: a text message of unknown size is rejected, not counted as zero bytes'), closed && w.closed() === 1);
  }

  {
    reset();
    const w = await wsOpen(worker);
    send(w, cat(vlessHeader(1, 80, '93.184.216.34'), enc.encode('H')));
    await until(() => w.msgs.length > 0);
    for (let i = 0; i < 200; i++) w.cl.send(toAB(new Uint8Array(1024).fill(65)));
    await until(() => made[0].writes.join('').length >= 1 + 200 * 1024, 2000);
    check(p('ws queue: many small messages on a live connection are all delivered and the socket stays open'), made[0].writes.join('').length === 1 + 200 * 1024 && w.closed() === 0);
  }

  {
    reset();
    const early = cat(vlessHeader(1, 80, '93.184.216.34'), enc.encode('EARLY'));
    const w = await wsOpen(worker, b64url(early));
    await until(() => w.msgs.length > 0);
    w.cl.send(toAB(enc.encode('MORE')));
    await until(() => made[0] && made[0].writes.join('') === 'EARLYMORE');
    check(p('ws queue: valid early data followed by a normal message still works'), made[0].writes.join('') === 'EARLYMORE' && w.closed() === 0);
  }

  keep = false;

  {
    reset();
    const { bc, res } = await xhttp(worker, vlessHeader(1, 80, '93.184.216.34'), 'PING');
    const r = await readUntilDone(res);
    bc.end();
    check(p('xhttp: a TCP request still connects and returns the [0,0] header plus data'), connects.length === 1 && r.closed && r.data[0] === 0 && r.data[1] === 0 && text(r.data.slice(2)) === 'REMOTE');
  }

  {
    reset();
    const { bc, res } = await xhttp(worker, vlessHeader(2, 443, '93.184.216.34'), 'UDP');
    const r = await readUntilDone(res);
    bc.end();
    check(p('xhttp: UDP to a non-DNS target is rejected without a connect'), r.closed && r.data.length === 0 && connects.length === 0);
  }

  {
    reset();
    const { bc, res } = await xhttp(worker, vlessHeader(3, 80, '93.184.216.34'));
    const r = await readUntilDone(res);
    bc.end();
    check(p('xhttp: the mux command is rejected without a connect'), r.closed && r.data.length === 0 && connects.length === 0);
  }

  {
    reset();
    const { bc, res } = await xhttp(worker, trojanHeader(1, 80, '93.184.216.34'));
    const r = await readUntilDone(res);
    bc.end();
    check(p('xhttp: a Trojan header is refused because XHTTP carries VLESS only'), r.closed && r.data.length === 0 && connects.length === 0);
  }

  {
    reset();
    const { bc, res } = await xhttp(worker, cat(vlessHeader(2, 53, '1.1.1.1'), frame(dnsQuery(9))));
    await sleep(30);
    bc.end();
    const r = await readUntilDone(res);
    check(p('xhttp: UDP DNS to a built-in resolver is still answered over DoH'), r.closed && connects.length === 0 && r.data.length === 2 + 2 + dnsQuery(9).length + 4);
  }
}

await suite('manual', await loadWorker(srcs.manual, 'pm'));
await suite('hardcoded', await loadWorker(srcs.hardcoded, 'ph'));
check('no unhandled promise rejection during the protocol tests', unhandled.length === 0, unhandled.map((e) => e && e.message).join('|'));
ft.restore();
console.log(`\n${s.pass}/${s.pass + s.fail} worker protocol checks passed.`);
process.exit(s.fail ? 1 : 0);
