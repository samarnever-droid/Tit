// The book of spells by the keys and the mouse: Tab opens it and it stays; a click takes a spell up; a spell with no
// key asks which key on the wheel, and a click on a key ties it and takes it up; pressed on such a spell, carried to a
// key and let go, the same in one move; the right button held is the wheel for one that is carried; a number key ties
// the spell pointed at; P puts the book away under the menu; and the Cleave's brush keeps it shut. Against dist/ as served.
//   node tools/book-keys.mjs [port]
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';

guard(chromium);
const port = process.argv[2] ?? '5556';
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'FAIL '} ${what}${more ? `: ${more}` : ''}`); };
const NAMES = ['fire', 'frost', 'wind', 'growth', 'explosion', 'singularity', 'tornado', 'time', 'cleave', 'gather', 'zenith', 'doom'];
try {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  await p.addInitScript(() => { try { localStorage.removeItem('small-magic.bar'); } catch { /* none */ } });
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nopad&nomusic&q=high`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 240000 });
  await p.mouse.click(960, 540); await p.waitForTimeout(2200);
  const st = () => p.evaluate((N) => { const L = window.lab, S = (i) => (i >= 0 ? N[i] : null); return { shown: L.book.shown, at: S(L.book.at), pointed: S(L.book.pointed), asking: L.book.asking, wheeled: L.book.wheeled, picked: L.book.picked, hand: L.spells.cast.key, bar: L.spells.bar.map(S).join(' '), menu: document.body.classList.contains('menued') }; }, NAMES);
  // (the light is the game's own, and goes by how far the mouse has moved: it is sent to the middle of a spell of his list, or of a key of the wheel)
  const toSpell = (name) => p.evaluate((name) => { const e = [...document.querySelectorAll('#book .ent')].find((x) => x.querySelector('.nm')?.textContent.toLowerCase() === name), r = e.querySelector('.spell').getBoundingClientRect(), at = window.lab.book.point; window.dispatchEvent(new MouseEvent('mousemove', { movementX: Math.round(r.left + r.width / 2 - at.x), movementY: Math.round(r.top + r.height / 2 - at.y) })); }, name);
  const toKey = (slot) => p.evaluate((slot) => { const s = document.querySelectorAll('#book .wheel .stone')[slot].getBoundingClientRect(), at = window.lab.book.point; window.dispatchEvent(new MouseEvent('mousemove', { movementX: Math.round(s.left + s.width / 2 - at.x), movementY: Math.round(s.top + s.height / 2 - at.y) })); }, slot);
  const away = () => p.evaluate(() => { const at = window.lab.book.point; window.dispatchEvent(new MouseEvent('mousemove', { movementX: Math.round(innerWidth * 0.97 - at.x), movementY: Math.round(innerHeight * 0.5 - at.y) })); });
  const tick = (ms = 160) => p.waitForTimeout(ms);
  let s = await st();
  check(!s.shown && s.bar === 'fire doom explosion singularity tornado time cleave gather zenith', 'nine are carried as made, Frost, Wind and Growth are not', s.bar);
  await p.keyboard.press('Tab'); await tick(500); s = await st(); check(s.shown && s.at === 'fire', 'Tab: the book is up, on the spell in hand', JSON.stringify({ shown: s.shown, at: s.at }));
  await tick(900); s = await st(); check(s.shown, 'and it stays up with nothing held', String(s.shown));
  await toSpell('tornado'); await tick(); s = await st(); check(s.pointed === 'tornado', 'the mouse moves the light to a spell', String(s.pointed));
  await p.mouse.down(); await tick(60); await p.mouse.up(); await tick(400); s = await st();
  check(!s.shown && s.hand === 'tornado', 'a click takes it up, and the book is shut', JSON.stringify({ shown: s.shown, hand: s.hand }));
  // a spell with no key: asked, and answered by a click on a key
  await p.keyboard.press('Tab'); await tick(400); await toSpell('growth'); await tick();
  await p.mouse.down(); await tick(60); await p.mouse.up(); await tick(300); s = await st();
  check(s.shown && s.asking && s.hand === 'tornado', 'a click on Growth, which has no key: the wheel of keys asks which, and the book waits', JSON.stringify({ asking: s.asking, hand: s.hand }));
  await toKey(1); await tick(); s = await st(); check(s.picked === 1, 'the light on the second key of the wheel', String(s.picked));
  await p.mouse.down(); await tick(60); await p.mouse.up(); await tick(400); s = await st();
  check(!s.shown && s.hand === 'growth' && s.bar.split(' ')[1] === 'growth' && !s.bar.includes('doom'), 'clicked: Growth is on that key and in hand, Doom has come off, and the book is shut', JSON.stringify({ hand: s.hand, bar: s.bar }));
  // pressed on one with no key, carried to a key, let go: the same in one move
  await p.keyboard.press('Tab'); await tick(400); await toSpell('wind'); await tick();
  await p.mouse.down(); await tick(250); s = await st(); const asked = s.asking;
  await toKey(6); await tick(); await p.mouse.up(); await tick(400); s = await st();
  check(asked && !s.shown && s.hand === 'wind' && s.bar.split(' ')[6] === 'wind', 'pressed on Wind, carried to the seventh key and let go: it is tied there and taken up in the one move', JSON.stringify({ asked, hand: s.hand, bar: s.bar }));
  // asked, and a click away from the wheel is never mind
  await p.keyboard.press('Tab'); await tick(400); await toSpell('frost'); await tick();
  await p.mouse.down(); await tick(60); await p.mouse.up(); await tick(300);
  await away(); await tick(); await p.mouse.down(); await tick(60); await p.mouse.up(); await tick(400); s = await st();
  check(!s.asking && !s.bar.includes('frost') && s.hand === 'wind', 'asked for Frost, a click away from the wheel: never mind, nothing is tied or taken', JSON.stringify({ shown: s.shown, asking: s.asking, hand: s.hand, bar: s.bar }));
  if (s.shown) { await p.keyboard.press('Tab'); await tick(400); }
  // the right button held on a carried spell: the wheel, a flick, let go
  await p.keyboard.press('Tab'); await tick(400); await toSpell('fire'); await tick();
  await p.mouse.down({ button: 'right' }); await tick(250); s = await st(); const up = s.wheeled;
  await toKey(8); await tick(); await p.mouse.up({ button: 'right' }); await tick(400); s = await st();
  check(up && s.shown && s.bar.split(' ')[8] === 'fire' && s.bar.split(' ')[0] === 'zenith', 'the right button held on Fire, the light taken to the ninth key, let go: Fire and Zenith change keys, and the book stays', JSON.stringify({ up, bar: s.bar }));
  // a number key ties the spell pointed at
  await toSpell('gather'); await tick(); await p.keyboard.press('Digit3'); await tick(300); s = await st();
  check(s.shown && s.bar.split(' ')[2] === 'gather', 'pointing at Gather, 3 pressed: it is on 3, and the book stays', s.bar);
  // P over it
  await p.keyboard.press('KeyP'); await tick(500); s = await st();
  check(!s.shown && s.menu && s.hand === 'wind', 'P over it: the book is put away with nothing taken, and the menu is up', JSON.stringify({ shown: s.shown, menu: s.menu, hand: s.hand }));
  await p.keyboard.press('KeyP'); await tick(400); await p.mouse.click(960, 540); await tick(500);
  // Tab again shuts it, with nothing taken
  await p.keyboard.press('Tab'); await tick(400); await toSpell('time'); await tick(); await p.keyboard.press('Tab'); await tick(400); s = await st();
  check(!s.shown && s.hand === 'wind', 'Tab again shuts it, and what was pointed at is not taken', JSON.stringify({ shown: s.shown, hand: s.hand }));
  // the Cleave's brush out
  // (the Cleave may have come off its key by now: it is taken up as the book takes it up)
  await p.evaluate(() => window.lab.spells.select(8)); await tick(300);
  await p.mouse.down(); await tick(80); await p.mouse.up(); await tick(700);
  const locked = await p.evaluate(() => window.lab.spells.cast.key === 'cleave');
  await p.keyboard.press('Tab'); await tick(500); s = await st();
  check(locked && !s.shown, "with the Cleave's brush out, Tab does not bring the book up", JSON.stringify({ hand: s.hand, shown: s.shown }));
  await p.mouse.down({ button: 'right' }); await tick(80); await p.mouse.up({ button: 'right' }); await tick(500);
  await p.keyboard.press('Tab'); await tick(500); s = await st(); check(s.shown, 'and put away, it does', String(s.shown));
  await p.keyboard.press('Tab'); await tick(300);
  const kept = await p.evaluate(() => localStorage.getItem('small-magic.bar'));
  check(/growth/.test(kept ?? '') && /cleave/.test(kept ?? '') && !/wind/.test(kept ?? ''), 'what is carried is kept for the next visit (the Cleave, taken up with no key, took the place of what was in hand)', kept ?? 'nothing');
  check(errors.length === 0, 'no errors', errors.join(' | '));
  console.log(bad ? `${bad} FAILED` : 'all pass');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
