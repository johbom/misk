#!/usr/bin/env node
// Webbläsartest: startar appen i en riktig (headless) Chromium och kontrollerar att den håller.
// Kör:  npm i playwright && npx playwright install chromium   (en gång)
//       node tools/smoke-test.cjs
// Testar att appen startar och att alla flikar går att öppna utan fel, att den startar även när lagrade inställningar är
// trasiga eller lagringen vägras, att alla inställningar överlever att ett preset laddas, och att engelska fungerar.
// Slutar med felkod 1 om något är fel.

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});

const failures = [];
const ok = (name) => console.log(`  ok   ${name}`);
const fail = (name, why) => { failures.push(`${name}: ${why}`); console.log(`  FEL  ${name}: ${why}`); };

async function open(browser, base, { init, lang = 'sv' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (init) await page.addInitScript(init.fn, init.arg);
  await page.goto(`${base}/index.html?lang=${lang}`);
  await page.waitForTimeout(500);
  return { ctx, page, errors };
}

async function startApp(page) {
  await page.click('#start-choices .start-choice[data-tab="notes"]', { timeout: 3000 });
  await page.waitForTimeout(200);
}

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  try {
    console.log('Start och flikar');
    {
      const { ctx, page, errors } = await open(browser, base, { init: { fn: () => localStorage.setItem('hoverPadsLevel', 'advanced') } });
      try {
        await startApp(page);
        await page.evaluate(() => {
          for (const t of ['chords', 'xy', 'settings', 'notes']) showTab(t);
          showTab('settings');
          document.querySelectorAll('#settings-nav button').forEach((b) => showSettingsPanel(b.dataset.panel));
          showSettingsPanel('control');
          if (typeof CONTROL_SUBS !== 'undefined') CONTROL_SUBS.forEach((s) => showControlSub(s));
        });
        errors.length ? fail('flikar', errors[0]) : ok('appen startar och alla flikar och underflikar går att öppna');
      } catch (e) { fail('start', String(e.message).split('\n')[0]); }
      await ctx.close();
    }

    console.log('Trasiga eller nekade inställningar');
    const bad = ['{bad json', 'null', '[1,2]', '"str"'];
    for (const key of ['hoverPads', 'hoverPadsChords', 'hoverPadsSettingsTab', 'hoverPadsUserPresets']) {
      for (const v of bad) {
        const { ctx, page, errors } = await open(browser, base, { init: { fn: ([k, val]) => { try { localStorage.setItem(k, val); } catch { /* */ } }, arg: [key, v] } });
        try { await startApp(page); await page.evaluate(() => { showTab('chords'); showTab('settings'); showTab('notes'); }); } catch (e) { errors.push(String(e.message).split('\n')[0]); }
        errors.length ? fail(`${key} = ${v}`, errors[0]) : ok(`${key} = ${v}`);
        await ctx.close();
      }
    }
    for (const [label, fn] of [
      ['full lagringskvot (setItem kastar)', () => { Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }; }],
      ['lagringen nekas helt (SecurityError)', () => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); }, configurable: true }); }],
    ]) {
      const { ctx, page, errors } = await open(browser, base, { init: { fn } });
      try { await startApp(page); await page.evaluate(() => { showTab('settings'); showTab('notes'); saveSettings(); }); } catch (e) { errors.push(String(e.message).split('\n')[0]); }
      errors.length ? fail(label, errors[0]) : ok(label);
      await ctx.close();
    }

    console.log('Preset: alla inställningar överlever');
    {
      const { ctx, page, errors } = await open(browser, base, { init: { fn: () => localStorage.setItem('hoverPadsLevel', 'advanced') } });
      try {
        await startApp(page);
        const bad = await page.evaluate(() => {
          const before = {};
          for (const k of SAVED) before[k] = ui[k].type === 'checkbox' ? ui[k].checked : ui[k].value;
          const snap = snapshot();
          // ändra allt och ladda tillbaka: allt ska bli som i ögonblicksbilden
          for (const k of SAVED) {
            const el = ui[k];
            if (el.type === 'checkbox') el.checked = !el.checked;
            else if (el.tagName === 'SELECT') { const o = [...el.options].find((x) => x.value !== el.value && !x.disabled); if (o) el.value = o.value; }
          }
          applySnapshot(snap);
          return SAVED.filter((k) => (ui[k].type === 'checkbox' ? ui[k].checked : ui[k].value) !== before[k]);
        });
        bad.length ? fail('preset', `följer inte med: ${bad.join(', ')}`) : ok(`alla ${await page.evaluate(() => SAVED.length)} inställningar följer med`);
        errors.length && fail('preset', errors[0]);
      } catch (e) { fail('preset', String(e.message).split('\n')[0]); }
      await ctx.close();
    }

    console.log('Preset: sparas allt (ljud, ackord, sequencer, effekter)');
    {
      const { ctx, page, errors } = await open(browser, base, { init: { fn: () => localStorage.setItem('hoverPadsLevel', 'advanced') } });
      try {
        await startApp(page);
        // 1) Varje reglage med id ska antingen sparas med presets (SAVED) eller stå här med en anledning.
        //    Nytt reglage utan någon av delarna misslyckas, så att inget glöms bort.
        const loose = await page.evaluate(() => {
          const saved = new Set(SAVED.map((k) => ui[k].id));
          const exempt = new Set([
            'up-select', 'preset', 'key-page', 'gp-device-pick', 'lib-search', 'up-name', 'ps-name', 'up-show', // val i gränssnittet
            'app-level', // sparas som level i presetet (testas nedan)
            'midi-out', 'line-in', // enhet och mikrofon: hör till enheten, inte till ett preset
            'pad-space-slider', 'seq-bpm', // speglar pad-space och arpBpm
            'face-savecal', 'pupil-name', 'pupil-template', 'pupil-auto', 'pupil-edit-name', 'pupil-edit-emoji', 'pupil-edit-note',
          ]);
          const out = [];
          document.querySelectorAll('input, select, textarea').forEach((e) => {
            if (!e.id || e.type === 'file' || saved.has(e.id) || exempt.has(e.id)) return;
            if (e.closest('#synth-groups, #chord-picker') || /^(xy-fx-|face-range-)/.test(e.id)) return; // ljudet, ackorden, XY-effekterna och ansiktsgränserna har egna fält
            out.push(e.id);
          });
          return out;
        });
        loose.length ? fail('preset', `reglage som varken sparas med presets eller är undantagna: ${loose.join(', ')}`) : ok('inga reglage utanför presets (utom de undantagna)');

        // 2) Hela ögonblicksbilden (inställningar, ackord, ljud för Toner och Ackord, sequencer) ska komma tillbaka oförändrad
        const diff = await page.evaluate(() => {
          const snap = JSON.parse(JSON.stringify(snapshot()));
          const noise = (o) => JSON.stringify(o);
          // ändra ljud, ackord, sequencer och XY-effekter
          const other = Object.keys(SYNTH_PRESETS).find((n) => n !== synthPreset);
          applySynth(presetParams(other), other);
          setSlotSound('chords', { preset: other, params: presetParams(other), lib: { name: '', edited: false } });
          chords = chords.map((c, i) => ({ ...c, root: (c.root + 1 + i) % 12 }));
          saveChords();
          if (typeof xyFxSet === 'function') xyFxSet('drive', 0.9);
          const sq = seqData(); (sq.patterns || sq.pattern || []).length; // (formen får vara vad som helst)
          if (typeof ui.seqSteps !== 'undefined') ui.seqSteps.value = ui.seqSteps.value === '16' ? '8' : '16';
          ui.appLevel.value = ui.appLevel.value === 'advanced' ? 'simple' : 'advanced'; ui.appLevel.dispatchEvent(new Event('change'));
          applySnapshot(snap);
          const after = JSON.parse(JSON.stringify(snapshot()));
          const bad = [];
          for (const k of Object.keys(snap)) if (noise(snap[k]) !== noise(after[k])) bad.push(k);
          return bad;
        });
        diff.length ? fail('preset', `följer inte med tillbaka: ${diff.join(', ')}`) : ok('ljud, ackord, sequencer och inställningar kommer tillbaka oförändrade');

        // 3) Sparat under ett namn och inläst igen (som användaren gör det)
        const viaStore = await page.evaluate(() => {
          const before = JSON.stringify(snapshot());
          storeUserPreset('Testpreset');
          const other = Object.keys(SYNTH_PRESETS).find((n) => n !== synthPreset);
          applySynth(presetParams(other), other);
          loadUserPreset('Testpreset');
          return before === JSON.stringify(snapshot());
        });
        viaStore ? ok('Spara och Ladda ger samma uppsättning') : fail('preset', 'ett sparat preset ger inte samma uppsättning när det läses in');
        // 4) Rutornas egna (inspelade) ljud följer presetet
        const samples = await page.evaluate(async () => {
          const mk = (n) => Float32Array.from({ length: n }, (_, i) => Math.sin(i / 20) * 0.5);
          padSetSample(notePads[0], [mk(4410)], 22050, 'Prov A');
          padSetSample(notePads[2], [mk(2205), mk(2205)], 22050, 'Prov B');
          storeUserPreset('Ljudpreset');
          await new Promise((r) => setTimeout(r, 300));
          // ta bort allt, lägg ett annat ljud på en annan ruta och ladda presetet
          notePads.forEach((p) => { p.sample = null; p.sampleName = ''; });
          padSetSample(notePads[3], [mk(1000)], 22050, 'Fel');
          loadUserPreset('Ljudpreset');
          await new Promise((r) => setTimeout(r, 500));
          const has = (i) => !!notePads[i].sample;
          const res = { a: has(0), b: has(2), c: has(3), name: notePads[0].sampleName, ch: notePads[2].sample?.numberOfChannels };
          // genom en fil: paketera, ta bort, läs in
          const packed = await padSetPack('Ljudpreset', '');
          const idx = await padSetUnpack('Fil', '', packed);
          res.file = idx.join(',');
          res.junk = (await padSetUnpack('Skräp', '', { 0: { sr: 1, ch: ['x'] }, 99: { sr: 22050, ch: ['AAAA'] } })).length;
          return res;
        });
        samples.a && samples.b && !samples.c && samples.name === 'Prov A' && samples.ch === 2 && samples.file === '0,2' && samples.junk === 0
          ? ok('rutornas inspelade ljud följer presetet (och filen, med kontroll av skräp)')
          : fail('preset', `rutornas ljud: ${JSON.stringify(samples)}`);
        errors.length && fail('preset', errors[0]);
      } catch (e) { fail('preset', String(e.message).split('\n')[0]); }
      await ctx.close();
    }

    console.log('Engelska');
    {
      const { ctx, page, errors } = await open(browser, base, { lang: 'en', init: { fn: () => localStorage.setItem('hoverPadsLevel', 'advanced') } });
      try { await startApp(page); await page.evaluate(() => { showTab('settings'); document.querySelectorAll('#settings-nav button').forEach((b) => showSettingsPanel(b.dataset.panel)); }); } catch (e) { errors.push(String(e.message).split('\n')[0]); }
      errors.length ? fail('engelska', errors[0]) : ok('engelska läget startar och alla flikar öppnas');
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (failures.length) { console.log(`\n${failures.length} fel`); process.exit(1); }
  console.log('\nAllt fungerar.');
})();
