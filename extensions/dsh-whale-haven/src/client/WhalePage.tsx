import { useEffect, useState, useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';
import type { WhaleView } from '../contracts.js';
import { WhaleController } from './WhaleController.js';
import type { WhaleTab } from './WhaleController.js';
import { WhaleAvatar, WhaleHouse } from './WhaleArt.js';
import { ChatPanel, JournalPanel, LearningPanel, PersonalityPanel, SettingsPanel, downloadText } from './WhalePanels.js';
import { styles } from './styles.js';

const names: Record<WhaleTab, string> = { home: '小屋', chat: '聊一会儿', journal: '共同日记', learning: '学习收件箱', personality: '人格与语气', settings: '问候与存档' };
const status = { resting: '休息中', waiting: '在这里等你', thinking: '正在思考', attention: '需要你看看', done: '互动已结束', error: '遇到问题' };
export function WhaleNavIcon({ tab }: { tab: WhaleTab }) {
  const paths: Record<WhaleTab, string> = { home: 'M3 10l9-7 9 7v10H3ZM9 20v-7h6v7', chat: 'M4 4h16v12H9l-5 4ZM8 8h8M8 12h5', journal: 'M4 4h6l2 2 2-2h6v16h-6l-2 1-2-1H4ZM12 7v13M7 9h2M15 9h2', learning: 'M4 6h16v14H4ZM8 3v6M16 3v6M8 13h8M8 16h5', personality: 'M12 3a5 5 0 100 10 5 5 0 000-10ZM4 21c0-7 16-7 16 0', settings: 'M4 7h16M4 17h16M9 4v6M16 14v6' };
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[tab]} /></svg>;
}

/** Native central page; all private data comes from the plugin service, never a project workspace. */
export function WhalePage({ controller }: { controller: WhaleController }) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const view = state.view;
  useEffect(() => { void controller.start(); }, [controller]);
  if (!view) return <main className="wh-root"><style>{styles}</style><div className="wh-loading"><WhaleAvatar size={100} /><div>{state.error ?? '正在打开小屋…'}{state.error && <p><button onClick={() => void controller.start()}>重新打开</button></p>}</div></div></main>;
  const pending = state.pending > 0;
  return <main className="wh-root" data-whale-haven="page" style={{ colorScheme: 'light' } as CSSProperties}>
    <style>{styles}</style>
    <aside className="wh-rail">
      <div className="wh-brand"><WhaleAvatar size={43} mood={view.status} /><div><strong>鲸归</strong><small>WHALE HAVEN</small></div></div>
      <nav aria-label="鲸归导航" role="tablist">{(Object.keys(names) as WhaleTab[]).map(tab => <button key={tab} role="tab" aria-selected={state.tab === tab} className="wh-nav-item" onClick={() => controller.setTab(tab)} title={names[tab]}><WhaleNavIcon tab={tab} /><span>{names[tab]}</span></button>)}</nav>
      <div className="wh-rail-foot"><span className="wh-state-dot" />独立鲸鱼空间<br />私人资料保存在本机<br /><small>离开也没关系。</small></div>
    </aside>
    <section className="wh-main">
      <header className="wh-topbar"><div className="wh-path">鲸归 <span>/　{names[state.tab]}</span></div><div className="wh-row"><span className="wh-status">{state.connection === 'closed' ? '同步已暂停，请重新加载' : status[view.status]}　·　全局人格 v{view.personality.current.version}</span><button className="wh-icon-button" aria-label="重新加载鲸归" title="重新加载" disabled={pending || state.loading} onClick={() => void controller.reload()}>↻</button></div></header>
      {(state.error || state.notice || view.notice) && <div className={'wh-banner' + (state.error ? ' wh-banner-error' : '')} role={state.error ? 'alert' : 'status'}><span>{state.error ?? state.notice ?? view.notice}</span><button aria-label="关闭提示" onClick={() => controller.clearNotice()}>×</button></div>}
      <div className="wh-scroll"><div className="wh-content">
        {state.tab === 'home' && <HomePanel controller={controller} view={view} pending={pending} />}
        {state.tab === 'chat' && <ChatPanel controller={controller} view={view} pending={pending} chatting={state.chatting || view.status === 'thinking'} />}
        {state.tab === 'journal' && <JournalPanel controller={controller} view={view} pending={pending} />}
        {state.tab === 'learning' && <LearningPanel controller={controller} view={view} pending={pending} />}
        {state.tab === 'personality' && <PersonalityPanel controller={controller} view={view} pending={pending} />}
        {state.tab === 'settings' && <SettingsPanel controller={controller} view={view} pending={pending} preview={state.preview} />}
      </div></div>
    </section>
  </main>;
}

const furnitureNames: Record<string, string> = { lamp: '台灯', plant: '绿植', books: '书堆', rug: '地毯', shell: '贝壳' };
function HomePanel({ controller, view, pending }: { controller: WhaleController; view: WhaleView; pending: boolean }) {
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState('');
  const picked = view.room.furniture.find(item => item.id === selected);
  return <>
    <div className="wh-page-heading"><div><div className="wh-caption">A SMALL PLACE TO COME BACK TO</div><h1 style={{ marginTop: 7 }}>灯开着，慢慢来。</h1><p>{view.personality.current.name}在自己的小屋里。你可以安静坐会儿，也可以聊点什么。</p></div><button onClick={() => setEditing(!editing)} aria-pressed={editing}>{editing ? '收起布置' : '布置小屋'}</button></div>
    <div className="wh-home-grid">
      <div>
        <div className="wh-house-wrap"><WhaleHouse furniture={view.room.furniture.map(item => ({ ...item, label: furnitureNames[item.type] ?? item.type }))} mood={view.status} editable={editing} selectedId={selected} onSelect={setSelected} onMove={(id, x, y) => void controller.act({ type: 'room.move', id, x, y })} /></div>
        <div className="wh-house-footer"><span>海边的小屋　/　{editing ? '拖动家具，或选择后按方向键' : '天气是房间布景，不代表实时天气'}</span><span>{view.room.dirty ? '布局有未保存的改动' : '布局已保存'}</span></div>
        {editing && <div className="wh-room-tools wh-stack">
          <div className="wh-row wh-spread"><div className="wh-furniture-list">{Object.entries(furnitureNames).map(([kind, label]) => <button key={kind} className="wh-furniture-pill" disabled={pending} onClick={() => void controller.act({ type: 'room.add', kind })}>＋ {label}</button>)}</div><div className="wh-row"><button disabled={pending || !view.room.canUndo} onClick={() => void controller.act({ type: 'room.undo' })}>撤销</button><button className="wh-primary" disabled={pending || !view.room.dirty} onClick={() => void controller.act({ type: 'room.save' })}>保存布局</button></div></div>
          <div className="wh-row"><label className="wh-form-label wh-grow">选中的家具<select aria-label="选中的家具" value={selected} onChange={event => setSelected(event.target.value)}><option value="">选择家具</option>{view.room.furniture.map(item => <option value={item.id} key={item.id}>{furnitureNames[item.type] ?? item.type} · {item.id.slice(-4)}</option>)}</select></label>{picked && <div className="wh-row" style={{ paddingTop: 22 }}>{[['←',-10,0],['↑',0,-10],['↓',0,10],['→',10,0]].map(([label, dx, dy]) => <button key={String(label)} aria-label={'家具向' + label + '移动'} disabled={pending} onClick={() => void controller.act({ type: 'room.move', id: picked.id, x: Math.max(picked.bounds?.minX ?? 115, Math.min(picked.bounds?.maxX ?? 725, picked.x + Number(dx))), y: Math.max(picked.bounds?.minY ?? 210, Math.min(picked.bounds?.maxY ?? 375, picked.y + Number(dy))) })}>{label}</button>)}<button className="wh-link wh-danger" disabled={pending} onClick={() => { void controller.act({ type: 'room.remove', id: picked.id }); setSelected(''); }}>移除</button></div>}</div>
          {view.room.svg && <button className="wh-link" style={{ alignSelf: 'flex-start' }} onClick={() => downloadText(view.room.svg!, 'whale-haven-room.svg', 'image/svg+xml')}>导出 SVG 房间快照 ↗</button>}
        </div>}
        <div className="wh-row" style={{ marginTop: 23 }}><button onClick={() => void controller.act({ type: 'pet', interaction: 'wave' })} disabled={pending}>挥挥手</button><button onClick={() => void controller.act({ type: 'pet', interaction: 'feed' })} disabled={pending}>递一条小鱼干</button><button className="wh-link" onClick={() => void controller.act({ type: 'pet', interaction: 'rest' })} disabled={pending}>让它休息</button><small>这些动作在本地完成。</small></div>
      </div>
      <aside className="wh-home-side">
        <div><div className="wh-companion-note"><p>{view.greeting.lastText ?? '海面今天很平静。\n想说的话，可以慢慢说。'}</p><small>{view.greeting.lastText ? (view.greeting.lastMode === 'model' ? '模型问候' : '本地问候') + ' · ' + view.greeting.reason : '小屋里的本地模板气泡'}</small></div><button className="wh-primary" style={{ width: '100%', marginTop: 17 }} onClick={() => controller.setTab('chat')}>坐下来，聊一会儿　↗</button></div>
        <div className="wh-today">
          <div className="wh-today-row"><span className="wh-today-icon">◷</span><div><b>共同经历，各有来处</b><p>{view.memories.length ? `这个分支记着 ${view.memories.length} 件经你确认的事。` : '还没有经你确认的共同记忆。'}<br /><button className="wh-link" onClick={() => controller.setTab('journal')}>翻开共同日记 →</button></p></div></div>
          <div className="wh-today-row"><span className="wh-today-icon">⌁</span><div><b>有趣的事，先放收件箱</b><p>文字、字幕和选定来源，收藏后才参与检索。<br /><button className="wh-link" onClick={() => controller.setTab('learning')}>打开学习收件箱 →</button></p></div></div>
          <div className="wh-today-row"><span className="wh-today-icon">☾</span><div><b>{view.greeting.enabled ? '问候按你的节奏' : '现在是安静模式'}</b><p>{view.greeting.reason}<br /><button className="wh-link" onClick={() => controller.setTab('settings')}>调整问候与勿扰 →</button></p></div></div>
        </div>
      </aside>
    </div>
    <p className="wh-room-tip">鲸归使用独立聊天和本机存档。你的编程主助手、代码与工作区会话保持各自的职责。主动问候不追补离线时错过的消息。</p>
  </>;
}
