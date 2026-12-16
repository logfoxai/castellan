import logfoxTailDark from '@logfox/oss-docs/assets/logfox-tail-dark.png';
import logfoxTailLight from '@logfox/oss-docs/assets/logfox-tail-light.png';
import {useTheme} from '../hooks/useTheme.js';

export function Header(): JSX.Element {
    const {theme, setTheme} = useTheme();

    return (
        <header className="header">
            <div className="container header-content">
                <div className="header-brand">
                    <div className="header-lockup" aria-label="Castellan">
                        <img src="/assets/castellan-lockup-light.svg" alt="" className="header-logo logo-light" />
                        <img src="/assets/castellan-lockup-dark.svg" alt="" className="header-logo logo-dark" />
                    </div>
                    <span className="header-divider" aria-hidden="true" />
                    <a href="https://logfox.ai" className="header-logfox" rel="noopener noreferrer" aria-label="Logfox">
                        <img className="logfox-tail logfox-tail--light" src={logfoxTailLight} alt="" width="60" height="70" />
                        <img className="logfox-tail logfox-tail--dark" src={logfoxTailDark} alt="" width="60" height="70" />
                    </a>
                </div>
                <div className="header-controls">
                    <select
                        className="theme-select"
                        value={theme}
                        aria-label="Color theme"
                        title="Color theme"
                        onChange={(event) => setTheme(event.target.value as 'light' | 'dark' | 'system')}
                    >
                        <option value="system">System</option>
                        <option value="light">Light</option>
                        <option value="dark">Dark</option>
                    </select>
                </div>
            </div>
        </header>
    );
}
