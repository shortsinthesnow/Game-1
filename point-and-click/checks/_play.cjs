// Helper for old-room checks. Each check is a small file next to this one:
//
//   const { room } = require('./_play.cjs');
//   room('Steering', async ({ press, state, expect }) => {
//     const before = (await state()).x;
//     await press('ArrowRight', 500);
//     expect((await state()).x > before, 'holding right moves the ball right');
//   });
//
// Run them all with: node table.mjs check <campaign>
const path = require('path');
const { pathToFileURL } = require('url');

exports.room = async (name, walkthrough) => {
  let chromium;
  try { ({ chromium } = require('playwright')); }
  catch { console.log(`${name}: NOT CHECKED. No test browser here (Playwright isn't installed).`); process.exit(1); }
  const file = process.env.GAME || path.join(__dirname, '../game/play.html');
  const browser = await chromium.launch();
  const failures = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => failures.push(`the game threw an error: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') failures.push(`console error: ${m.text()}`); });
    await page.goto(pathToFileURL(file).href);
    const wait = (ms) => page.waitForTimeout(ms);
    await walkthrough({
      page, wait,
      state: () => page.evaluate(() => window.TABLE_STATE && window.TABLE_STATE()),
      press: async (key, ms = 50) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key); },
      expect: (ok, what) => { if (!ok) failures.push(`expected: ${what}`); },
    });
  } catch (e) { failures.push(`stopped early: ${e.message}`); }
  await browser.close();
  if (failures.length) console.log(`${name}\n${failures.join('\n')}`);
  process.exit(failures.length ? 1 : 0);
};
