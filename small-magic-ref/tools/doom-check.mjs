// Doom, cast and looked over: that it runs from its first word to the meadow put back and leaves nothing behind; that
// R in the middle of it takes it all back; that no other spell can be taken up while it runs; that cast far from the
// other wizard it still runs (without his part); and that it runs with the view from the wizard's own eyes.
//   node tools/doom-check.mjs
// Runs dist/ as served at http://127.0.0.1:5550/ (the sandbox), headless and muted, in real time: about three minutes.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--enable-unsafe-webgpu'] });
let bad = 0;
const check = (ok, what, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}${detail ? `: ${detail}` : ''}`); if (!ok) bad++; };
const open = async (query) => {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.said = []; p.on('pageerror', (e) => p.said.push(e.message.slice(0, 240)));
  await p.goto(`http://127.0.0.1:5550/?sandbox&nopad&nomusic${query}`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1500);
  return p;
};
// (Doom is the twelfth spell of the bank)
const cast = (p) => p.evaluate(async () => {
  const L = window.lab;
  L.spells.select(11); L.spells.press(); await new Promise((r) => setTimeout(r, 150)); L.spells.release();
  return L.doom.busy;
});
const state = (p) => p.evaluate(() => { const L = window.lab, w = L.walker, r = L.wizard; return { phase: L.doom.phase, busy: L.doom.busy, black: L.doom.black, iris: L.doom.iris, view: L.doom.view.k, doomed: L.world.doomed, aloft: w.aloft, up: +(w.feet.y - L.world.ground(w.feet.x, w.feet.z)).toFixed(2), grounded: w.grounded, rival: r ? { seen: r.body.visible, up: +(r.body.position.y - L.world.ground(r.body.position.x, r.body.position.z)).toFixed(2), tipped: +Math.abs(r.body.rotation.x).toFixed(2) } : null, selected: L.spells.selected, fallen: L.ruin.fallen, broken: L.ruin.broken, push: L.air.uniforms.uPush.value[3].w, attract: Boolean(L.fx.attract) }; });
const until = async (p, f, ms) => { const t0 = Date.now(); for (;;) { const s = await state(p); if (f(s)) return s; if (Date.now() - t0 > ms) return null; await p.waitForTimeout(250); } };
const whole = (s) => s && !s.busy && s.black === 0 && s.iris === 0 && s.view === 0 && s.doomed === 0 && s.aloft === null && Math.abs(s.up) < 0.1 && s.grounded && (!s.rival || (s.rival.seen && Math.abs(s.rival.up) < 0.1 && s.rival.tipped < 0.05)) && s.fallen === 0 && s.broken === 0 && s.push === 0 && !s.attract;
try {
  // ---- cast once, start to end ----
  let p = await open('');
  const first = await state(p);
  check(await cast(p), 'pressed once, it begins');
  const seen = new Set(); let last = null;
  for (const t0 = Date.now(); Date.now() - t0 < 60000;) { last = await state(p); seen.add(last.phase); if (!last.busy) break; await p.waitForTimeout(200); }
  check(['pre', 'say', 'ask', 'pull', 'in', 'fall'].every((k) => seen.has(k)), 'it goes through every part of itself', [...seen].join(' '));
  await p.waitForTimeout(1500);
  const after = await state(p);
  check(whole(after), 'and when it is over the meadow, the sky and both wizards are as they were', JSON.stringify(after));
  check(after.fallen === first.fallen && after.broken === first.broken, 'nothing of the buildings is left broken');
  // ---- no other spell while it runs; R takes it all back ----
  // (it cannot be said again at once: a few seconds must pass)
  await p.waitForTimeout(3500);
  check(await cast(p), 'said again a few seconds later, it begins again');
  check((await until(p, (s) => s.phase === 'pull', 25000)) !== null, 'and comes to the hole opening');
  await p.waitForTimeout(3500);
  await p.evaluate(() => window.lab.spells.select(0));
  check((await state(p)).selected === 11, 'no other spell can be taken up while it runs');
  await p.keyboard.press('KeyR');
  const back = await until(p, (s) => !s.busy, 4000);
  await p.waitForTimeout(2500);
  check(back !== null && whole(await state(p)), 'R in the middle of it takes it all back', JSON.stringify(await state(p)));
  check(p.said.length === 0, 'no errors', p.said.join(' | '));
  await p.close();
  // ---- far from the other wizard ----
  p = await open('');
  await p.evaluate(() => { const L = window.lab, w = L.walker, r = L.wizard.body.position; w.place(r.x + 70, r.z + 20, w.yaw); });
  await p.waitForTimeout(600);
  await cast(p);
  check((await state(p)).phase === 'say', 'far from the other wizard it begins with the word, without his part', (await state(p)).phase);
  const far = await until(p, (s) => !s.busy, 60000);
  await p.waitForTimeout(1200);
  check(far !== null && whole(await state(p)), 'and runs to its end', JSON.stringify(await state(p)));
  check(p.said.length === 0, 'no errors', p.said.join(' | '));
  await p.close();
  // ---- from the wizard's own eyes ----
  p = await open('&first');
  await cast(p);
  const own = await until(p, (s) => !s.busy, 60000);
  await p.waitForTimeout(1200);
  check(own !== null && whole(await state(p)), 'with the view from their own eyes it runs to its end', JSON.stringify(await state(p)));
  check(p.said.length === 0, 'no errors', p.said.join(' | '));
} finally { await b.close(); }
console.log(bad ? `\n${bad} FAILED` : '\nDoom: all as it should be.');
process.exit(bad ? 1 : 0);
