import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/global.css';
// v2.27 视觉体系主题层：排在 global.css 之后，靠层叠覆盖；删掉这一行即整体回滚
import './styles/theme-v227.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
