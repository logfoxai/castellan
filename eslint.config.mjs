import logfox from '@logfox/eslint-config';

export default [
    ...logfox,
    {
        ignores: ['ui/dist/**', 'docs-site/**', '.astro/**'],
    },
];
