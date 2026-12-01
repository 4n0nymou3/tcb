import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import http2 from 'node:http2';
import crypto from 'node:crypto';
import { spawn, execFile } from 'node:child_process';
import { generateOutputs, root } from './app-harness.mjs';

const coresDir = process.env.CORES_DIR;
if (!coresDir) { console.log('[SKIP] core-e2e: set CORES_DIR to a folder holding xray/xray and mihomo'); process.exit(0); }
const xrayBin = path.join(coresDir, 'xray/xray');
const mihomoBin = path.join(coresDir, 'mihomo');
const OFFPORT = 8790, GPORT = 8794, WPORT = 8788, EPORT = 9101, WINSP = 9391;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tcb-core-e2e-'));
const procs = [];
let pass = 0, fail = 0;
const check = (n, c, d) => { if (c) { pass++; console.log('[PASS] ' + n); } else { fail++; console.log('[FAIL] ' + n + (d ? ' :: ' + String(d).slice(0, 300) : '')); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const run = (cmd, args, opts = {}) => { const lf = fs.openSync(path.join(tmp, path.basename(cmd) + procs.length + '.log'), 'w'); const p = spawn(cmd, args, { stdio: ['ignore', lf, lf], detached: true, ...opts }); procs.push({ p, log: path.join(tmp, path.basename(cmd) + (procs.length) + '.log') }); return p; };
const sh = (cmd, args, timeout = 40000) => new Promise((res) => execFile(cmd, args, { timeout, encoding: 'buffer', maxBuffer: 1 << 26 }, (e, out) => res({ err: e, out })));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const logOf = (p) => { const r = procs.find((x) => x.p === p); try { return fs.readFileSync(r.log, 'utf8'); } catch (_) { return ''; } };

const keyF = path.join(tmp, 'k.pem'), crtF = path.join(tmp, 'c.pem');
await new Promise((res, rej) => execFile('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', keyF, '-out', crtF, '-days', '2', '-subj', '/CN=x.example', '-addext', 'subjectAltName=DNS:x.example,DNS:localhost,IP:127.0.0.1'], (e) => (e ? rej(e) : res())));
const pin = crypto.createHash('sha256').update(new crypto.X509Certificate(fs.readFileSync(crtF)).raw).digest('hex');

const generate = (transport) => generateOutputs(async (h) => { h.setVal('wdom', 'x.example'); h.setVal('ips', '104.16.0.1'); h.setVal('transport', transport); });
const wsOut = await generate('ws');
const xhOut = await generateOutputs(async (h) => { h.setVal('wdom', 'w.example'); h.setVal('ips', '104.16.0.1'); h.setCk('customDomainUsed', true); h.setVal('customDomainInput', 'x.example'); h.setVal('transport', 'xhttp'); });
const wsX = JSON.parse(wsOut.xray);
const xhX = JSON.parse(xhOut.xray);
const xhC = JSON.parse(xhOut.clash);
const TOKEN = xhX.outbounds.find((o) => o.protocol === 'vless').settings.vnext[0].users[0].id;

globalThis.fetch = async (u) => { const f = path.join(root, String(u)); return fs.existsSync(f) ? { ok: true, status: 200, text: async () => fs.readFileSync(f, 'utf8') } : { ok: false, status: 404, text: async () => '' }; };
const { buildWorker } = await import(path.join(root, 'js/worker-builder.js'));
const wdir = path.join(tmp, 'w'); fs.mkdirSync(wdir);
fs.writeFileSync(path.join(wdir, 'index.js'), await buildWorker(TOKEN, 'pw-test', ''));
fs.writeFileSync(path.join(wdir, 'wrangler.toml'), 'name="t"\nmain="index.js"\ncompatibility_date="2026-09-23"\n');

const blob = crypto.randomBytes(3 * 1024 * 1024);
const upBlob = crypto.randomBytes(3 * 1024 * 1024);
const srv = http.createServer((req, res) => {
  if (req.method === 'POST') { const h = crypto.createHash('sha256'); req.on('data', (c) => h.update(c)); req.on('end', () => { res.end(h.digest('hex')); }); return; }
  res.setHeader('content-length', blob.length); res.end(blob);
}).listen(EPORT, '127.0.0.1');

run('npx', ['--prefix', path.join(root, 'tests/telegram'), 'wrangler', 'dev', '--local', '--port', String(WPORT), '--inspector-port', String(WINSP)], { cwd: wdir });
function fetch0(u) { return new Promise((res, rej) => http.get(u, (r) => { r.resume(); res(r.statusCode); }).on('error', rej)); }
let up = false;
for (let i = 0; i < 120 && !up; i++) { await sleep(1000); try { up = (await fetch0(`http://127.0.0.1:${WPORT}/`)) === 200; } catch (_) {} }
check('local workerd serves the built worker', up);

const stats = { on: { passed: 0, rejected: 0 }, off: { passed: 0, rejected: 0 } };
const makeFront = (port, grpcEnabled, st) => {
  const f = http2.createSecureServer({ key: fs.readFileSync(keyF), cert: fs.readFileSync(crtF), allowHTTP1: false });
  f.on('request', (req, res) => {
    const isGrpc = /^application\/grpc/i.test(req.headers['content-type'] || '');
    if (isGrpc && !grpcEnabled) { st.rejected++; res.writeHead(403, { 'content-type': 'text/plain' }); res.end('gRPC is not enabled on this zone'); return; }
    if (isGrpc) st.passed++;
    const up2 = http.request({ host: '127.0.0.1', port: WPORT, method: req.method, path: req.url, headers: { host: 'x.example', 'content-type': req.headers['content-type'] || 'application/octet-stream', 'transfer-encoding': 'chunked' } }, (ur) => { res.writeHead(ur.statusCode, { 'content-type': ur.headers['content-type'], 'cache-control': 'no-store' }); ur.pipe(res); });
    up2.on('error', () => { try { res.destroy(); } catch (_) {} });
    req.pipe(up2);
    res.on('close', () => up2.destroy());
  });
  f.listen(port, '127.0.0.1');
  return f;
};
const frontOn = makeFront(GPORT, true, stats.on);
const frontOff = makeFront(OFFPORT, false, stats.off);

const toLocalXray = (src, socks, target, mutate) => {
  const cfg = JSON.parse(JSON.stringify(src));
  for (const o of cfg.outbounds) {
    if (o.protocol !== 'vless') continue;
    o.settings.vnext[0].address = '127.0.0.1';
    o.settings.vnext[0].port = target.port;
    o.settings.vnext[0].users[0].id = TOKEN;
    if (target.tls) { o.streamSettings.tlsSettings.serverName = 'x.example'; o.streamSettings.tlsSettings.pinnedPeerCertSha256 = pin; }
    else { o.streamSettings.security = 'none'; delete o.streamSettings.tlsSettings; }
    if (mutate) mutate(o);
  }
  cfg.inbounds = cfg.inbounds.filter((i) => i.tag === 'mixed-in');
  cfg.inbounds[0].port = socks;
  cfg.dns = { servers: ['localhost'], queryStrategy: 'UseIP', tag: 'dns-module' };
  cfg.routing.domainStrategy = 'AsIs';
  cfg.routing.rules = cfg.routing.rules.filter((r) => r.inboundTag?.[0] !== 'dns-in' && !(r.ip || []).includes('geoip:private') && !(r.domain || []).includes('geosite:private'));
  return cfg;
};
const toLocalMihomo = (clash, port, tport) => {
  const px = JSON.parse(JSON.stringify(clash.proxies.find((x) => x.network === 'xhttp')));
  px.server = '127.0.0.1'; px.port = tport; px.uuid = TOKEN; px.servername = 'x.example'; px['skip-cert-verify'] = true;
  delete px['dialer-proxy'];
  return { 'mixed-port': port, mode: 'global', 'log-level': 'warning', proxies: [px], 'proxy-groups': [{ name: 'GLOBAL', type: 'select', proxies: [px.name] }] };
};

import net from 'node:net';
const waitPort = async (port, ms = 20000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const ok = await new Promise((res) => { const s = net.connect(port, '127.0.0.1'); s.once('connect', () => { s.destroy(); res(true); }); s.once('error', () => res(false)); });
    if (ok) return true;
    await sleep(250);
  }
  return false;
};
const mh = (name) => { const d = path.join(tmp, name); fs.mkdirSync(d); return d; };
const env = { ...process.env, XRAY_LOCATION_ASSET: coresDir };
const startXray = (name, cfg) => { const f = path.join(tmp, name + '.json'); fs.writeFileSync(f, JSON.stringify(cfg)); return run(xrayBin, ['run', '-c', f], { env }); };
const startMihomo = (name, cfg) => { const d = mh(name); fs.writeFileSync(path.join(d, 'config.yaml'), JSON.stringify(cfg)); return run(mihomoBin, ['-d', d, '-f', path.join(d, 'config.yaml')]); };

const clients = {
  xrayWs: { label: 'xray over WebSocket (generated config)', proxy: 'socks5h://127.0.0.1:10821', p: startXray('x-ws', toLocalXray(wsX, 10821, { port: WPORT, tls: false })) },
  xrayXh: { label: 'xray over XHTTP stream-one on a gRPC-enabled zone (generated config)', proxy: 'socks5h://127.0.0.1:10822', p: startXray('x-xh', toLocalXray(xhX, 10822, { port: GPORT, tls: true })) },
  mihomoXh: { label: 'mihomo over XHTTP stream-one on a gRPC-enabled zone (generated config)', proxy: 'http://127.0.0.1:10823', p: startMihomo('mh-xh', toLocalMihomo(xhC, 10823, GPORT)) }
};
for (const port of [10821, 10822, 10823]) check(`client port ${port} is listening`, await waitPort(port));
const upFile = path.join(tmp, 'up.bin'); fs.writeFileSync(upFile, upBlob);
const target = `http://127.0.0.1:${EPORT}`;
for (const k of ['xrayWs', 'xrayXh', 'mihomoXh']) await sh('curl', ['-s', '-m', '20', '-x', clients[k].proxy, `${target}/big`]);
for (const k of ['xrayWs', 'xrayXh', 'mihomoXh']) {
  const { label, proxy } = clients[k];
  const viaGrpc = k !== 'xrayWs';
  const passedBefore = stats.on.passed;
  const d = await sh('curl', ['-s', '-m', '40', '-x', proxy, `${target}/big`]);
  check(`${label}: 3 MB download arrives intact`, !d.err && d.out.length === blob.length && sha(d.out) === sha(blob), d.err && d.err.message);
  const u = await sh('curl', ['-s', '-m', '40', '-x', proxy, '--data-binary', '@' + upFile, '-H', 'content-type: application/octet-stream', `${target}/up`]);
  check(`${label}: 3 MB upload arrives intact`, !u.err && u.out.toString() === sha(upBlob), u.err && u.err.message);
  const rs = await Promise.all(Array.from({ length: 8 }, () => sh('curl', ['-s', '-m', '30', '-x', proxy, `${target}/big`])));
  const ok = rs.filter((r) => !r.err && r.out.length === blob.length).length;
  check(`${label}: 8 parallel connections all complete`, ok === 8, ok + '/8');
  if (viaGrpc) check(`${label}: the requests carried the gRPC content type and the zone accepted them`, stats.on.passed > passedBefore, `passed=${stats.on.passed - passedBefore}`);
  else check(`${label}: no request used the gRPC content type`, stats.on.passed === passedBefore);
}

const negatives = {
  xrayOff: { label: 'xray XHTTP config on a zone without gRPC', proxy: 'socks5h://127.0.0.1:10824', p: startXray('x-off', (() => { const c = toLocalXray(xhX, 10824, { port: OFFPORT, tls: true }); c.log = { loglevel: 'info', access: 'none' }; return c; })()) },
  mihomoOff: { label: 'mihomo XHTTP config on a zone without gRPC', proxy: 'http://127.0.0.1:10825', p: startMihomo('mh-off', toLocalMihomo(xhC, 10825, OFFPORT)) }
};
for (const port of [10824, 10825]) await waitPort(port);
for (const k of ['xrayOff', 'mihomoOff']) {
  const { label, proxy } = negatives[k];
  const before = stats.off.rejected;
  const d = await sh('curl', ['-s', '-m', '12', '-x', proxy, `${target}/big`]);
  check(`negative control, ${label}: the download fails`, !!d.err || d.out.length !== blob.length);
  check(`negative control, ${label}: the zone rejected the gRPC request`, stats.off.rejected > before, `rejected=${stats.off.rejected - before}`);
}
check('negative control: xray logs the same error a phone shows (unexpected status 403)', /unexpected status 403/.test(logOf(negatives.xrayOff.p)));
check('the gRPC-enabled front never rejected anything', stats.on.rejected === 0, `rejected=${stats.on.rejected}`);

for (const { p } of procs) { try { process.kill(-p.pid, 'SIGKILL'); } catch (_) { try { p.kill('SIGKILL'); } catch (__) {} } }
srv.close(); frontOn.close(); frontOff.close();
await sleep(500);
if (!process.env.KEEP_TMP) fs.rmSync(tmp, { recursive: true, force: true }); else console.log('tmp kept: ' + tmp);
console.log(`\n${pass}/${pass + fail} core e2e checks passed.`);
process.exit(fail ? 1 : 0);
