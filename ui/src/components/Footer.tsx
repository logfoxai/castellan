import logfoxTailDark from '@logfox/oss-docs/assets/logfox-tail-dark.png';
import logfoxTailLight from '@logfox/oss-docs/assets/logfox-tail-light.png';
import logfoxWordmarkDark from '@logfox/oss-docs/assets/logfox-wordmark-dark.png';
import logfoxWordmarkLight from '@logfox/oss-docs/assets/logfox-wordmark-light.png';

const REPO_URL = 'https://github.com/logfoxai/castellan';

const LINKS = [
    {label: 'Docs', href: 'https://castellan.logfox.ai'},
    {label: 'GitHub', href: REPO_URL},
    {label: 'Report an issue', href: `${REPO_URL}/issues`},
    {label: 'Discord', href: 'https://discord.gg/2wyYnBDhWQ'},
    {label: 'MIT', href: `${REPO_URL}/blob/main/LICENSE`},
];

export function Footer(): JSX.Element {
    return (
        <footer className="footer">
            <div className="container footer-content">
                <a href="https://logfox.ai" className="footer-maintainer" rel="noopener noreferrer" aria-label="Maintained by Logfox">
                    Maintained by
                    <span className="footer-logfox" aria-hidden="true">
                        <img className="logfox-tail logfox-tail--light" src={logfoxTailLight} alt="" width="60" height="70" />
                        <img className="logfox-tail logfox-tail--dark" src={logfoxTailDark} alt="" width="60" height="70" />
                        <img className="footer-wordmark logo-light" src={logfoxWordmarkLight} alt="" width="174" height="64" />
                        <img className="footer-wordmark logo-dark" src={logfoxWordmarkDark} alt="" width="174" height="64" />
                    </span>
                </a>
                <nav className="footer-nav" aria-label="Castellan">
                    {LINKS.map(({label, href}) => (
                        <a key={label} href={href} rel="noopener noreferrer">{label}</a>
                    ))}
                </nav>
            </div>
        </footer>
    );
}
