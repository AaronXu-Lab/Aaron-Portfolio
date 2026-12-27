// 用法：npm run sync:figma             （24 小时内成功拉取过就跳过，不打开 Chrome）
//       npm run sync:figma -- --force  （忽略间隔，立即拉取）
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const file = new URL('../src/data/stats.json', import.meta.url);
// 上次成功拉取的时间只留在本机、不进仓库：stats.json 的 updatedAt 只在数值变化时更新，不能用来判断间隔。
const stamp = new URL('../node_modules/.cache/figma-sync.json', import.meta.url);
const INTERVAL_HOURS = 24;

/** 距上次成功拉取多少小时；没有记录、记录损坏或时间在未来时视为需要拉取。 */
async function hoursSinceCheck() {
  try {
    const hours = (Date.now() - Date.parse(JSON.parse(await readFile(stamp, 'utf8')).checkedAt)) / 3_600_000;
    return hours >= 0 ? hours : Infinity;
  } catch {
    return Infinity;
  }
}

function count(value) {
  const match = /^(\d+(?:,\d{3})*(?:\.\d+)?)(k?)$/i.exec(value);
  if (!match) throw new Error('无法识别统计值');
  const n = Number(match[1].replaceAll(',', '')) * (match[2] ? 1000 : 1);
  if (!Number.isSafeInteger(n) || n < 1) throw new Error('统计值异常');
  return n;
}

async function fetchStats(url) {
  // 无头模式可能返回 403。临时 Chrome 会话只等标题附近的统计行。
  const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--start-minimized'], timeout: 5000 });
  try {
    const page = await browser.newPage({ locale: 'en-US' });
    const deadline = Date.now() + 15000;
    const remaining = () => Math.max(1, deadline - Date.now());
    const response = await page.goto(url, { waitUntil: 'commit', timeout: remaining() });
    if (!response?.ok()) throw new Error('HTTP ' + response?.status());
    const main = page.getByRole('main');
    await main.getByRole('heading', { name: 'MasterGo Importer', exact: true }).waitFor({ timeout: remaining() });
    await main.getByRole('img', { name: /^[\d,.]+k? likes?$/i }).first().waitFor({ timeout: remaining() });
    const snapshot = await main.ariaSnapshot({ timeout: remaining() });
    const row = /heading "MasterGo Importer"[^\n]*\s+- text: Plugin[^\n]*\s+- img "([\d,.]+k?) likes?"[^\n]*(?:\s+- (?:text: •|img))*\s+- text: ([\d,.]+k?) users?\b/i.exec(snapshot);
    if (!row) throw new Error('插件统计行不完整');
    return { likes: count(row[1]), users: count(row[2]) };
  } finally {
    await browser.close();
  }
}

const elapsed = process.argv.includes('--force') ? Infinity : await hoursSinceCheck();
if (elapsed < INTERVAL_HOURS) {
  console.log(`Figma · ${elapsed.toFixed(1)} 小时前已拉取，${INTERVAL_HOURS} 小时内不再重复（需要立即拉取加 -- --force）`);
  process.exit();
}

try {
  const { figma } = JSON.parse(await readFile(file, 'utf8'));
  const latest = await fetchStats(figma.plugin);
  const data = JSON.parse(await readFile(file, 'utf8'));
  const changed = latest.likes !== data.figma.likes || latest.users !== data.figma.users;
  if (changed) {
    const updatedAt = new Date().toLocaleDateString('sv-SE');
    Object.assign(data.figma, latest, { updatedAt });
    await writeFile(file, JSON.stringify(data, null, 2) + '\n');
  }
  await mkdir(new URL('.', stamp), { recursive: true });
  await writeFile(stamp, JSON.stringify({ checkedAt: new Date().toISOString() }) + '\n');
  console.log(`Figma · ${latest.likes} likes · ${latest.users} users · ${changed ? '已更新' : '无变化'}`);
} catch (error) {
  console.error('Figma 同步失败，请按 AGENTS.md 用浏览器核对。', error.message);
  process.exitCode = 1;
}
