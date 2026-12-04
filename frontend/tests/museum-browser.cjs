const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { resolve } = require('node:path');
const { writeFileSync } = require('node:fs');

process.chdir(resolve(__dirname, '../..'));
const python = process.env.HORIZON_PYTHON ?? join(process.cwd(), '.venv', 'Scripts', 'python.exe');
const chromePath = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

async function run() {
  const profile = mkdtempSync(join(tmpdir(), 'horizon-qa-'));
  const origin = 'http://127.0.0.1:8895';
  const backend = spawn(python, ['-B', join('backend', 'manage.py'), 'runserver', '127.0.0.1:8895', '--noreload'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  backend.stderr.on('data', detail => process.stderr.write(detail));
  let ready = false;
  for (let i = 0; i < 250 && !ready; i++) {
    try { ready = (await fetch(origin + '/api/exhibits/')).ok; } catch {}
    if (!ready) await new Promise(resolve => setTimeout(resolve, 100));
  }
  if (!ready) { backend.kill(); throw new Error('Django did not start'); }
  const chrome = spawn(chromePath, [
    '--headless', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--remote-debugging-port=0',
    '--user-data-dir=' + profile, origin
  ], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  let socket;
  try {
    const port = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Chrome did not start')), 20000);
      chrome.on('error', reject);
      chrome.stderr.on('data', chunk => {
        const match = String(chunk).match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
        if (match) { clearTimeout(timeout); resolve(match[1]); }
      });
    });
    const targets = await (await fetch('http://localhost:' + port + '/json/list')).json();
    socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
    let id = 0;
    function command(method, params) {
      return new Promise(resolve => {
        const current = ++id;
        function receive(event) {
          const response = JSON.parse(event.data);
          if (response.id !== current) return;
          socket.removeEventListener('message', receive);
          resolve(response);
        }
        socket.addEventListener('message', receive);
        socket.send(JSON.stringify({ id: current, method, params }));
      });
    }
    async function evaluate(expression) {
      const { result, error } = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (error) {
        if (/context|navigat/i.test(error.message)) return undefined;
        throw new Error(JSON.stringify(error));
      }
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception.description);
      return result.result.value;
    }
    async function waitFor(expression) {
      for (let i = 0; i < 50; i++) {
        if (await evaluate(expression)) return;
        await new Promise(resolve => setTimeout(resolve, 90));
      }
      throw new Error('Timed out: ' + expression);
    }
    const screenshots = mkdtempSync(join(tmpdir(), 'horizon2046-museum-review-'));
    console.log('Screenshots: ' + screenshots);
    const byText = (selector, text) => `[...document.querySelectorAll(${JSON.stringify(selector)})].find(node => node.textContent.trim() === ${JSON.stringify(text)})`;
    const click = (selector, text) => evaluate(byText(selector, text) + '.click()');
    const content = selector => evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent`);
    async function shot(name) {
      await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
      const response = await command('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(screenshots, name + '.png'), Buffer.from(response.result.data, 'base64'));
    }
    const frameSample = `animate => new Promise(resolve => {
      const gaps = [];
      let previous;
      function sample(time) {
        if (previous !== undefined) gaps.push(time - previous);
        else if (animate) {
          const isAtlas = new URLSearchParams(location.search).get('stop') === 'rivage';
          document.querySelector('.era-controls button:' + (isAtlas ? 'first' : 'last') + '-child').click();
        }
        previous = time;
        if (gaps.length < 18) requestAnimationFrame(sample);
        else {
          const sorted = [...gaps].sort((a, b) => a - b);
          resolve({
            mean: +(gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length).toFixed(1),
            median: +sorted[9].toFixed(1),
            over25: gaps.filter(gap => gap > 25).length,
          });
        }
      }
      requestAnimationFrame(sample);
    })`;
    async function captureMotion(name, selector, trigger, duration) {
      await evaluate(`(async () => {
        ${trigger};
        await new Promise(resolve => requestAnimationFrame(resolve));
        window.previewAnimations = document.querySelector(${JSON.stringify(selector)}).getAnimations({ subtree: true });
        for (const animation of window.previewAnimations) animation.pause();
      })()`);
      assert.ok(await evaluate('window.previewAnimations.length > 0'));
      for (let frame = 0; frame <= 12; frame++) {
        await evaluate(`window.previewAnimations.forEach(animation => { animation.currentTime = ${duration * frame / 12}; })`);
        await shot(name + '-' + String(frame).padStart(2, '0'));
      }
      await evaluate('window.previewAnimations.forEach(animation => animation.finish())');
    }
    async function shotAt(name, selector) {
      await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'start',behavior:'instant'})`);
      await shot(name);
    }
    async function press(key) {
      const keys = { Enter: 13, ' ': 32 };
      const code = key === ' ' ? 'Space' : key;
      await command('Input.dispatchKeyEvent', { type: 'keyDown', key, code, text: key === 'Enter' ? '\r' : key, windowsVirtualKeyCode: keys[key] });
      await command('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keys[key] });
    }
    async function transfers(name) {
      const entries = await evaluate(`performance.getEntriesByType('navigation').concat(performance.getEntriesByType('resource'))
        .filter(entry => entry.name.startsWith(location.origin))
        .map(entry => ({path: new URL(entry.name).pathname, transfer: entry.transferSize, body: entry.encodedBodySize}))`);
      console.log(name + ' transfers: ' + JSON.stringify(entries));
      assert.ok(entries.reduce((total, entry) => total + entry.transfer, 0) < 1000000);
      assert.equal(entries.some(entry => entry.path.includes('coastScene')), false);
    }

    async function correctiveReview(baseline) {
      const widths = [320, 360, 390, 768, 1366, 1440, 1920];
      const measurements = [];
      const media = (motion) => command('Emulation.setEmulatedMedia', { features: [
        { name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: motion },
      ] });
      await media('reduce');
      await command('Emulation.setDeviceMetricsOverride', { width: 360, height: 960, mobile: true, deviceScaleFactor: 1 });
      const request = new Promise(resolve => {
        function receive(event) {
          const message = JSON.parse(event.data);
          if (message.method !== 'Fetch.requestPaused') return;
          socket.removeEventListener('message', receive);
          resolve(message.params.requestId);
        }
        socket.addEventListener('message', receive);
      });
      await command('Fetch.enable', { patterns: [{ urlPattern: baseline ? '*/assets/carina-*.jpg' : '*/assets/carina-gallery-*.webp' }] });
      const browsing = command('Page.navigate', { url: origin + '/?exhibit=webb' });
      const requestId = await request;
      await waitFor('Boolean(document.querySelector(".webb-surface img"))');
      const pending = await evaluate(`({
        markers: document.querySelectorAll('.webb-point').length,
        textChoices: document.querySelectorAll('.webb-choices button').length,
        height: document.querySelector('.webb-surface').getBoundingClientRect().height,
        status: document.querySelector('.webb-availability')?.textContent ?? null,
      })`);
      await shotAt('webb-360-image-pending', '.webb-image');
      await command('Fetch.continueRequest', { requestId });
      await command('Fetch.disable', {});
      await browsing;
      if (!baseline) {
        assert.equal(pending.markers, 0);
        assert.equal(pending.textChoices, 3);
        assert.ok(pending.height > 180 && pending.status);
      }
      console.log('Webb pending:', JSON.stringify(pending));
      if (process.env.HORIZON_CORRECTIVE_PENDING_ONLY) return;
      for (const width of widths) {
        await command('Emulation.setDeviceMetricsOverride', { width, height: 960, mobile: width < 768, deviceScaleFactor: 1 });
        await command('Page.navigate', { url: origin + '/?exhibit=webb' });
        await waitFor('Boolean(document.querySelector(".webb-surface img")?.naturalWidth)');
        await evaluate('document.querySelector(".webb-surface img").decode()');
        const webb = await evaluate(`(() => {
          const box = selector => document.querySelector(selector).getBoundingClientRect();
          const image = box('.webb-surface img');
          const surface = box('.webb-surface');
          const sample = document.elementFromPoint(surface.x + 8, surface.y + 8);
          return { width: image.width, height: image.height, surfaceHeight: surface.height,
            natural: document.querySelector('.webb-surface img').naturalWidth,
            naturalHeight: document.querySelector('.webb-surface img').naturalHeight,
            sample: sample?.tagName, ratio: image.width / image.height };
        })()`);
        await shotAt('webb-' + width, '.webb-image');
        await command('Page.navigate', { url: origin + '/' });
        await waitFor('document.querySelector(".museum-entrance")?.checkVisibility() && location.search === ""');
        await waitFor('performance.getEntriesByType("resource").some(item => item.name.includes("carina-gallery"))');
        const home = await evaluate(`(() => {
          const box = selector => document.querySelector(selector).getBoundingClientRect();
          const portal = box('.entrance-portal');
          const actions = [...document.querySelectorAll('.hero-actions > *')].map(node => node.getBoundingClientRect());
          const overlap = actions.some(action => portal.left < action.right && portal.right > action.left &&
            portal.top < action.bottom && portal.bottom > action.top);
          const portalLink = box('.portal-entry');
          const actionOverlap = actions.some(action => portalLink.left < action.right && portalLink.right > action.left &&
            portalLink.top < action.bottom && portalLink.bottom > action.top);
          const hero = box('.museum-entrance');
          const sky = box('.hero-sky');
          const below = document.elementFromPoint(innerWidth / 2, hero.bottom + 1);
          return { overlap, actionOverlap, border: getComputedStyle(document.querySelector('.museum-entrance')).borderBottomWidth,
            backdropBottom: document.querySelector('.entrance-backdrop')?.getBoundingClientRect().bottom ?? null,
            heroBottom: hero.bottom, skyExtends: +(sky.bottom - hero.bottom).toFixed(1),
            below: below?.closest('.museum-entrance')?.className ?? null,
            overflow: document.documentElement.scrollWidth > innerWidth };
        })()`);
        await shot('home-light-' + width);
        if (width === 360 || width === 1440) {
          await evaluate('window.scrollTo({ top: document.querySelector(".museum-entrance").getBoundingClientRect().bottom + scrollY - 470, behavior:"instant" })');
          await shot('home-light-seam-' + width);
        }
        measurements.push({ width, webb, home });
        if (!baseline) {
          assert.equal(webb.sample, 'IMG', 'Webb paint hit at ' + width);
          assert.ok(Math.abs(webb.ratio - webb.natural / webb.naturalHeight) < .025);
          assert.ok(Math.abs(webb.height - webb.surfaceHeight) < 1);
          if (width <= 900) assert.equal(home.overlap, false, 'Portal/action overlap at ' + width);
          assert.equal(home.actionOverlap, false);
          assert.equal(home.border, '0px');
          assert.ok(Math.abs(home.backdropBottom - home.heroBottom) < 1);
          assert.equal(home.below, null);
          assert.equal(home.overflow, false);
        }
      }
      console.log('Corrective layouts:', JSON.stringify(measurements));
      await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 960, mobile: false, deviceScaleFactor: 1 });
      await command('Performance.enable', {});
      await command('Page.navigate', { url: origin + '/?view=timeline&stop=webb' });
      await waitFor('Boolean(document.querySelector(".era-visual img")?.naturalWidth)');
      const timings = [];
      for (const motion of ['no-preference', 'reduce']) {
        await media(motion);
        for (let trial = 0; trial < 3; trial++) {
          const initial = await command('Performance.getMetrics', {});
          const sample = await evaluate(`(async () => {
            const scene = document.querySelector('.era-scene');
            const id = location.search.includes('stop=webb') ? 'pluton' : 'webb';
            const link = [...document.querySelectorAll('.era-stops a')].find(a => a.href.includes('stop=' + id));
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const ticks = [];
            let start, commit, decode;
            const frames = new Promise(resolve => {
              function frame(now) {
                ticks.push(now);
                if (ticks.length < 19) requestAnimationFrame(frame);
                else resolve(ticks.slice(1).map((time, i) => time - ticks[i]));
              }
              requestAnimationFrame(frame);
            });
            const committed = new Promise(resolve => {
              const observer = new MutationObserver(() => {
                const current = document.querySelector('.era-scene');
                if (!current || current === scene) return;
                commit = performance.now() - start;
                observer.disconnect();
                current.querySelector('img').decode().catch(() => {}).then(() => {
                  decode = performance.now() - start - commit;
                  resolve();
                });
              });
              observer.observe(scene.parentElement, { childList:true });
            });
            start = performance.now();
            link.click();
            const dispatch = performance.now() - start;
            const [gaps] = await Promise.all([frames, committed]);
            const round = value => +value.toFixed(1);
            return { dispatch: round(dispatch), commit: round(commit), decode: round(decode),
              frameMean: round(gaps.reduce((sum,gap) => sum + gap,0) / gaps.length),
              frameMax: round(Math.max(...gaps)), over25: gaps.filter(gap => gap > 25).length };
          })()`);
          const final = await command('Performance.getMetrics', {});
          const delta = {};
          for (const name of ['ScriptDuration','LayoutDuration','RecalcStyleDuration','TaskDuration','LayoutCount']) {
            const amount = final.result.metrics.find(metric => metric.name === name).value -
              initial.result.metrics.find(metric => metric.name === name).value;
            delta[name] = name === 'LayoutCount' ? amount : +(amount * 1000).toFixed(1);
          }
          timings.push({ motion, ...sample, ...delta });
        }
      }
      writeFileSync(join(screenshots, 'corrective-measurements.json'), JSON.stringify({ measurements, timings }, null, 2));
      console.log('Corrective profile:', JSON.stringify(timings));
    }

    const futureExhibits = [['refuges', 'AquaGenesis'], ['froid', 'TerraPulse'], ['rivage', 'OceanGuard']];
    async function verifyFutureLayout() {
      for (const width of [320, 390, 768, 1024, 1366, 1920]) {
        await command('Emulation.setDeviceMetricsOverride', { width, height: 950, mobile: width < 768, deviceScaleFactor: 1 });
        for (const [id, title] of futureExhibits) {
          await command('Page.navigate', { url: origin + '/?exhibit=' + id });
          await waitFor(`document.querySelector('.exhibit-view h1')?.textContent.startsWith(${JSON.stringify(title)}) &&
            document.querySelector('.future-exhibit-visual img')?.naturalWidth > 0`);
          assert.equal(await evaluate(`(() => {
            const art = document.querySelector('.future-exhibit-visual img');
            const box = art.getBoundingClientRect();
            return document.documentElement.scrollWidth <= innerWidth && box.left >= 0 && box.right <= innerWidth &&
              Math.abs(box.width / box.height - art.naturalWidth / art.naturalHeight) < .02;
          })()`), true, 'Exhibit layout at ' + width + ' px for ' + id);
          await command('Page.navigate', { url: origin + '/?view=timeline&stop=' + id });
          await waitFor(`location.search.endsWith('stop=${id}') && document.querySelector('.era-illustrated-future img')?.naturalWidth > 0`);
          assert.equal(await evaluate(`(() => {
            const scene = document.querySelector('.era-illustrated-future');
            const art = scene.querySelector('img');
            const image = art.getBoundingClientRect();
            const copy = scene.querySelector('.era-copy').getBoundingClientRect();
            const cta = scene.querySelector('.primary').getBoundingClientRect();
            const frame = scene.getBoundingClientRect();
            return document.documentElement.scrollWidth <= innerWidth &&
              cta.left >= frame.left && cta.right <= frame.right && cta.bottom <= frame.bottom &&
              (innerWidth > 1024 || (image.bottom <= copy.top &&
                Math.abs(image.width / image.height - art.naturalWidth / art.naturalHeight) < .02));
          })()`), true, 'Timeline layout at ' + width + ' px for ' + id);
        }
        if ([320, 768, 1366].includes(width)) await shotAt('future-timeline-' + width, '.era-scene');
      }
    }

    await command('Page.enable', {});
    await command('Network.enable', {});
    await command('Network.setCacheDisabled', { cacheDisabled: true });
    if (process.env.HORIZON_RESPONSIVE) {
      await command('Emulation.setEmulatedMedia', { features: [{ name:'prefers-reduced-motion', value:'reduce' }] });
      await verifyFutureLayout();
      console.log('PASS: all three illustrated exhibits and timeline stops at six widths.');
      return;
    }

    if (process.env.HORIZON_CORRECTIVE) {
      await correctiveReview(process.env.HORIZON_CORRECTIVE === 'baseline');
      return;
    }

    await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1050, mobile: false, deviceScaleFactor: 1 });
    await command('Emulation.setEmulatedMedia', { features: [{name:'prefers-color-scheme',value:'dark'}, {name:'prefers-reduced-motion',value:'reduce'}] });
    await command('Page.reload', {});
    await waitFor('document.querySelectorAll(".card").length === 14 && performance.getEntriesByType("resource").some(item=>item.name.includes("carina-gallery"))');
    await transfers('Cold homepage');
    await shot('01-homepage-dark');
    assert.equal(await evaluate('Boolean(document.querySelector("#surf .field-cover img"))'), false);
    assert.equal(await evaluate('Boolean(document.querySelector("#namib .field-cover img"))'), false);
    assert.match(await content('.theme-toggle'), /Thème clair/);
    await evaluate('document.querySelector(".theme-toggle").click()');
    assert.match(await content('.theme-toggle'), /Thème sombre/);
    await shot('23-homepage-light');
    await evaluate('document.querySelector(".theme-toggle").click()');
    await command('Emulation.setEmulatedMedia', { features: [{name:'prefers-color-scheme',value:'dark'}, {name:'prefers-reduced-motion',value:'no-preference'}] });
    await waitFor('matchMedia("(prefers-reduced-motion: no-preference)").matches');
    await evaluate(`document.querySelector('.entrance-pointer').dispatchEvent(new PointerEvent('pointermove', {bubbles:true,pointerType:'mouse',clientX:1200,clientY:300}))`);
    assert.notEqual(await evaluate('document.querySelector(".museum-entrance").style.getPropertyValue("--px")'), '');
    await shot('15-homepage-depth');
    if (['1', 'portal'].includes(process.env.HORIZON_MOTION_PREVIEW)) {
      await captureMotion('portal-motion', '.entrance-portal', `
        const svg = document.querySelector('.entrance-portal svg');
        svg.style.animationName = 'none';
        getComputedStyle(svg).animationName;
        svg.style.animationName = '';
      `, 700);
    }

    // The vortex crosses straight into the museum plan: a cinematic dive (skippable), then the six rooms.
    await evaluate('document.querySelector(".portal-entry").focus()');
    await press('Enter');
    await waitFor('document.documentElement.dataset.vortex === "full" && Boolean(document.querySelector(".vortex-skip"))');
    await click('.vortex-skip', 'Passer l’entrée');
    await waitFor('new URLSearchParams(location.search).get("view") === "map" && document.activeElement.id === "map-title" && !document.querySelector(".vortex-veil")');
    assert.equal(await evaluate('document.querySelectorAll(".floor-room").length'), 6);
    // Hover (or focus) a room: its projects appear without any click.
    await evaluate('document.querySelectorAll(".floor-room")[4].dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" }))');
    await waitFor('document.querySelector(".map-preview h2").textContent.includes("gardiens") && document.querySelectorAll(".map-preview .map-project").length === 2');
    await evaluate('history.back()');
    // Headless Chrome tears a finished view transition down on its next frame, so ask for one.
    await waitFor('new Promise(done => requestAnimationFrame(() => done(location.search === "" && document.querySelector(".museum-entrance").checkVisibility() && !document.documentElement.dataset.travel)))');
    await command('Emulation.setEmulatedMedia', { features: [{name:'prefers-color-scheme',value:'dark'}, {name:'prefers-reduced-motion',value:'reduce'}] });

    // The hero now scrolls into the journey ("Explorer librement"); the map stays one click away in the header.
    await click('.museum-bar nav a', 'Plan du musée');
    await waitFor('Boolean(document.querySelector(".museum-floor"))');
    assert.equal(await evaluate('document.querySelectorAll(".floor-room").length'), 6);
    await evaluate('document.querySelector(".floor-room:nth-of-type(5)").focus()');
    await press('Enter');
    await waitFor('new URLSearchParams(location.search).get("room")==="oceans"');
    await shot('02-museum-map-dark');
    await click('.map-preview a', 'Entrer dans la salle');
    await waitFor('Boolean(document.querySelector(".room-oceans"))');
    await shot('03-ocean-room');
    await evaluate('history.back()');
    await waitFor('document.querySelector(".floor-room[aria-current]")?.textContent.includes("gardiens")');
    await evaluate('history.forward()');
    await waitFor('Boolean(document.querySelector(".room-oceans"))');
    await evaluate('location.assign("/?room=exploration")');
    await waitFor('Boolean(document.querySelector(".room-exploration"))');
    await shot('04-space-room');
    await click('.room-feature a', 'Entrer dans l’exposition');
    await waitFor('Boolean(document.querySelector(".webb-surface img")?.naturalWidth)');
    assert.equal(await evaluate('new URLSearchParams(location.search).get("exhibit")'), 'webb');
    await shot('05-webb-entry');
    await evaluate('document.querySelectorAll(".webb-point")[2].focus()');
    await press(' ');
    await waitFor('document.querySelector("#webb-reading h3")?.textContent.includes("étoiles")');
    await shot('06-webb-annotation');
    await evaluate('document.querySelector(".exhibit-neighbours a:last-child").click()');
    await waitFor('new URLSearchParams(location.search).get("exhibit")==="dart" && Boolean(document.querySelector(".exhibit-view"))');
    await waitFor('Boolean(document.querySelector(".museum-art-dart img")?.naturalWidth)');
    await shot('07-exhibit-navigation');
    await evaluate('history.back()');
    await waitFor('new URLSearchParams(location.search).get("exhibit")==="webb" && Boolean(document.querySelector(".webb-surface"))');
    await command('Page.reload', {});
    await waitFor('Boolean(document.querySelector(".webb-surface img")?.naturalWidth)');
    assert.equal(await evaluate('new URLSearchParams(location.search).get("room")'), 'exploration');
    await waitFor('document.querySelector(".webb-point[aria-pressed=true]")?.textContent === "3"');
    await waitFor('performance.getEntriesByName(document.querySelector(".webb-surface img").currentSrc).length > 0');
    await transfers('Cold direct Webb exhibit');

    await click('.museum-bar nav a','Traversée');
    await waitFor('document.querySelector(".era-year")?.textContent === "2006"');
    await shot('08-timeline-2006');
    await evaluate('document.querySelector(".era-controls button:last-child").click()');
    await waitFor('document.querySelector(".era-year")?.textContent === "2015"');
    await evaluate('Array.from(document.querySelectorAll(".era-stops a")).find(link => link.href.includes("stop=webb")).click()');
    await waitFor('document.querySelector(".era-year")?.textContent === "2022"');
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".era-scene")).animationName'), 'none');
    await shot('09-timeline-webb');
    await evaluate('document.querySelector(".era-stops li:last-child a").click()');
    await waitFor('Boolean(document.querySelector(".era-fiction"))');
    await waitFor('Boolean(document.querySelector(".era-visual .museum-art-oceanguard img")?.naturalWidth)');
    await shot('10-timeline-2046');
    await command('Emulation.setEmulatedMedia', { features: [{name:'prefers-color-scheme',value:'dark'}, {name:'prefers-reduced-motion',value:'no-preference'}] });
    // The temporal clock's orbital ring turns slowly forever; wait only for finite animations.
    await evaluate('Promise.all(document.getAnimations().filter(animation => animation.effect?.getTiming().iterations !== Infinity).map(animation => animation.finished.catch(() => {})))');
    const idleFrames = await evaluate(`(${frameSample})(false)`);
    const activeFrames = [];
    for (const direction of ['backward', 'forward', 'backward']) {
      activeFrames.push(await evaluate(`(${frameSample})(true)`));
      await waitFor(`document.querySelector('.era-scene').dataset.direction === '${direction}'`);
    }
    assert.equal(await evaluate('document.querySelector(".era-scene").dataset.direction'), 'backward');
    // Chronosphere: an adjacent stop is a minor temporal jump (one short crossfade),
    // and the scene always settles back to rest with no running animation.
    assert.equal(await evaluate('document.querySelector(".era-scene").dataset.jump'), 'minor');
    await waitFor('document.querySelector(".era-scene").dataset.stage === "idle"');
    assert.equal(await evaluate('getComputedStyle(document.querySelector(".era-year")).animationName'), 'none');
    if (['1', 'timeline'].includes(process.env.HORIZON_MOTION_PREVIEW)) {
      await captureMotion('timeline-motion', '.era-scene', `document.querySelector('.era-controls button:last-child').click()`, 340);
    }

    await command('Emulation.setEmulatedMedia', { features: [{name:'prefers-color-scheme',value:'dark'}, {name:'prefers-reduced-motion',value:'reduce'}] });
    await waitFor('matchMedia("(prefers-reduced-motion: reduce)").matches');
    const reducedFrames = await evaluate(`(${frameSample})(true)`);
    console.log('Headless timeline cadence (ms):', JSON.stringify({ idle: idleFrames, active: activeFrames, reducedNavigation: reducedFrames }));
    for (const room of ['health','computing','sustainability','future']) {
      await command('Page.navigate', {url:origin+'/?room='+room});
      await waitFor(`location.search === '?room=${room}' && Boolean(document.querySelector('.room-interaction'))`);
      await waitFor('Boolean(document.querySelector(".room-feature .primary"))');
      const explanation = await content('.room-interaction [aria-live]');
      await evaluate('document.querySelector(".room-interaction button:last-child").click()');
      assert.notEqual(await content('.room-interaction [aria-live]'), explanation);
      await shot('room-'+room);
    }

    if (await evaluate('document.documentElement.dataset.theme !== "light"')) {
      await evaluate('document.querySelector(".theme-toggle").click()');
    }
    await waitFor('document.documentElement.dataset.theme === "light"');
    await click('.museum-bar nav a','Plan du musée');
    await waitFor('Boolean(document.querySelector(".museum-floor"))');
    await shot('11-map-light');
    await command('Emulation.setDeviceMetricsOverride', { width: 360, height: 840, mobile: true, deviceScaleFactor: 1 });
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
    await shot('12-map-mobile');
    assert.equal(await evaluate(`(() => {
      const header = document.querySelector('.museum-bar').getBoundingClientRect();
      const nav = document.querySelector('.museum-bar nav');
      return nav.getBoundingClientRect().width >= header.width - 1 &&
        [...nav.querySelectorAll('a')].every(link => {
          const bounds = link.getBoundingClientRect();
          return bounds.height >= 44 && bounds.width >= 44 && link.scrollWidth <= bounds.width + 1;
        });
    })()`), true);
    await evaluate('document.querySelector(".floor-room:nth-of-type(5)").click()');
    await waitFor('document.activeElement.matches(".map-preview") && document.querySelector(".map-preview h2").textContent.includes("gardiens")');
    await command('Page.navigate', { url: origin + '/?exhibit=webb' });
    await waitFor('Boolean(document.querySelector(".webb-surface img")?.naturalWidth)');
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
    await shot('13-webb-mobile');
    assert.equal(await evaluate('document.querySelectorAll(".exhibit-view .museum-breadcrumb a").length'), 1);

    await evaluate('document.querySelector(".brand").click()');
    await waitFor('Boolean(document.querySelector(".museum-entrance").checkVisibility())');
    await shot('25-homepage-mobile');
    await click('.museum-bar nav a', 'Traversée');
    await waitFor('document.querySelector(".era-year")?.textContent === "2006"');
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
    await shot('26-timeline-mobile');
    await evaluate('history.back()');
    await waitFor('document.querySelector(".museum-entrance").checkVisibility()');

    await evaluate('document.querySelector(".hero-actions button").click()');
    await waitFor('document.activeElement.id === "namib"');
    await evaluate('document.querySelector(".mission-choices button").click()');
    await evaluate('document.querySelector("#namib .mission-next").click()');
    await waitFor('Boolean(document.querySelector("#surf .field-cover img")?.naturalWidth)');
    assert.equal(await evaluate(`(() => {
      const visual = document.querySelector('#surf .field-cover');
      const link = visual.querySelector('figcaption a');
      return link.getBoundingClientRect().bottom <= visual.getBoundingClientRect().bottom;
    })()`), true);
    await shotAt('24-surf-credit-mobile','#surf');
    await click('#surf button', 'Utiliser l’observation fictive');
    await evaluate('document.querySelector("#surf .mission-next").click()');
    await waitFor('document.activeElement.id === "oceanguard"');
    await click('#oceanguard button','Ajouter la mesure récente');
    await waitFor('document.querySelector("#mission-progress").value === 3');
    const saved = await evaluate('localStorage.getItem("horizon2046-mission")');
    await click('.museum-bar nav a','Plan du musée');
    await waitFor('Boolean(document.querySelector(".museum-floor"))');
    await click('.map-preview a','Entrer dans la salle');
    await waitFor('Boolean(document.querySelector(".room-exploration"))');
    await evaluate('document.querySelector(".brand").click()');
    await waitFor('document.querySelector(".mission-navigation").checkVisibility()');
    assert.equal(await evaluate('localStorage.getItem("horizon2046-mission")'), saved);
    assert.equal(await evaluate('document.querySelector("#mission-progress").value'), 3);
    assert.match(await content('.museum-entry-links'), /Reprendre ma visite/);

    await click('.museum-bar nav a', 'Passeport');
    await waitFor('document.querySelector(".legacy-index").textContent.includes("3 / 4")');
    await shotAt('27-passport-incomplete-mobile', '.legacy-cover');
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
    await evaluate('document.querySelector(".legacy-actions a").click()');
    await waitFor('document.activeElement.id === "legacy-mission"');
    await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1050, mobile: false, deviceScaleFactor: 1 });
    await shotAt('28-passport-incomplete', '.legacy-cover');
    await evaluate('document.querySelector(".brand").click()');
    await waitFor('document.querySelector(".mission-navigation").checkVisibility()');
    await click('.mission-navigation button', 'Quitter le parcours guidé');
    await waitFor('!document.querySelector(".mission-navigation")');
    await click('.museum-bar nav a', 'Catalogue');
    await waitFor('document.querySelector("#collections").checkVisibility()');
    await evaluate(`(() => {
      const search = document.querySelector('#catalogue-search');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(search, 'nebuleuse');
      search.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await waitFor('document.querySelectorAll(".card").length === 1 && document.querySelector(".card h3").textContent.includes("Webb")');
    await evaluate('document.querySelector(".brand").click()');
    await waitFor('document.querySelector(".museum-entrance").checkVisibility()');
    await evaluate(`(() => {
      document.querySelectorAll('.scenario-buttons button')[1].click();
      document.querySelector('#spot').value = 'Biarritz';
      document.querySelector('#duration').value = '45';
      document.querySelector('#surf form').requestSubmit();
    })()`);
    await waitFor('document.querySelector("#namib .metrics").textContent.includes("47") && document.querySelector("#surf-log").textContent.includes("45 min")');
    assert.equal(await evaluate(`(async () => {
      let blob;
      const create = URL.createObjectURL;
      URL.createObjectURL = data => { blob = data; return create(data); };
      document.querySelector('.log-header button').click();
      URL.createObjectURL = create;
      return (await blob.text()).includes('"Biarritz"');
    })()`), true);
    await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1050, mobile: false, deviceScaleFactor: 1 });
    for (const [name, id] of [['16-namib-workshop', 'namib'], ['17-surf-notebook', 'surf']]) {
      await evaluate(`document.querySelector('#${id}').scrollIntoView({ behavior:'instant' })`);
      await waitFor(`Boolean(document.querySelector('#${id} .field-cover img')?.naturalWidth)`);
      await shotAt(name, '#' + id);
    }
    // The former "Maquette 3D" quick link is now the OceanGuard card of the future-labs chapter.
    await click('.lab-card a', 'Piloter OceanGuard ici');
    await waitFor('location.hash === "#maquette"');
    await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    await evaluate('document.querySelector(".coast-stage").scrollIntoView({block:"center",behavior:"instant"})');
    await waitFor('Boolean(document.querySelector("[aria-label*=Tourner]"))');
    await shotAt('18-coastal-scene','.coast-stage');
    await click('.coast-camera button','Gros plan sur la bouée');
    await shotAt('19-oceanguard-3d','.coast-stage');
    await evaluate('document.querySelector(".device-hotspot[aria-label=Batterie]").click()');
    assert.match(await content('.device-readout'), /% de charge/);
    await shotAt('20-oceanguard-inspection','.device-inspection');
    await evaluate('document.querySelector("[aria-label*=gauche]").click()');
    assert.equal(await evaluate(`(() => {
      const extension = document.querySelector('.coast-canvas canvas').getContext('webgl2').getExtension('WEBGL_lose_context');
      if (!extension) return false;
      extension.loseContext();
      return true;
    })()`), true);
    await waitFor('Boolean(document.querySelector(".ocean-map-marker"))');
    await shotAt('21-coast-fallback','.coast-stage');
    await evaluate('document.querySelector(".investigation-console button").click()');
    await waitFor('Boolean(document.querySelector("[value=observation]"))');
    assert.match(await content('.evidence-header'), /0 \/ /);
    await evaluate('document.querySelector(".investigation-evidence summary").click()');
    await waitFor('document.querySelector(".evidence-header span").textContent.startsWith("1 /")');
    await evaluate('document.querySelector("[value=observation]").click()');
    await evaluate('document.querySelector(".investigation-console form").requestSubmit()');
    await waitFor('Boolean(document.querySelector(".investigation-console .decision-feedback"))');
    await click('.investigation-console button', 'Poursuivre le dossier');
    await waitFor('Boolean(document.querySelector("[value=contexte]"))');
    await evaluate('document.querySelector("[value=contexte]").click()');
    await evaluate('document.querySelector(".investigation-console form").requestSubmit()');
    await waitFor('document.querySelector(".investigation-console h3")?.textContent === "Un atlas documenté"');
    await shotAt('22-investigation-dossier', '#enquete');
    assert.match(await content('.evidence-header'), /0 \/ /);
    await click('.museum-bar nav a', 'Passeport');
    await waitFor('document.querySelector(".legacy-index").textContent.includes("Terminée")');
    assert.match(await content('.legacy-index'), /3 \/ 4/);
    await evaluate('document.querySelector("#legacy-mission > button").click()');
    await waitFor('location.hash === "#oceanguard" && document.querySelector(".mission-navigation").checkVisibility()');
    await click('#oceanguard button', 'Continuer vers l’enquête');
    await waitFor('document.activeElement.id === "enquete"');
    await evaluate('document.querySelector(".investigation-console button").click()');
    await waitFor('Boolean(document.querySelector("[value=observation]"))');
    await evaluate('document.querySelector("[value=observation]").click(); document.querySelector(".investigation-console form").requestSubmit()');
    await waitFor('Boolean(document.querySelector(".investigation-console .decision-feedback"))');
    await click('.investigation-console button', 'Poursuivre le dossier');
    await waitFor('Boolean(document.querySelector("[value=contexte]"))');
    await evaluate('document.querySelector("[value=contexte]").click(); document.querySelector(".investigation-console form").requestSubmit()');
    await waitFor('document.querySelector("#mission-progress")?.value === 4');
    await click('.museum-bar nav a', 'Passeport');
    await waitFor('document.querySelector(".legacy-index").textContent.includes("4 / 4")');
    await command('Page.reload', {});
    await waitFor('document.querySelector(".legacy-index")?.textContent.includes("4 / 4") && document.querySelector(".legacy-seal strong")?.textContent.includes(" / 14")');
    await shotAt('29-passport-completed-light', '.legacy-cover');
    await evaluate('document.querySelector(".theme-toggle").click()');
    await shotAt('30-passport-completed-dark', '.legacy-cover');
    await shotAt('31-passport-completed-mission', '#legacy-mission');
    const pdf = await command('Page.printToPDF', { preferCSSPageSize: true, printBackground: false });
    assert.ok(pdf.result?.data);
    writeFileSync(join(screenshots, 'passport-sample.pdf'), Buffer.from(pdf.result.data, 'base64'));
    console.log('PASS: incomplete and completed passport, separate investigation results, evidence consultation and printable report.');

    console.log('PASS: standalone tour, catalogue, Namib, surf CSV, Three.js and WebGL fallback, standalone atlas.');

    const completedMission = await evaluate('localStorage.getItem("horizon2046-mission")');
    for (const [width, height, label, theme] of [[1440, 1100, 'desktop', 'dark'], [390, 900, 'mobile', 'light']]) {
      await command('Emulation.setDeviceMetricsOverride', { width, height, mobile: label === 'mobile', deviceScaleFactor: 1 });
      if (await evaluate('document.documentElement.dataset.theme') !== theme) await evaluate('document.querySelector(".theme-toggle").click()');
      for (const [id, title] of futureExhibits) {
        await command('Page.navigate', { url: origin + '/?exhibit=' + id });
        await waitFor(`document.querySelector('.exhibit-view h1')?.textContent.startsWith(${JSON.stringify(title)})`);
        assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
        assert.ok(await evaluate('document.querySelectorAll(".exhibit-sources a[href^=https]").length >= 2'));
        await waitFor('Boolean(document.querySelector(".future-exhibit-visual img")?.naturalWidth)');
        await shot('exhibit-' + id + '-' + label);
      }
    }
    await verifyFutureLayout();
    await command('Page.navigate', { url: origin + '/?exhibit=froid' });
    await waitFor('document.querySelector(".exhibit-view h1")?.textContent.startsWith("TerraPulse")');
    await command('Page.navigate', { url: origin + '/?exhibit=rivage' });
    await waitFor('location.search === "?exhibit=rivage" && document.querySelector(".exhibit-view h1")?.textContent.startsWith("OceanGuard")');
    assert.equal(await evaluate(`document.querySelectorAll('.exhibit-view a[href="/#oceanguard"], .exhibit-view a[href="/#enquete"]').length`), 2);
    await evaluate('history.back()');
    await waitFor('document.querySelector(".exhibit-view h1")?.textContent.startsWith("TerraPulse")');
    await evaluate('history.forward()');
    await waitFor('document.querySelector(".exhibit-view h1")?.textContent.startsWith("OceanGuard")');
    await command('Page.navigate', { url: origin + '/?view=timeline&stop=refuges' });
    await waitFor('document.querySelector(".museum-chapters [aria-current]")?.textContent.includes("2034")');
    assert.equal(await evaluate('document.querySelectorAll(".museum-chapters a").length'), 4);
    await click('.museum-bar nav a', 'Passeport');
    await waitFor('document.querySelector(".legacy-index")?.textContent.includes("4 / 4")');
    assert.equal(await evaluate('localStorage.getItem("horizon2046-mission")'), completedMission);
    for (const [, title] of futureExhibits) assert.ok((await content('.legacy-passport')).includes(title));


    const server = spawn(python, ['-B','-m','http.server','8896','--bind','127.0.0.1','--directory',join('frontend','dist')], { windowsHide:true,stdio:'ignore' });
    try {
      let available = false;
      for (let i=0;i<50&&!available;i++) {
        try { available=(await fetch('http://127.0.0.1:8896/')).ok; } catch {}
        if (!available) await new Promise(resolve=>setTimeout(resolve,100));
      }
      assert.ok(available);
      await command('Page.navigate',{url:'http://127.0.0.1:8896/?exhibit=webb'});
      await waitFor('location.port==="8896" && Boolean(document.querySelector(".museum-notice")) && document.querySelectorAll(".webb-point").length === 3');
      await evaluate('document.querySelectorAll(".webb-point")[1].click()');
      assert.equal(await content('#webb-reading h3'), 'Le bord de la cavité');
      await shot('14-webb-offline');
      await click('.museum-bar nav a', 'Passeport');
      await waitFor('document.querySelector(".legacy-seal strong")?.textContent === "1 / 14"');
      assert.match(await content('.legacy-index'), /0 \/ 4/);
      await evaluate(`localStorage.setItem('horizon2046-passport', JSON.stringify({ visited: ['refuges', 'froid', 'rivage'] }))`);
      await command('Page.reload', {});
      await waitFor('document.querySelector(".legacy-seal strong")?.textContent === "3 / 14"');
      assert.match(await content('.legacy-index'), /0 \/ 4/);
      for (const [, title] of futureExhibits) assert.ok((await content('.legacy-passport')).includes(title));
      for (const [id, title] of futureExhibits) {
        await command('Page.navigate', { url: 'http://127.0.0.1:8896/?exhibit=' + id });
        await waitFor(`Boolean(document.querySelector('.museum-notice')) && document.querySelector('.exhibit-view h1')?.textContent.startsWith(${JSON.stringify(title)})`);
      }


    } finally { server.kill(); }
    console.log('PASS: Chrome museum navigation, keyboard, reduced motion, direct links, refresh, Back/Forward, mission preservation, mobile and offline.');
  } finally {
    socket?.close();
    chrome.kill();
    backend.kill();
  }
}
const watchdog = setTimeout(() => process.exit(1), 260000);
run().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => clearTimeout(watchdog));
