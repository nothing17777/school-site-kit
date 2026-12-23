// Prints the numbers quoted in the README: page weight, build time and load time on a slow phone.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { serve } from './serve.ts';

const median = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} kB`;

const times = Array.from({ length: 5 }, () => {
  const start = performance.now();
  execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', 'src/build.ts', '--out', '.shots/measure', '--date', '2027-01-12']);
  return performance.now() - start;
});
console.log(`Build, whole command (median of 5): ${median(times).toFixed(0)} ms`);

const server = serve('.shots/measure', 4182);
const browser = await chromium.launch();
console.log('\nFirst visit, without the offline copy (bytes as files; gzip is what most hosts send):');
for (const path of ['index.html', 'calendar.html', 'lunch.html', 'today.html']) {
  const context = await browser.newContext({ viewport: { width: 375, height: 740 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  const bodies: Promise<Buffer>[] = [];
  page.on('response', (r) => r.ok() && bodies.push(r.body()));
  // 400 kbit/s, 400 ms round trip and a processor 4 times slower than this one.
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 50_000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(`http://127.0.0.1:4182/${path}`, { waitUntil: 'networkidle' });
  const [paint, load] = await page.evaluate(() => [
    performance.getEntriesByName('first-contentful-paint')[0].startTime,
    (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).loadEventEnd,
  ]);
  const files = await Promise.all(bodies);
  const total = files.reduce((sum, b) => sum + b.length, 0);
  const zipped = files.reduce((sum, b) => sum + gzipSync(b).length, 0);
  console.log(`  ${path}: ${files.length} requests, ${kb(total)} (${kb(zipped)} gzip), first paint ${(paint / 1000).toFixed(1)} s, loaded ${(load / 1000).toFixed(1)} s`);
  await context.close();
}
await browser.close();
server.close();

const saved: string[] = JSON.parse(/const FILES=(\[.*?\]);/.exec(readFileSync('.shots/measure/sw.js', 'utf8'))![1]);
const offline = saved.map((f) => join('.shots/measure', f)).filter((f) => statSync(f).isFile()).map((f) => readFileSync(f));
console.log(`\nOffline copy saved after the first visit: ${offline.length} files, ${kb(offline.reduce((s, b) => s + b.length, 0))} (${kb(offline.reduce((s, b) => s + gzipSync(b).length, 0))} gzip)`);
