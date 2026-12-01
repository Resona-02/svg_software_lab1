import type { WeatherView, WeatherPreset } from '../domain/Weather.js';

export const weatherLabels: Record<WeatherPreset, string> = { clear: '晴光', cloudy: '云影', rain: '细雨', snow: '雪景', thunder: '雷雨' };
/** Preset selection changes local scenery; it never bypasses the daily forecast quota. */
export function RoomEnvironmentPanel({ weather, pending, onConfigure, onClose, lighting, onLighting, sound, onSound }: {
  weather?: WeatherView; pending: boolean;
  onConfigure: (enabled: boolean, preset: 'auto' | WeatherPreset) => void;
  onClose: () => void; lighting: 'day' | 'evening'; onLighting: (value: 'day' | 'evening') => void;
  sound: boolean; onSound: () => void;
}) {
  return <aside className="wh-room-lighting wh-scene-card wh-environment-panel" aria-label="窗外与小屋设置">
    <div className="wh-row wh-spread"><h3>窗外与小屋</h3><button className="wh-icon-button" aria-label="收起窗外设置" onClick={onClose}>×</button></div>
    <p className="wh-note">只查上海明日预报，每天成功获取一次。失败后先等 15 分钟，再等 1 小时，最多补查两次。DSH／插件未运行时不查询。</p>
    <label className="wh-row"><input type="checkbox" checked={weather?.enabled ?? true} disabled={pending || !weather} onChange={event => onConfigure(event.target.checked, weather?.preset ?? 'auto')} />自动查询上海明日天气</label>
    <label className="wh-form-label">窗外布景<select aria-label="窗外布景" value={weather?.preset ?? 'auto'} disabled={pending || !weather} onChange={event => onConfigure(weather?.enabled ?? true, event.target.value as 'auto' | WeatherPreset)}>
      <option value="auto">跟随上海明日预报</option>{Object.entries(weatherLabels).map(([key, label]) => <option key={key} value={key}>{label} · 本地预览</option>)}
    </select></label>
    <small>切换布景不会联网。雨雪留在窗外；雷光柔和、低频，系统选择减少动态时静止展示。</small>
    <div className="wh-row" style={{ marginTop: 12 }}>{(['day', 'evening'] as const).map(value => <button key={value} disabled={pending} aria-pressed={lighting === value} onClick={() => onLighting(value)}>{value === 'day' ? '暖白日光' : '深蓝傍晚'}</button>)}</div>
    <button className="wh-room-quiet" style={{ marginTop: 12 }} aria-pressed={sound} onClick={onSound}>{sound ? '轻声哼唱：开' : '轻声哼唱：关'}</button><small>默认静音；开启后，在窗边播放本地合成的短旋律。</small>
    {weather && <p className="wh-note" role="status">{weather.message}{weather.lastAttemptDate ? ` · 最近尝试 ${weather.lastAttemptDate}` : ''}</p>}
  </aside>;
}

export function WeatherNote({ weather }: { weather?: WeatherView }) {
  if (!weather) return null;
  const forecast = weather.forecast;
  const automatic = weather.preset === 'auto';
  return <div className="wh-weather-note" aria-label="上海明日天气" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', padding: '10px 14px', marginTop: 10, border: '1px solid #d8d6c7', borderRadius: 14, background: '#f8f5eae8', color: '#365c64', fontSize: 12, lineHeight: 1.7 }}>
    <div style={{ flex: '1 1 240px' }}>
      <strong>{automatic ? '上海 · 明日预报' : `${weatherLabels[weather.activePreset]} · 本地布景预览`}</strong>
      <span style={{ marginLeft: 10 }}>{forecast && !weather.stale ? `${forecast.date} · ${forecast.condition} · ${forecast.minC}–${forecast.maxC}°C` : weather.message}</span>
      {!!forecast && !weather.stale && <small style={{ display: 'block' }}>降水概率 {forecast.precipitationProbability === null ? '暂缺' : `${forecast.precipitationProbability}%`} · 获取于 {new Date(forecast.fetchedAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}</small>}
      {weather.stale && forecast && <small style={{ display: 'block' }}>上次数据为 {forecast.date}，已过期；当前布景不作为明日实况。</small>}
      <small style={{ display: 'block' }}>天气数据：<a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>；布景与提醒为本地映射。</small>
    </div>
    {!weather.stale && !!weather.reminders.length && <span style={{ flex: '1 1 240px', padding: '8px 12px', borderRadius: '12px 12px 12px 3px', background: '#e5eee9' }}>大肥鱼：{weather.reminders.join(' ')}</span>}
  </div>;
}
