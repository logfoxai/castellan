import {defineConfig} from 'astro/config';
import ossDocs from '@logfox/oss-docs';

export default defineConfig(
	ossDocs({
		name: 'castellan',
		site: 'https://castellan.logfox.ai',
		repo: 'logfoxai/castellan',
		description:
			'Lightweight deployment control for docker-compose. Registry polling, rolling deploys, health verification, rollback, and an optional dashboard.',
		ogImageAlt: 'Castellan — safe docker-compose deploys with health checks and rollback',
		search: {
			lead: 'Search guides, configuration, the CLI, and more.',
			suggestions: ['compose', 'rollback', 'dashboard', 'watchtower', 'cli'],
		},
		sidebar: [
			{
				label: 'Introduction',
				items: [
					{label: 'Getting started', slug: 'getting-started'},
					{label: 'Label discovery', slug: 'label-discovery'},
					{label: 'Tags and versions', slug: 'tags-and-versions'},
					{label: 'Operating modes', slug: 'operating-modes'},
				],
			},
			{
				label: 'Setup',
				items: [
					{label: 'Configuration', slug: 'configuration'},
					{label: 'Supported registries', slug: 'registries'},
					{label: 'Migrating from Watchtower', slug: 'watchtower'},
				],
			},
			{
				label: 'Operations',
				items: [
					{label: 'Dashboard', slug: 'dashboard'},
					{label: 'Castellan CLI', slug: 'cli'},
					{label: 'API', slug: 'api'},
					{label: 'Security', slug: 'security'},
				],
			},
			{
				label: 'Project',
				items: [
					{label: 'Comparisons', slug: 'comparisons'},
					{label: 'Roadmap', slug: 'roadmap'},
				],
			},
		],
	}),
);
