import {useState} from 'react';

type Theme = 'light' | 'dark';

const STORAGE_KEY = 'logfox-theme';

const SUN_PATH =
    'M5 12a1 1 0 0 0-1-1H3a1 1 0 0 0 0 2h1a1 1 0 0 0 1-1Zm.64 5-.71.71a1 1 0 0 0 0 1.41 1 1 0 0 0 1.41 0l.71-.71A1 1 0 0 0 5.64 17ZM12 5a1 1 0 0 0 1-1V3a1 1 0 0 0-2 0v1a1 1 0 0 0 1 1Zm5.66 2.34a1 1 0 0 0 .7-.29l.71-.71a1 1 0 1 0-1.41-1.41l-.66.71a1 1 0 0 0 0 1.41 1 1 0 0 0 .66.29Zm-12-.29a1 1 0 0 0 1.41 0 1 1 0 0 0 0-1.41l-.71-.71a1.004 1.004 0 1 0-1.43 1.41l.73.71ZM21 11h-1a1 1 0 0 0 0 2h1a1 1 0 0 0 0-2Zm-2.64 6A1 1 0 0 0 17 18.36l.71.71a1 1 0 0 0 1.41 0 1 1 0 0 0 0-1.41l-.76-.66ZM12 6.5a5.5 5.5 0 1 0 5.5 5.5A5.51 5.51 0 0 0 12 6.5Zm0 9a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Zm0 3.5a1 1 0 0 0-1 1v1a1 1 0 0 0 2 0v-1a1 1 0 0 0-1-1Z';
const MOON_PATH =
    'M21.64 13a1 1 0 0 0-1.05-.14 8.049 8.049 0 0 1-3.37.73 8.15 8.15 0 0 1-8.14-8.1 8.59 8.59 0 0 1 .25-2A1 1 0 0 0 8 2.36a10.14 10.14 0 1 0 14 11.69 1 1 0 0 0-.36-1.05Zm-9.5 6.69A8.14 8.14 0 0 1 7.08 5.22v.27a10.15 10.15 0 0 0 10.14 10.14 9.784 9.784 0 0 0 2.1-.22 8.11 8.11 0 0 1-7.18 4.32v-.04Z';

function currentTheme(): Theme {

    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';

}

export function ThemeToggle(): JSX.Element {

    const [theme, setTheme] = useState(currentTheme);
    const dark = theme === 'dark';

    const toggle = (): void => {

        const next: Theme = dark ? 'light' : 'dark';
        const commit = (): void => {

            document.documentElement.dataset.theme = next;
            localStorage.setItem(STORAGE_KEY, next);
            setTheme(next);

        };

        if (typeof document.startViewTransition === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {

            document.startViewTransition(commit);
            return;

        }
        commit();

    };

    return (
        <button
            type="button"
            className={`theme-toggle${dark ? ' is-dark' : ''}`}
            aria-label="Toggle color theme"
            aria-pressed={dark}
            title={`Theme: ${dark ? 'Dark' : 'Light'}. Click to toggle.`}
            onClick={toggle}
        >
            <span className="theme-toggle-segment" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d={SUN_PATH} /></svg>
            </span>
            <span className="theme-toggle-segment" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d={MOON_PATH} /></svg>
            </span>
            <span className="theme-toggle-thumb" aria-hidden="true" />
        </button>
    );

}
