import { randomUUID } from 'node:crypto';
import type { PrivateStore } from '../domain/Storage.js';
import type { RoomState } from '../domain/Room.js';
import { applyRoomEdit, beginRoomEdit, cancelRoomEdit, commitRoomEdit, furniture3DCatalog, hotspotsForRoom, markRoom3DSaved, migrateRoomV1, placeRoomCharacter, ROOM_REGIONS, ROOM_WALLS, setRoom3DLighting, undoRoomEdit, validateRoom3D,
  type Furniture3D, type PointXZ, type QuarterTurn, type Room3DFurnitureKind, type Room3DState, type RoomEditSession, type RoomHotspot, type RoomInteraction } from '../domain/Room3D.js';
import { actionPositionAt, cancelRoomAction, remainingActionDistance, requestRoomAction, type RoomActionRequest, type RoomActionState } from '../domain/RoomActions.js';
import {extraRoomHotspots,type RoomHotspotProvider} from '../domain/RoomHotspotExtensions.js';
import type { SceneMotion } from '../client/scene/SceneTypes.js';

export type RoomSceneAction =
  | {type:'scene.edit'|'scene.undo'|'scene.save'|'scene.cancel'|'scene.stop'}
  | {type:'scene.move';id:string;x:number;z:number}
  | {type:'scene.rotate';id:string;rotation:QuarterTurn}
  | {type:'scene.add';kind:Room3DFurnitureKind;x?:number;z?:number}
  | {type:'scene.remove';id:string}
  | {type:'scene.walk'|'scene.drop';requestId:string;x:number;z:number}
  | {type:'scene.interact';requestId:string;hotspotId:string}
  | {type:'scene.finish';requestId:string}
  | {type:'scene.lighting';lighting:'day'|'evening'};
export interface SceneInteractionEvent {eventId:string;requestId:string;interaction:RoomInteraction;hotspotId:string}
export interface RoomSceneSnapshot {
  room:Room3DState;editing:boolean;dirty:boolean;canUndo:boolean;action?:RoomActionState;
  /** Present only while moving; terminal action facts remain available through action. */
  motion?:SceneMotion;
  hotspots:RoomHotspot[];walls:typeof ROOM_WALLS;regions:typeof ROOM_REGIONS;lastInteraction?:SceneInteractionEvent;error?:string;
}
interface OperationReceipt {requestId:string;key:string;action:RoomActionState}
export interface RoomSceneRecord extends Room3DState {operationReceipts?:OperationReceipt[]}
export interface RoomSceneOptions {
  clock?:()=>number;onChange?:(snapshot:RoomSceneSnapshot)=>void|Promise<void>;hotspotProviders?:readonly RoomHotspotProvider[];
  timers?:{set:(callback:()=>void,milliseconds:number)=>unknown;clear:(handle:unknown)=>void};
}
const idPattern=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/;
const point=(value:unknown):value is PointXZ=>!!value&&typeof value==='object'&&Number.isFinite((value as PointXZ).x)&&Number.isFinite((value as PointXZ).z);
const clone=<T>(value:T):T=>structuredClone(value);
function requestKey(request:RoomActionRequest):string{return request.kind==='interact'?JSON.stringify({kind:request.kind,hotspotId:request.hotspotId}):JSON.stringify({kind:request.kind,x:request.target.x,z:request.target.z});}
function keyFromAction(action:RoomActionState):string{return action.kind==='interact'?requestKey({kind:'interact',hotspotId:action.hotspotId!}):requestKey({kind:action.kind,target:action.target});}
function validateReceipt(value:OperationReceipt):OperationReceipt {
  const a=value?.action;
  if(!value||typeof value.requestId!=='string'||!idPattern.test(value.requestId)||typeof value.key!=='string'||value.key.length>1000||!a||a.id!==value.requestId||a.requestId!==value.requestId||!['move','interact','drop'].includes(a.kind)||!['requested','moving','completed','failed','cancelled'].includes(a.status)
    ||!Number.isFinite(a.startedAt)||a.startedAt<0||!Number.isFinite(a.updatedAt)||a.updatedAt<a.startedAt||!Number.isSafeInteger(a.roomRevision)||a.roomRevision<0||!Number.isFinite(a.speed)||a.speed<=0||a.speed>10||!point(a.position)||!point(a.target)||!Array.isArray(a.path)||a.path.length>128||!a.path.every(point)||!Number.isInteger(a.pathIndex)||a.pathIndex<0||a.pathIndex>a.path.length
    ||(a.kind==='interact'&&(typeof a.hotspotId!=='string'||!a.hotspotId||a.hotspotId.length>120||(a.interaction!==undefined&&!['chat','journal','learning','rest','lighting'].includes(a.interaction))||(['moving','completed'].includes(a.status)&&a.interaction===undefined)))||(a.reason!==undefined&&(typeof a.reason!=='string'||a.reason.length>1000))
    ||(a.completedAt!==undefined&&(!Number.isFinite(a.completedAt)||a.completedAt<a.startedAt))||value.key!==keyFromAction(a))throw new Error('ROOM_SCENE_RECEIPT_INVALID: 房间操作收据无效。');
  return clone(value);
}
/** One atomic record contains the durable layout/position and bounded operation receipts. */
export function validateRoomSceneRecord(input:unknown):RoomSceneRecord {
  const room=validateRoom3D(input) as RoomSceneRecord,receipts=room.operationReceipts??[];
  if(!Array.isArray(receipts)||receipts.length>100)throw new Error('ROOM_SCENE_RECEIPTS_INVALID: 操作收据超过上限。');
  const seen=new Set<string>();let points=0;
  for(const value of receipts){const r=validateReceipt(value);if(seen.has(r.requestId))throw new Error('ROOM_SCENE_RECEIPTS_INVALID: 操作编号重复。');seen.add(r.requestId);points+=r.action.path.length;}
  if(points>6000)throw new Error('ROOM_SCENE_RECEIPTS_INVALID: 操作路线记录过大。');
  return {...room,operationReceipts:clone(receipts)};
}
function bareRoom(record:RoomSceneRecord):Room3DState{const copy=clone(record);delete copy.operationReceipts;return copy;}

/** Owns scene operations; animation is local interpolation and durable completion is settled once. */
export class RoomSceneService {
  private room?:Room3DState;
  private edit?:RoomEditSession;
  private action?:RoomActionState;
  private receipts=new Map<string,OperationReceipt>();
  private lastInteraction?:SceneInteractionEvent;
  private error?:string;
  private timer?:unknown;
  private timerEpoch=0;
  private disposed=false;
  private queue:Promise<unknown>=Promise.resolve();
  constructor(private readonly store:PrivateStore,private readonly options:RoomSceneOptions={}){}
  private now(){const value=(this.options.clock??Date.now)();if(!Number.isFinite(value)||value<0)throw new Error('ROOM_SCENE_CLOCK_INVALID: 场景时钟无效。');return value;}
  private run<T>(operation:()=>Promise<T>):Promise<T>{const next=this.queue.then(()=>{if(this.disposed)throw new Error('ROOM_SCENE_CLOSED: 场景服务已关闭。');return operation();});this.queue=next.catch(()=>{});return next;}
  private extraHotspots(room:Room3DState):RoomHotspot[]{try{return extraRoomHotspots(room,this.options.hotspotProviders);}catch(error){this.error=`扩展互动暂不可用：${(error as Error).message}`;return[];}}
  private requireRoom():Room3DState{if(!this.room)throw new Error('ROOM_SCENE_NOT_READY: 房间尚未加载。');return this.room;}
  private requireEdit():RoomEditSession{if(!this.edit)throw new Error('ROOM_SCENE_EDIT_REQUIRED: 请先进入布置模式。');return this.edit;}
  private noEdit(){if(this.edit)throw new Error('ROOM_SCENE_EDIT_ACTIVE: 请先保存或取消布置，再走动或互动。');}
  private clearTimer(){this.timerEpoch++;if(this.timer!==undefined){if(this.options.timers)this.options.timers.clear(this.timer);else clearTimeout(this.timer as ReturnType<typeof setTimeout>);this.timer=undefined;}}
  private emit(){if(this.disposed||!this.options.onChange)return;const snapshot=this.snapshot();queueMicrotask(()=>{if(this.disposed)return;try{const result=this.options.onChange?.(snapshot);if(result&&typeof result.then==='function')void result.catch(()=>{});}catch{/* Observer failure never reverses a committed scene operation. */}});}
  private withReceipt(action:RoomActionState,key?:string):Map<string,OperationReceipt>{const next=new Map(this.receipts);const existing=next.get(action.requestId);next.delete(action.requestId);next.set(action.requestId,{requestId:action.requestId,key:key??existing?.key??keyFromAction(action),action:clone(action)});while(next.size>100)next.delete(next.keys().next().value!);return next;}
  private async persist(room:Room3DState,receipts=this.receipts):Promise<void>{const record=validateRoomSceneRecord({...room,operationReceipts:[...receipts.values()]});await this.store.write('room3d/state',record);this.room=bareRoom(record);this.receipts=new Map(record.operationReceipts!.map(r=>[r.requestId,r]));}
  async load(legacy:RoomState,materialize=true):Promise<void>{this.clearTimer();return this.run(async()=>{
    const raw=await this.store.read<RoomSceneRecord|null>('room3d/state',null);const record=raw?validateRoomSceneRecord(raw):{...migrateRoomV1(legacy),operationReceipts:[]};
    const now=this.now();const recovered=(record.operationReceipts??[]).map(r=>r.action.status==='moving'||r.action.status==='requested'?{...r,action:{...r.action,status:'cancelled' as const,updatedAt:Math.max(now,r.action.updatedAt),position:{x:record.character.x,z:record.character.z},reason:'上次动作因重新打开而停止，保留最后可靠保存的位置。'}}:r);
    const next=validateRoomSceneRecord({...record,operationReceipts:recovered});if(materialize)await this.store.write('room3d/state',next);
    this.room=bareRoom(next);this.receipts=new Map(recovered.map(r=>[r.requestId,r]));this.edit=undefined;this.lastInteraction=undefined;this.error=undefined;this.action=recovered.at(-1)?.action.status==='cancelled'?clone(recovered.at(-1)!.action):undefined;
  });}
  snapshot():RoomSceneSnapshot {
    const stored=this.requireRoom(),room=clone(this.edit?.draft??stored);let visible=this.action;
    if(visible?.status==='moving'){
      try{const next=actionPositionAt(stored,visible,Math.max(visible.updatedAt,this.now()),this.extraHotspots(stored));room.character={...room.character,...next.position};}catch{/* A failed clock is diagnosed when an operation settles; snapshots stay readable. */}
    }
    const motion=visible?.status==='moving'?{id:visible.requestId,path:[{...visible.position},...visible.path.slice(visible.pathIndex).map(p=>({...p}))],startedAt:visible.updatedAt,speed:visible.speed,status:visible.status,roomRevision:visible.roomRevision}:undefined;
    return{room,editing:!!this.edit,dirty:!!this.edit&&JSON.stringify(this.edit.draft.furniture)!==JSON.stringify(this.edit.baseline.furniture),canUndo:!!this.edit?.draft.undo.length,action:visible?clone(visible):undefined,motion,hotspots:[...hotspotsForRoom(room),...this.extraHotspots(room)],walls:ROOM_WALLS,regions:ROOM_REGIONS,lastInteraction:this.lastInteraction?clone(this.lastInteraction):undefined,error:this.error};
  }
  private schedule(){
    this.clearTimer();if(this.disposed||this.action?.status!=='moving')return;
    const milliseconds=Math.max(10,Math.ceil(remainingActionDistance(this.action)/this.action.speed*1000));
    const epoch=this.timerEpoch,requestId=this.action.requestId;
    const callback=()=>{if(this.disposed||epoch!==this.timerEpoch||this.action?.requestId!==requestId)return;this.timer=undefined;void this.run(async()=>{if(epoch!==this.timerEpoch||this.action?.requestId!==requestId)return;await this.settle(this.now());this.schedule();}).catch(error=>this.motionFailure(error));};
    this.timer=this.options.timers?this.options.timers.set(callback,milliseconds):setTimeout(callback,milliseconds);(this.timer as {unref?:()=>void})?.unref?.();
  }
  private motionFailure(error:unknown){if(this.disposed)return;this.clearTimer();this.error=(error as Error).message;if(this.action?.status==='moving'){let now=this.action.updatedAt;try{now=Math.max(now,this.now());}catch{/* Preserve the last valid clock on a failed source. */}this.action={...this.action,status:'failed',reason:'动作无法可靠保存，未发布完成互动。',updatedAt:now};}this.emit();}
  private async settle(now:number):Promise<void>{
    if(this.action?.status!=='moving')return;const next=actionPositionAt(this.requireRoom(),this.action,now,this.extraHotspots(this.requireRoom()));
    if(next.status==='moving'){this.action=next;this.receipts=this.withReceipt(next);return;}
    if(next.status!=='completed'){this.action=next;this.receipts=this.withReceipt(next);this.clearTimer();this.error=next.reason;this.emit();return;}
    const room=markRoom3DSaved(placeRoomCharacter(this.requireRoom(),next.position,this.facing(next)));
    const receipts=this.withReceipt({...next,roomRevision:room.revision});await this.persist(room,receipts);this.action=receipts.get(next.requestId)!.action;this.clearTimer();this.error=undefined;
    if(next.interaction&&next.hotspotId)this.lastInteraction={eventId:`interaction-${next.requestId}`,requestId:next.requestId,interaction:next.interaction,hotspotId:next.hotspotId};this.emit();
  }
  private facing(action:RoomActionState):number{const from=action.path[Math.max(0,Math.min(action.path.length-2,action.pathIndex-1))],to=action.path.at(-1);return from&&to?Math.atan2(to.x-from.x,to.z-from.z):this.requireRoom().character.facing;}
  private async stop(now:number):Promise<void>{
    if(this.action?.status!=='moving')return;const at=actionPositionAt(this.requireRoom(),this.action,now,this.extraHotspots(this.requireRoom()));
    // A request already at its target completes through the same durable path.
    if(at.status==='completed'){await this.settle(now);return;}
    const stopped=cancelRoomAction(at,now),room=markRoom3DSaved(placeRoomCharacter(this.requireRoom(),stopped.position,this.facing(stopped))),receipts=this.withReceipt({...stopped,roomRevision:room.revision});
    await this.persist(room,receipts);this.action=receipts.get(stopped.requestId)!.action;this.clearTimer();this.error=undefined;this.emit();
  }
  private async request(request:RoomActionRequest,requestId:string,now:number):Promise<void>{
    this.noEdit();const key=requestKey(request),cached=this.receipts.get(requestId);
    if(cached){if(cached.key!==key)throw new Error('ROOM_ACTION_ID_CONFLICT: 同一动作编号不能改成另一请求。');return;}
    await this.stop(now);const next=requestRoomAction(this.requireRoom(),request,requestId,now,undefined,this.extraHotspots(this.requireRoom())),receipts=this.withReceipt(next,key);
    let room=this.requireRoom();if(next.status==='completed')room=markRoom3DSaved(placeRoomCharacter(room,next.position,this.facing(next)));
    await this.persist(room,receipts);this.action=clone(next);this.lastInteraction=undefined;this.error=next.status==='failed'?next.reason:undefined;
    if(next.status==='completed'&&next.interaction&&next.hotspotId)this.lastInteraction={eventId:`interaction-${requestId}`,requestId,interaction:next.interaction,hotspotId:next.hotspotId};this.schedule();this.emit();
  }
  private addItem(action:Extract<RoomSceneAction,{type:'scene.add'}>):void{
    if(!furniture3DCatalog[action.kind])throw new Error('ROOM3D_UNKNOWN_KIND: 未开放的家具类型。');
    if((action.x===undefined)!==(action.z===undefined))throw new Error('ROOM3D_POSITION_REQUIRED: 家具坐标必须同时提供x和z。');
    const item:Omit<Furniture3D,'x'|'z'>={id:`f-${randomUUID().slice(0,12)}`,kind:action.kind,rotation:0};
    if(action.x!==undefined&&action.z!==undefined){this.edit=applyRoomEdit(this.requireEdit(),{type:'add',item:{...item,x:action.x,z:action.z}});return;}
    for(const z of [0,2,4,-2,-4])for(const x of [-7,-5,-3,-1,3,5,7]){
      try{this.edit=applyRoomEdit(this.requireEdit(),{type:'add',item:{...item,x,z}});return;}catch{/* Try another actual valid footprint. */}
    }
    throw new Error('ROOM_SCENE_NO_SPACE: 没有可放置这件家具的空位，请先调整布局。');
  }
  async act(action:RoomSceneAction):Promise<RoomSceneSnapshot>{return this.run(async()=>{
    try{
      const now=this.now();this.requireRoom();this.error=undefined;
      switch(action.type){
        case 'scene.edit':if(!this.edit){await this.stop(now);this.edit=beginRoomEdit(this.requireRoom());}break;
        case 'scene.move':this.edit=applyRoomEdit(this.requireEdit(),{type:'move',id:action.id,x:action.x,z:action.z});break;
        case 'scene.rotate':this.edit=applyRoomEdit(this.requireEdit(),{type:'rotate',id:action.id,rotation:action.rotation});break;
        case 'scene.add':this.addItem(action);break;
        case 'scene.remove':this.edit=applyRoomEdit(this.requireEdit(),{type:'remove',id:action.id});break;
        case 'scene.undo':this.edit=undoRoomEdit(this.requireEdit());break;
        case 'scene.save':{const room=commitRoomEdit(this.requireEdit(),this.requireRoom());await this.persist(room);this.edit=undefined;this.emit();break;}
        case 'scene.cancel':if(this.edit){this.room=cancelRoomEdit(this.edit);this.edit=undefined;}break;
        case 'scene.walk':await this.request({kind:'move',target:{x:action.x,z:action.z}},action.requestId,now);break;
        case 'scene.drop':await this.request({kind:'drop',target:{x:action.x,z:action.z}},action.requestId,now);break;
        case 'scene.interact':await this.request({kind:'interact',hotspotId:action.hotspotId},action.requestId,now);break;
        case 'scene.stop':await this.stop(now);break;
        case 'scene.finish':{
          const receipt=this.receipts.get(action.requestId);if(!receipt)throw new Error('ROOM_SCENE_ACTION_STALE: 找不到这次动作。');
          if(this.action?.requestId===action.requestId&&this.action.status==='moving'){await this.settle(now);this.schedule();}break;
        }
        case 'scene.lighting':this.noEdit();await this.stop(now);await this.persist(markRoom3DSaved(setRoom3DLighting(this.requireRoom(),action.lighting)));this.emit();break;
        default:throw new Error('ROOM_SCENE_ACTION_UNKNOWN: 未开放的场景操作。');
      }
      return this.snapshot();
    }catch(error){this.error=(error as Error).message;throw error;}
  });}
  async flush():Promise<void>{await this.queue;}
  async dispose():Promise<void>{if(this.disposed)return;this.disposed=true;this.clearTimer();await this.queue;this.edit=undefined;this.lastInteraction=undefined;if(this.action?.status==='moving')this.action={...this.action,status:'cancelled',reason:'场景已关闭，未自动重启动作。'};}
}
