import type {DetailedHTMLProps, HTMLAttributes} from 'react';

declare global {
    namespace JSX {
        interface IntrinsicElements {
            'logfox-theme-select': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>;
        }
    }
}
