import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/global.css';
// v2.27 视觉体系主题层：排在 global.css 之后，靠层叠覆盖；删掉这一行即整体回滚
import './styles/theme-v227.css';
// v2.28 设计 Token 层：只定义变量，删掉本行与下一行即可整体回滚
import './styles/tokens.css';
// v2.28 视觉语法层：按钮/弹窗/榜文/通知/驿道的统一规则
import './styles/grammar-v228.css';
// v2.29 资源接线层：结局页卷轴/弹窗印鉴/真宣纸纹底/灵坊全景；删掉本行即回滚 v2.28
import './styles/grammar-v229.css';
// v2.32 界面动效层：资源弹跳/开炉光效/运单移动/阿墨表情/坊内视图/事件图标/月末场景；
// 删掉本行即回滚 v2.31（文字、数字、明细、按钮不受影响）
import './styles/anim-v232.css';
// v2.35 视觉语法层：月末水墨图标 / 求购卡买家画像 / 静修挂起提示；删掉本行即回滚 v2.34
import './styles/grammar-v235.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
