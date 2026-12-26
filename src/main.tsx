// у застосунку (Capacitor) — тепла дитяча палітра на всіх екранах
if ('Capacitor' in window) document.documentElement.classList.add('app');
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './fonts.css';
import './index.css';
import { installErrorCapture, startAnalytics } from './analytics';

installErrorCapture();
startAnalytics();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
