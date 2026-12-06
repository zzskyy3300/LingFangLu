import { AssetImage } from './AssetImage';
import { navIconName } from '../engine/assetNames';

interface Props {
  page: string;
  hubTab: string;
  shipmentCount: number;
  onNavigate: (page: string) => void;
  onHubTab: (tab: string) => void;
}

const HUB_TABS = [
  { id: 'customer', label: '客卷' },
  { id: 'goods', label: '货卷' },
  { id: 'karma', label: '因果卷' },
  { id: 'alchemy', label: '丹卷' }
];

/** v2.13：玄圃玉小世界组内的子项（丹方录、药材园、灵仆在此组内）
 *  v2.19 CR-01：功德堂归入本组，置于灵仆之后
 *  v2.37 V37-04：炼丹台独立入口，置于药材园之后（原只能从「丹卷」tab 的按钮进入）
 *  v2.37 V37-05：库房独立入口，置于炼丹台之后（指向既有 inventory 页「货卷 · 成品与发货」） */
const INNER_LINKS: { page: string; label: string }[] = [
  { page: 'codex', label: '丹方录' },
  { page: 'herbShop', label: '药材园' },
  { page: 'alchemy', label: '炼丹台' },
  { page: 'inventory', label: '库房' },
  { page: 'disciples', label: '灵仆' },
  { page: 'merit', label: '功德堂' },
];

/** v2.13：玄圃玉小世界框外的并列选项
 *  v2.19 CR-01：功德堂已移入 INNER_LINKS */
const LINKS: { page: string; label: string; count?: boolean }[] = [
  { page: 'contract', label: '榜文墙' },
  { page: 'market', label: '坊市 · 救急' },
  { page: 'courier', label: '驿传', count: true },
  { page: 'contacts', label: '人脉' },
  { page: 'visitor', label: '访客订单' },
  { page: 'reputation', label: '声望榜' },
  { page: 'relief', label: '破产救济' },
  { page: 'settings', label: '设置' }
];

/** v2.31：菜单图标（ui_nav_*）。图标键与 assetNames 的 NAV_ICON_IDS 对应
 *  v2.38 修正：库房原写 'storage'，而 NAV_ICON_IDS 的键是 'inventory'，
 *  navIconName('storage') 返回 null → 左栏「库房」一行没有图标。改为 'inventory'。 */
const ICON_FOR_PAGE: Record<string, string> = {
  hub: 'hub',
  customer: 'customer',
  goods: 'goods',
  karma: 'karma',
  alchemy: 'alchemy',
  codex: 'codex',
  herbShop: 'garden',
  inventory: 'inventory',
  disciples: 'disciples',
  merit: 'merit',
  contract: 'contract',
  market: 'market',
  courier: 'courier',
  contacts: 'contacts',
  visitor: 'visitor',
  reputation: 'reputation',
  relief: 'relief',
  settings: 'settings',
};

/** v2.31：左栏按钮统一带图标 */
function NavIcon({ iconKey }: { iconKey: string }) {
  const name = navIconName(iconKey);
  if (!name) return null;
  return <AssetImage name={name} className="nav-icon" alt="" />;
}

/** v2.13：左侧菜单常驻；玄圃玉小世界与其子项用框圈起，与其他选项区分 */
export function NavRail({ page, hubTab, shipmentCount, onNavigate, onHubTab }: Props) {
  return (
    <nav className="nav-rail" data-testid="nav-rail" aria-label="左侧菜单">
      <div className="nav-group" data-testid="nav-group-xuanpu">
        {/* v2.14：hub 页该按钮为深青底，需浅色字；其余页为透明底深字 */}
        <button className={page === 'hub' ? 'small nav-group-title nav-group-title-active' : 'ghost small nav-group-title'}
          onClick={() => onNavigate('hub')}>
          <NavIcon iconKey={ICON_FOR_PAGE.hub} />玄圃玉小世界
        </button>
        {/* v2.37 V37-06：粗横杠 —— 玄圃玉小世界是大类，下面四卷是小类 */}
        <div className="nav-rule-major" aria-hidden="true" />
        <div className="tabs" style={{ flexDirection: 'column', margin: 0 }}>
          {HUB_TABS.map(t => (
            <button key={t.id}
              className={`${page === 'hub' && hubTab === t.id ? 'active' : 'ghost'} small`}
              onClick={() => { onNavigate('hub'); onHubTab(t.id); }}>
              <NavIcon iconKey={ICON_FOR_PAGE[t.id] ?? t.id} />{t.label}
            </button>
          ))}
        </div>
        {/* v2.37 V37-06：细横杠 —— 四卷与下方小类分组不同 */}
        <div className="nav-rule-minor" aria-hidden="true" />
        {INNER_LINKS.map(l => (
          <button key={l.page}
            className={`${page === l.page ? 'active' : 'ghost'} small`}
            onClick={() => onNavigate(l.page)}>
            <NavIcon iconKey={ICON_FOR_PAGE[l.page] ?? l.page} />{l.label}
          </button>
        ))}
      </div>
      <div className="divider" />
      {LINKS.map(l => (
        <button key={l.page}
          className={`${page === l.page ? 'active' : 'ghost'} small`}
          onClick={() => onNavigate(l.page)}>
          <NavIcon iconKey={ICON_FOR_PAGE[l.page] ?? l.page} />
          {l.label}{l.count ? `（在途 ${shipmentCount}）` : ''}
        </button>
      ))}
      <button className="ghost small" disabled title="满 30 天自动结算">
        <NavIcon iconKey="month" />月末账期（自动）
      </button>
    </nav>
  );
}
