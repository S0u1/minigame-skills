import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { build, preview } from 'vite';

// 先用熟练策略证明能得分，再停手，让泡泡自然漏掉并进入结算。
const TARGET_SCORE = 5;
const POLL_MS = 30;
const PREVIEW_HOST = '127.0.0.1';

function positiveInteger(value, option) {
  const number = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(number) || number < 1) {
    throw new Error(`--${option} 必须是正整数`);
  }
  return number;
}

async function playRound(page, url, directory, report) {
  async function capture(name) {
    const path = join(directory, name + '.png');
    await page.screenshot({ path });
    report.screenshots.push(path);
  }

  async function readState() {
    const state = await page.evaluate(() => {
      const { left, top } = document.querySelector('#screen').getBoundingClientRect();
      return { ...window.__GAME_TEST__.snapshot(), left, top };
    });
    report.phase = state.phase;
    report.finalScore = state.score;
    return state;
  }

  await page.goto(url);
  await page.waitForFunction(() => typeof window.__GAME_TEST__?.snapshot === 'function');
  let state = await readState();
  if (state.phase !== 'start' || !state.startButton) throw new Error('未找到可点击的开始按钮');
  await capture('start');
  await page.touchscreen.tap(state.left + state.startButton.x, state.top + state.startButton.y);

  let capturedMidgame = false;
  const viewport = page.viewportSize();
  while (true) {
    state = await readState();
    if (state.phase === 'over') {
      report.completedRound = report.enteredGame;
      await capture('end');
      if (!report.completedRound || state.score < TARGET_SCORE || !capturedMidgame) {
        throw new Error(`本局未完成主动试玩目标，需要至少 ${TARGET_SCORE} 分和过程截图`);
      }
      return;
    }
    if (state.phase === 'play') {
      report.enteredGame = true;
      if (state.score < TARGET_SCORE) {
        const target = state.bubbles
          .map(bubble => ({ ...bubble, x: state.left + bubble.x, y: state.top + bubble.y }))
          .filter(bubble => bubble.x >= 0 && bubble.x < viewport.width && bubble.y >= 0 && bubble.y < viewport.height)
          .sort((a, b) => a.secondsUntilMiss - b.secondsUntilMiss)[0];
        if (target && state.score > 0 && !capturedMidgame) {
          await capture('midgame');
          capturedMidgame = true;
        } else if (target) {
          await page.touchscreen.tap(target.x, target.y);
        }
      }
    }
    await delay(POLL_MS);
  }
}

async function main() {
  const root = 'artifacts/playtest';
  await mkdir(root, { recursive: true });
  const directory = await mkdtemp(join(root, 'run-'));
  const report = {
    enteredGame: false,
    completedRound: false,
    phase: null,
    finalScore: null,
    consoleErrors: [],
    pageErrors: [],
    failedLoads: [],
    screenshots: [],
    timedOut: false,
    failure: null,
  };
  let server;
  let browser;
  let deadline;
  try {
    const { values } = parseArgs({
      options: {
        width: { type: 'string', default: '390' },
        height: { type: 'string', default: '844' },
        'timeout-ms': { type: 'string', default: '20000' },
      },
    });
    const viewport = {
      width: positiveInteger(values.width, 'width'),
      height: positiveInteger(values.height, 'height'),
    };
    const timeout = positiveInteger(values['timeout-ms'], 'timeout-ms');
    await build({ mode: 'web', logLevel: 'silent' });
    server = await preview({ mode: 'web', logLevel: 'silent', preview: { host: PREVIEW_HOST, port: 0 } });
    const { port } = server.httpServer.address();
    browser = await chromium.launch(process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH }
      : { channel: 'chrome' });
    const page = await browser.newPage({ viewport, isMobile: true, hasTouch: true });
    page.on('console', message => {
      if (message.type() === 'error') report.consoleErrors.push(message.text());
    });
    page.on('pageerror', error => report.pageErrors.push(error.message));
    page.on('crash', () => report.pageErrors.push('页面崩溃'));
    page.on('requestfailed', request => {
      report.failedLoads.push({ url: request.url(), error: request.failure()?.errorText });
    });
    page.on('response', response => {
      if (response.status() >= 400) report.failedLoads.push({ url: response.url(), status: response.status() });
    });

    // 整局共用时限，覆盖打开页面、读取状态、等待结算和截图。
    const expired = new Promise((_, reject) => {
      deadline = setTimeout(() => {
        report.timedOut = true;
        reject(new Error(`浏览器试玩超过 ${timeout} 毫秒`));
      }, timeout);
    });
    page.setDefaultTimeout(0);
    await Promise.race([playRound(page, `http://${PREVIEW_HOST}:${port}/`, directory, report), expired]);
  } catch (error) {
    report.failure = error.message;
  } finally {
    clearTimeout(deadline);
    // 先关闭浏览器，释放它与预览服务之间的连接。
    try {
      await browser?.close();
    } finally {
      await server?.close();
    }
  }

  const json = JSON.stringify(report, null, 2) + '\n';
  await writeFile(join(directory, 'report.json'), json);
  process.stdout.write(json);
  if (report.failure || !report.completedRound || report.consoleErrors.length || report.pageErrors.length || report.failedLoads.length) {
    process.exitCode = 1;
  }
}

await main();
