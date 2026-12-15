#!/usr/bin/env node
/**
 * Built splash homepage and shared 404. Run after `astro:build`.
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const indexPath = path.join(root, 'docs-site', 'index.html');
const notFoundPath = path.join(root, 'docs-site', '404.html');

if (!fs.existsSync(indexPath)) {
	console.error('assert-splash-page: missing docs-site/index.html (run astro:build first)');
	process.exit(1);
}

const html = fs.readFileSync(indexPath, 'utf8');

const required = [
	'splash-page',
	'splash-hero',
	'splash-hero__headline',
	'splash__code',
	'splash__prose',
	'splash-code-tabs',
	'role="tablist"',
	'Guard every deploy with health checks and rollback.',
	'Label a service, then gate CI',
	'How it works',
	'Built-in dashboard',
	'Gate CI on rollouts',
	'Migrating from Watchtower',
	'Keep it on your private network',
	'ai.logfox.castellan.autoupdate',
	'castellan watch',
	'docker-compose.yml',
	'Beta',
	'MIT',
	'Compose-native',
	'/getting-started/',
	'/dashboard/',
	'/cli/',
	'/watchtower/',
	'/security/',
	'https://github.com/logfoxai/castellan',
	'<title>Castellan — safe docker-compose deploys with health checks and rollback</title>',
	'property="og:image" content="https://castellan.logfox.ai/og.png"',
	'name="twitter:image" content="https://castellan.logfox.ai/og.png"',
	'/screenshot.png',
];

const missing = required.filter((needle) => !html.includes(needle));
if (missing.length > 0) {
	console.error('assert-splash-page: index.html is missing expected splash content:');
	for (const item of missing) {
		console.error(`  - ${item}`);
	}
	process.exit(1);
}

const forbiddenOnHome = [
	'not-found-hero',
	'Page not found',
	'splash-flow',
	'splash-hero__eyebrow',
	'splash-hero__accent',
];
for (const needle of forbiddenOnHome) {
	if (html.includes(needle)) {
		console.error(`assert-splash-page: index.html must not include: ${needle}`);
		process.exit(1);
	}
}

if (!fs.existsSync(notFoundPath)) {
	console.error('assert-splash-page: missing docs-site/404.html');
	process.exit(1);
}

const notFound = fs.readFileSync(notFoundPath, 'utf8');
const notFoundRequired = [
	'not-found-hero',
	'Page not found',
	'That URL isn’t part of the castellan docs.',
	'href="/getting-started/"',
];
for (const needle of notFoundRequired) {
	if (!notFound.includes(needle)) {
		console.error(`assert-splash-page: 404.html missing expected content: ${needle}`);
		process.exit(1);
	}
}

const forbiddenOn404 = [
	'splash-flow',
	'splash-hero__eyebrow',
	'Gate CI on rollouts',
	'Built-in dashboard',
	'Guard every deploy',
];
for (const needle of forbiddenOn404) {
	if (notFound.includes(needle)) {
		console.error(`assert-splash-page: 404.html must not include homepage content: ${needle}`);
		process.exit(1);
	}
}

const ogPng = path.join(root, 'docs-site', 'og.png');
if (!fs.existsSync(ogPng)) {
	console.error('assert-splash-page: missing docs-site/og.png (copy publicDir assets/og.png)');
	process.exit(1);
}

console.log('assert-splash-page: ok');
