import { useState } from 'react';
import { AssetImage } from './AssetImage';
import { getBgmEnabled, getSfxEnabled, setBgmEnabled, setSfxEnabled } from '../engine/audio';
import { setPref, usePref } from '../utils/prefs';
import { saveDir, openSaveFolder, saveAvailable } from '../engine/saveStore';

type Verbosity = 'more' | 'normal' | 'less';
const LABEL: Record<Verbosity, string> = { more: '阿墨话多', normal: '正常', less: '阿墨话少' };

export function SettingsPage({ onBack, onLore, onHome, onQuit }: {
  onBack: () => void; onLore: () => void; onHome: () => void; onQuit: () => void;
}) {
  const [verbosity, setVerbosity] = useState<Verbosity>(() => {
    try {
      const v = localStorage.getItem('sanxiu_verbosity') as Verbosity | null;
      return v && LABEL[v] ? v : 'normal';
    } catch { return 'normal'; }
  });
  // v2.32 V32-20：七类界面动效统一开关（走 prefs 缓存，改完各处即时生效）
  const anim = usePref('sanxiu_anim');
  const [dock, setDock] = useState(() => {
    try { return localStorage.getItem('sanxiu_dock') !== 'off'; } catch { return true; }
  });
  const [bgmOn, setBgmOn] = useState(getBgmEnabled);
  const [sfxOn, setSfxOn] = useState(getSfxEnabled);
  // v2.27：视觉开关，改完立即生效（不走「切页才生效」的旧约定）
  const motionOn = usePref('sanxiu_motion');
  const paperOn = usePref('sanxiu_paper');
  // v2.28：即时通知条开关（默认开）
  const noticeOn = usePref('sanxiu_notice');

  const icon = (name: string, alt: string) =>
    <AssetImage name={name} className="setting-icon" alt={alt} />;

  return (
    <section className="page">
      <h2>设置</h2>
      <p className="muted">设置只存浏览器本地，不写入核心存档。</p>
      <div className="section-head">
        <h3>{icon('setting_voice.png', '话量')} 阿墨话量</h3>
        <select
          value={verbosity}
          onChange={e => {
            const v = e.target.value as Verbosity;
            setVerbosity(v);
            try { localStorage.setItem('sanxiu_verbosity', v); } catch { /* 忽略 */ }
          }}
        >
          {(['more', 'normal', 'less'] as Verbosity[]).map(v => (
            <option key={v} value={v}>{LABEL[v]}</option>
          ))}
        </select>
      </div>
      <div className="section-head">
        <h3>{icon('setting_anim.png', '动画')} 界面动效</h3>
        <label className="muted">
          <input
            type="checkbox"
            data-testid="settings-anim"
            checked={anim}
            onChange={e => setPref('sanxiu_anim', e.target.checked)}
          />
          资源弹跳 / 炉火与投料 / 开炉光效 / 运单移动 / 阿墨表情 / 坊内视图 / 事件图标 / 月末场景<br />
          <span className="muted">炼丹台：点亮炉火、投料飞入（需点药材，一键配料不走飞入）、按品质分级的开炉光效、绝品微震、丹药旋转入场。<br />
            小屏（≤900px）或系统开启「减少动态效果」也会停动画；关闭后炉火改为静态图示，文字与数字一律保留。</span>
        </label>
      </div>
      <div className="section-head">
        <h3>{icon('setting_dock.png', '浮窗')} 运单浮窗</h3>
        <label className="muted">
          <input
            type="checkbox"
            checked={dock}
            onChange={e => {
              const v = e.target.checked;
              setDock(v);
              try { localStorage.setItem('sanxiu_dock', v ? 'on' : 'off'); } catch { /* 忽略 */ }
            }}
          />
          运货时在窗口左侧显示运单浮窗（动画进度/急报/送达提示）
        </label>
      </div>
      {/* v2.27 CR-31：场景视差（同时控制转场与数值滚动） */}
      <div className="section-head">
        <h3>{icon('setting_anim.png', '场景视差')} 场景视差与动效</h3>
        <label className="muted">
          <input
            type="checkbox"
            data-testid="settings-motion"
            checked={motionOn}
            onChange={e => setPref('sanxiu_motion', e.target.checked)}
          />
          背景随滚动轻微位移、列表错峰入场、结算数字滚动（关闭则全部静止）
        </label>
      </div>
      {/* v2.27 CR-29：宣纸纹理层 */}
      <div className="section-head">
        <h3>{icon('setting_lore.png', '宣纸纹理')} 宣纸纹理</h3>
        <label className="muted">
          <input
            type="checkbox"
            data-testid="settings-paper"
            checked={paperOn}
            onChange={e => setPref('sanxiu_paper', e.target.checked)}
          />
          纸面叠加纤维纹理（4K 屏若出现摩尔纹可关闭）
        </label>
      </div>
      {/* v2.28：深墨通知条 */}
      <div className="section-head">
        <h3>{icon('setting_lore.png', '通知')} 即时通知条</h3>
        <label className="muted">
          <input
            type="checkbox"
            data-testid="settings-notice"
            checked={noticeOn}
            onChange={e => setPref('sanxiu_notice', e.target.checked)}
          />
          急报与关键播报在常驻栏下方显示深墨通知条（关闭后仅书童气泡保留）
        </label>
      </div>
      {/* v2.14 CR-10：背景音乐 / 效果音开关 */}
      <div className="section-head">
        <h3>{icon('setting_voice.png', '背景音乐')} 背景音乐</h3>
        <label className="muted">
          <input
            type="checkbox"
            data-testid="settings-bgm"
            checked={bgmOn}
            onChange={e => { const v = e.target.checked; setBgmOn(v); setBgmEnabled(v); }}
          />
          播放分段背景音乐（首页 / 玄圃玉小世界 / 其他页面）
        </label>
      </div>
      <div className="section-head">
        <h3>{icon('setting_anim.png', '效果音')} 效果音</h3>
        <label className="muted">
          <input
            type="checkbox"
            data-testid="settings-sfx"
            checked={sfxOn}
            onChange={e => { const v = e.target.checked; setSfxOn(v); setSfxEnabled(v); }}
          />
          播放按钮点击、开炉、采收、结算、运单抵达音效
        </label>
      </div>
      {/* v2.20 CR-08：回到主界面 / 退出游戏（退出前自动存档） */}
      {/* v2.38 V38-15：存档位置与打开目录入口 */}
      <div className="section-head" data-testid="settings-save-section">
        <h3>{icon('setting_dock.png', '存档位置')} 存档位置</h3>
        <label className="muted">
          {saveAvailable() ? (
            <>
              <span data-testid="settings-save-path">{saveDir()}</span><br />
              <span className="muted">加密文件，复制 .sav 文件即备份或搬到同版本其他安装；存档不含机器与账号绑定。</span>
              <button className="small ghost" style={{ marginTop: 6 }} data-testid="settings-open-save-dir"
                onClick={openSaveFolder}>打开存档文件夹</button>
            </>
          ) : (
            <span>浏览器预览：存档仍在浏览器本地；打开文件夹与加密文件仅在打包版可用。</span>
          )}
        </label>
      </div>
      <div className="section-head">
        <h3>{icon('setting_dock.png', '主界面')} 主界面与退出</h3>
        <button className="small" data-testid="settings-home" onClick={onHome}>回到主界面</button>
        <button className="small ghost" data-testid="settings-quit" onClick={onQuit}>退出游戏</button>
      </div>
      <div className="section-head">
        <h3>{icon('setting_lore.png', '世界观')} 世界观</h3>
        <button className="small ghost" data-testid="settings-lore" onClick={onLore}>阅读《玄圃玉》设定</button>
      </div>
      <button onClick={onBack}>返回玄圃玉</button>
    </section>
  );
}
