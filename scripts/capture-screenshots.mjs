import {spawn} from 'child_process';
import {setTimeout as sleep} from 'timers/promises';
import path from 'path';
import {fileURLToPath} from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const assetsDir = path.join(root, 'site', 'assets');
const port = Number(process.env.PORT ?? 3333);
const baseUrl = `http://127.0.0.1:${port}`;

async function startMockServer() {
    const child = spawn('node', ['scripts/mock-dashboard.mjs'], {
        cwd: root,
        env: {...process.env, PORT: String(port)},
        stdio: ['ignore', 'pipe', 'pipe'],
    });

    await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Mock server did not start')), 10000);
        child.stdout.on('data', (chunk) => {
            if (chunk.toString().includes('Mock dashboard at')) {
                clearTimeout(timeout);
                resolve(undefined);
            }
        });
        child.stderr.on('data', (chunk) => process.stderr.write(chunk));
        child.on('error', reject);
    });

    return child;
}

async function capture() {
    const {chromium} = await import('playwright');

    const browser = await chromium.launch();
    const context = await browser.newContext({
        viewport: {width: 1440, height: 820},
        deviceScaleFactor: 2,
    });
    const page = await context.newPage();

    const shots = [
        {file: 'screenshot.png', theme: 'dark'},
        {file: 'screenshot-light.png', theme: 'light'},
    ];

    for (const shot of shots) {
        await page.goto(`${baseUrl}/`, {waitUntil: 'networkidle'});
        await page.evaluate((theme) => localStorage.setItem('logfox-theme', theme), shot.theme);
        await page.reload({waitUntil: 'networkidle'});
        await sleep(600);

        // README hero: header + service/history row only — not the full docker panel.
        await page.evaluate(() => {
            document.querySelector('.docker-panel')?.remove();
        });
        await sleep(200);
        await page.screenshot({
            path: path.join(assetsDir, shot.file),
            fullPage: false,
        });
        console.log(`Saved ${shot.file}`);
    }

    await context.close();
    await browser.close();
}

const server = await startMockServer();
try {
    await capture();
} finally {
    server.kill('SIGTERM');
}
