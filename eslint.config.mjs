import logfox from '@logfox/eslint-config';

export default [
    ...logfox,
    {
        ignores: ['ui/dist/**', 'site/docs-site/**', 'site/.astro/**'],
    },
];
