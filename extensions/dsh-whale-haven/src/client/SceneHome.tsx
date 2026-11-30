import { useEffect, useRef, useState } from 'react';
import type { WhaleView } from '../contracts.js';
import { furniture3DCatalog, ROOM_BOUNDS, ROOM_WALLS } from '../domain/Room3D.js';
import type { QuarterTurn, Room3DFurnitureKind } from '../domain/Room3D.js';
import { WhaleController } from './WhaleController.js';
import { RoomScene } from './scene/RoomScene.js';
import type { SceneStatus } from './scene/RoomScene.js';

type ReadingPanel = 'chat' | 'journal' | 'learning';
function requestId(): string { return globalThis.crypto?.randomUUID?.() ?? `scene-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`; }

/** The room is always mounted; panels are visitors, not replacement home screens. */
export function SceneHome({ controller, view, pending, quality, mode, onPanel, onScreen, onStatus }: {
  controller: WhaleController; view: WhaleView; pending: boolean;
  quality: 'normal' | 'low'; mode: 'auto' | '2d';
  onPanel: (panel: ReadingPanel) => void; onScreen: () => void;
  onStatus: (status: SceneStatus) => void;
}) {
  const scene = view.scene;
  const [selected, setSelected] = useState('');
  const [lighting, setLighting] = useState(false);
  const [kind, setKind] = useState<Room3DFurnitureKind>('plant');
  const [position, setPosition] = useState({ x: '', z: '' });
  const picked = scene?.room.furniture.find(item => item.id === selected);
  const handledInteraction = useRef('');
  useEffect(() => {
    const event = scene?.lastInteraction;
    if (!event || event.eventId === handledInteraction.current) return;
    handledInteraction.current = event.eventId;
    if (event.interaction === 'chat' || event.interaction === 'journal' || event.interaction === 'learning') onPanel(event.interaction);
    else if (event.interaction === 'lighting') setLighting(true);
  }, [scene?.lastInteraction?.eventId, onPanel]);
  useEffect(() => { setPosition({ x: picked ? String(picked.x) : '', z: picked ? String(picked.z) : '' }); }, [picked?.id, picked?.x, picked?.z]);
  useEffect(() => { if (selected && scene && !scene.room.furniture.some(item => item.id === selected)) setSelected(''); }, [scene?.room.revision, selected]);
  if (!scene) return <section className="wh-scene-home wh-scene-unavailable"><h2>正在连接小屋场景</h2><p>当前宿主尚未提供 3D 房间数据。聊天、日记与设置仍可从顶部打开。</p><button onClick={() => void controller.reload()}>重新连接</button></section>;
  const move = (x: number, z: number) => { if (picked && Number.isFinite(x) && Number.isFinite(z)) void controller.act({ type: 'scene.move', id: picked.id, x, z }); };
  return <section className="wh-scene-home" aria-label="大肥鱼的生活小屋">
    <div className="wh-room-bar"><div><span className="wh-caption">HOME, AT YOUR PACE</span><span className="wh-room-state">{scene.editing ? '正在布置 · 角色暂时休息' : scene.motion ? '正在走过去' : '客厅 · 卧室 · 阳台'}</span></div><div className="wh-row"><button className="wh-room-quiet" aria-pressed={lighting} onClick={() => setLighting(!lighting)}>光线</button><button className="wh-room-quiet" onClick={onScreen}>屏幕共看</button><button className="wh-room-quiet" disabled={pending || scene.editing} onClick={() => void controller.act({ type: 'scene.edit' })}>{scene.editing ? '布置中' : '布置小屋'}</button></div></div>
    <RoomScene room={scene.room} motion={scene.motion} walls={ROOM_WALLS} hotspots={scene.hotspots} editing={scene.editing} selectedId={selected} quality={quality} mode={mode}
      onWalk={point => { if (!scene.editing) void controller.act({ type: 'scene.walk', x: point.x, z: point.z, requestId: requestId() }); }}
      onCharacter={() => onPanel('chat')}
      onCharacterDrop={point => { if (!scene.editing) void controller.act({ type: 'scene.drop', x: point.x, z: point.z, requestId: requestId() }); }}
      onFurnitureSelect={setSelected}
      onFurnitureMove={(id, point) => { if (scene.editing) void controller.act({ type: 'scene.move', id, x: point.x, z: point.z }); }}
      onHotspot={hotspotId => { if (!scene.editing) void controller.act({ type: 'scene.interact', hotspotId, requestId: requestId() }); }}
      onMotionEnd={id => void controller.act({ type: 'scene.finish', requestId: id })}
      onStatus={onStatus} />
    {lighting && <div className="wh-room-lighting wh-scene-card"><div className="wh-row wh-spread"><h3>小屋光线</h3><button className="wh-icon-button" aria-label="收起光线设置" onClick={() => setLighting(false)}>×</button></div><div className="wh-row">{(['day', 'evening'] as const).map(value => <button key={value} disabled={pending} aria-pressed={scene.room.lighting === value} onClick={() => void controller.act({ type: 'scene.lighting', lighting: value })}>{value === 'day' ? '暖白日光' : '深蓝傍晚'}</button>)}</div><small>房间布景，不代表实时天气。</small></div>}
    {scene.editing && <aside className="wh-scene-editor wh-scene-card" aria-label="布置小屋工具">
      <div className="wh-row wh-spread"><h3>布置小屋</h3><span className="wh-chip">{scene.dirty ? '有未保存改动' : '尚无改动'}</span></div>
      <p className="wh-note">点击家具后拖动，或用方向键微调。墙面、门口与角色通道由小屋检查。</p>
      <label className="wh-form-label">选中的家具<select aria-label="选中的 3D 家具" value={selected} onChange={event => setSelected(event.target.value)}><option value="">选择一件家具</option>{scene.room.furniture.map(item => <option key={item.id} value={item.id}>{furniture3DCatalog[item.kind]?.label ?? item.kind} · {item.id.slice(-5)}</option>)}</select></label>
      {picked && <><div className="wh-furniture-coordinates"><label className="wh-form-label">X（米）<input type="number" step="0.25" min={ROOM_BOUNDS.minX} max={ROOM_BOUNDS.maxX} aria-label="家具 X 坐标" value={position.x} onChange={event => setPosition({ ...position, x: event.target.value })} /></label><label className="wh-form-label">Z（米）<input type="number" step="0.25" min={ROOM_BOUNDS.minZ} max={ROOM_BOUNDS.maxZ} aria-label="家具 Z 坐标" value={position.z} onChange={event => setPosition({ ...position, z: event.target.value })} /></label><button disabled={pending || position.x.trim() === '' || position.z.trim() === ''} onClick={() => move(Number(position.x), Number(position.z))}>应用</button></div>
        <div className="wh-row"><button disabled={pending} onClick={() => void controller.act({ type: 'scene.rotate', id: picked.id, rotation: ((picked.rotation + 90) % 360) as QuarterTurn })}>旋转 90°</button><button className="wh-link wh-danger" disabled={pending} onClick={() => void controller.act({ type: 'scene.remove', id: picked.id })}>移除家具</button><small>当前 {picked.rotation}°</small></div></>}
      <div className="wh-room-add"><select aria-label="要添加的 3D 家具" value={kind} onChange={event => setKind(event.target.value as Room3DFurnitureKind)}>{Object.entries(furniture3DCatalog).map(([id, spec]) => <option value={id} key={id}>{spec.label}</option>)}</select><button disabled={pending} onClick={() => void controller.act({ type: 'scene.add', kind })}>＋ 添加</button></div>
      {scene.error && <p className="wh-scene-error" role="alert">{scene.error}</p>}
      <div className="wh-room-save"><button disabled={pending || !scene.canUndo} onClick={() => void controller.act({ type: 'scene.undo' })}>撤销</button><span /><button disabled={pending} onClick={() => void controller.act({ type: 'scene.cancel' })}>取消布置</button><button className="wh-primary" disabled={pending || !scene.dirty} onClick={() => void controller.act({ type: 'scene.save' })}>保存布局</button></div>
    </aside>}
    {!scene.editing && <div className="wh-room-bottom"><div className="wh-room-hint"><span className="wh-state-dot" />点击地面走动 · 拖动大肥鱼移动{scene.motion && <button className="wh-link" onClick={() => void controller.act({ type: 'scene.stop' })}>停下来</button>}</div><button className="wh-quick-chat" onClick={() => onPanel('chat')}><span className="wh-quick-avatar" aria-hidden="true">◌</span><span>和{view.personality.current.name}聊一会儿<small>{view.model.available ? '本地回应或发送给模型，由你选择' : '本地回应可用'}</small></span><span aria-hidden="true">↗</span></button></div>}
  </section>;
}
