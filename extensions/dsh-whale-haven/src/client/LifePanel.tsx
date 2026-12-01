import { useEffect, useState } from 'react';
import type { WhaleView } from '../contracts.js';
import type { WhaleController } from './WhaleController.js';
import { lifeNames } from '../domain/Life.js';

export function LifePanel({ view, controller, pending, journal = false }: { view: WhaleView; controller: WhaleController; pending: boolean; journal?: boolean }) {
  const value = view.life;
  const [settings, setSettings] = useState(value?.settings);
  const [diaryLimit, setDiaryLimit] = useState(14);
  const key = JSON.stringify(value?.settings);
  useEffect(() => setSettings(value?.settings), [key]);
  if (!value || !settings) return null;
  const active = value.active;
  const description = active?.phase === 'choosing' ? '正在选择一件小事' : active?.kind ? `${active.phase === 'moving' ? '准备去' : '正在'}${lifeNames[active.kind].replace(/^在/, '')}` : value.settings.enabled ? '空闲时会自己安排' : '自主生活已暂停';
  return <section className="wh-soft-card wh-stack" aria-label={journal ? '小屋生活记忆' : '小屋自主生活'} style={{ marginTop: 12, padding: 16, boxSizing: 'border-box', maxHeight: journal ? undefined : 180, overflowY: journal ? undefined : 'auto', flex: journal ? undefined : 'none' }}>
    <div className="wh-row wh-spread"><div><span className="wh-caption">{journal ? 'LITTLE DAYS, REMEMBERED' : 'A LITTLE LIFE OF MY OWN'}</span><h3>{journal ? '我的生活日记' : '小屋自由时间'}</h3></div><div className="wh-row"><span className="wh-chip">{description}</span><button disabled={pending} onClick={() => void controller.act({ type: 'life.configure', settings: { ...value.settings, enabled: !value.settings.enabled } })}>{value.settings.enabled ? '暂停自主生活' : '开启自主生活'}</button></div></div>
    <p className="wh-note" role="status">{value.notice} 今天已选择 {value.decisionsToday}/{value.settings.dailyLimit} 次；{value.settings.modelEnabled ? '优先 AI 决策，失败时使用本地节律' : '本地节律（未调用模型）'}。</p>
    <details><summary>活动节奏与记忆设置</summary><form className="wh-stack" style={{ marginTop: 12 }} onSubmit={event => { event.preventDefault(); void controller.act({ type: 'life.configure', settings }); }}>
      <label className="wh-check"><input type="checkbox" checked={settings.modelEnabled} onChange={event => setSettings({ ...settings, modelEnabled: event.target.checked })} />让当前 DSH 模型选择看书、睡觉或看风景</label>
      <p className="wh-note">开启会发送当前人格、时间与最近三项自身活动，可能产生模型费用。每次最多输出 128 tokens；不发送编程会话或完整聊天。</p>
      <div className="wh-row"><label>最短间隔（分钟）<select aria-label="自主生活间隔" value={settings.minIntervalMinutes} onChange={event => setSettings({ ...settings, minIntervalMinutes: Number(event.target.value) })}>{[15, 30, 60, 120, 180].map(n => <option key={n}>{n}</option>)}</select></label><label>每天最多选择<input aria-label="每天自主选择次数" type="number" min="1" max="12" value={settings.dailyLimit} onChange={event => setSettings({ ...settings, dailyLimit: Number(event.target.value) })} /></label></div>
      <div className="wh-row"><label>每天模型次数<input aria-label="每天生活模型次数" type="number" min="0" max="6" value={settings.modelDailyLimit} onChange={event => setSettings({ ...settings, modelDailyLimit: Number(event.target.value) })} /></label><label>每天 Token 预留<input aria-label="生活模型 Token 预算" type="number" min="0" max="20000" step="1000" value={settings.modelDailyTokenBudget} onChange={event => setSettings({ ...settings, modelDailyTokenBudget: Number(event.target.value) })} /></label></div>
      <label>生活小结保留天数<select aria-label="生活小结保留天数" value={settings.retentionDays} onChange={event => setSettings({ ...settings, retentionDays: Number(event.target.value) })}>{[7, 30, 90, 180, 365].map(n => <option key={n}>{n}</option>)}</select></label>
      <p className="wh-note">只记录实际到达并完成的房间活动。活动明细保留 7 天；小结按期限自动整理，最多置顶保留 30 份日小结。你的聊天原文与经确认的长期记忆不参与清理。</p>
      <button className="wh-primary" disabled={pending} type="submit">保存生活设置</button>
    </form></details>
    {!!value.recent.length && <details><summary>最近的活动与选择理由</summary>{value.recent.slice(0,6).map(e=><p className="wh-note" key={e.id}>{lifeNames[e.kind]} · {e.mode==='model'?'AI 选择':'本地节律'} · {{moving:'正在走过去',active:'活动中',completed:'已完成',interrupted:'已中断',failed:'未完成'}[e.status]}<br />{e.reason}</p>)}</details>}
    {journal && <><div className="wh-row wh-spread"><p className="wh-note">自动记录的自身经历，与下方“由你确认的共同记忆”分别保存。小结不调用模型生成。</p><button disabled={pending} onClick={() => void controller.act({ type: 'life.summarize' })}>整理已有活动</button></div>
      {!value.diaries.length && <p className="wh-note">完成一项自主活动后，这里会留下当天的一句小结。未完成的计划不会写成经历。</p>}
      {value.diaries.slice(0, diaryLimit).map(d => <article className="wh-memory" key={d.day}><div className="wh-row wh-spread"><strong>{d.day}</strong><button className="wh-link" disabled={pending} onClick={() => void controller.act({ type: 'life.pin', day: d.day, pinned: !d.pinned })}>{d.pinned ? '取消置顶' : '置顶保留'}</button></div><p>{d.text}</p><details><summary className="wh-note">已完成活动的来源</summary>{d.evidence.map(e => <p className="wh-note" key={e.id}>{lifeNames[e.kind]} · {new Date(e.completedAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })} · {Math.round(e.durationMs / 60_000)} 分钟 · {e.mode === 'model' ? 'AI 选择' : '本地节律'}<br /><small>{e.id}</small></p>)}</details></article>)}
      {value.diaries.length>diaryLimit&&<button onClick={()=>setDiaryLimit(n=>Math.min(400,n+14))}>查看更早的生活日记</button>}
    </>}
  </section>;
}
