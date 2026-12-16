import React from 'react';
import ReactDOM from 'react-dom/client';
import {App} from './App.js';
import '@logfox/oss-docs/tokens.css';
import '@logfox/oss-docs/theme-select';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>,
);
