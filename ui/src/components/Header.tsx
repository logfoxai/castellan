import {ThemeToggle} from './ThemeToggle.js';

export function Header(): JSX.Element {

    return (
        <header className="header">
            <div className="container header-content">
                <div className="header-lockup" aria-label="Castellan">
                    <img src="/assets/castellan-lockup-light.svg" alt="" className="header-logo logo-light" />
                    <img src="/assets/castellan-lockup-dark.svg" alt="" className="header-logo logo-dark" />
                </div>
                <ThemeToggle />
            </div>
        </header>
    );

}
