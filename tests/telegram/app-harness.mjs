import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const esbuildBin = createRequire(import.meta.url).resolve('esbuild/bin/esbuild');
let bundle = null;
let html = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function boot() {
  if (!bundle) {
    bundle = execFileSync(esbuildBin, [path.join(root, 'js/app.js'), '--bundle', '--format=iife', '--log-level=error'], { encoding: 'utf8', maxBuffer: 1 << 26 });
    html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<script[^>]*src=[^>]*><\/script>/g, '');
  }
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://tcb.example/' });
  const w = dom.window;
  w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder;
  w.URL.createObjectURL = () => 'blob:x'; w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = function () {};
  w.confirm = () => true;
  w.fetch = async (url) => { const f = path.join(root, String(url)); if (!fs.existsSync(f)) return { ok: false, status: 404, text: async () => '' }; return { ok: true, status: 200, text: async () => fs.readFileSync(f, 'utf8') }; };
  let clip = '';
  w.Element.prototype.scrollIntoView = function () {};
  Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: async (v) => { clip = v; } }, configurable: true });
  w.eval(bundle);
  w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  await sleep(200);
  const $ = (id) => w.document.getElementById(id);
  const click = (id) => $(id).dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const setVal = (id, v) => { $(id).value = v; $(id).dispatchEvent(new w.Event('input', { bubbles: true })); $(id).dispatchEvent(new w.Event('change', { bubbles: true })); };
  const setCk = (id, v) => { $(id).checked = v; $(id).dispatchEvent(new w.Event('change', { bubbles: true })); };
  const setCls = (sel, v) => { const el = w.document.querySelector(sel); el.checked = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const grab = async (id) => { clip = ''; click(id); await sleep(30); return clip; };
  return { w, $, click, setVal, setCk, setCls, grab };
}

export async function generateOutputs(setup) {
  const h = await boot();
  await setup(h);
  h.click('gb');
  await sleep(900);
  const xray = await h.grab('btn-cp-json');
  const clash = await h.grab('btn-cp-clash');
  const links = await h.grab('btn-cp-all');
  h.w.close();
  return { xray, clash, links };
}
