import { Circle, Ellipse, Line, Rect, ShapeFactory, SvgDocument, Text } from '../../../../src/api/index.js';
import { SvgCodec } from '../../../../src/api/integration.js';

export type FurnitureKind = 'lamp' | 'plant' | 'books' | 'rug' | 'shell';
export interface Furniture { id: string; kind: FurnitureKind; x: number; y: number }
export type RoomCommand = { type: 'add'; id: string; kind: FurnitureKind; x: number; y: number }
  | { type: 'move'; id: string; x: number; y: number } | { type: 'remove'; id: string };
type InverseCommand = RoomCommand | { type: 'restore'; item: Furniture; index: number };
export interface RoomState { version: 1; revision: number; savedRevision: number; furniture: Furniture[]; undo: InverseCommand[] }
export const furnitureCatalog: Readonly<Record<FurnitureKind, { label: string; width: number; height: number; color: string }>> = {
  lamp: { label: '台灯', width: 56, height: 90, color: '#eab95a' },
  plant: { label: '绿植', width: 60, height: 82, color: '#759c85' },
  books: { label: '书本', width: 76, height: 44, color: '#d7987e' },
  rug: { label: '地毯', width: 230, height: 54, color: '#c9c0a6' },
  shell: { label: '贝壳', width: 48, height: 40, color: '#d5a5a3' },
};
export function createRoom(): RoomState {
  return { version: 1, revision: 0, savedRevision: 0, undo: [], furniture: [
    { id: 'lamp-1', kind: 'lamp', x: 640, y: 286 }, { id: 'plant-1', kind: 'plant', x: 130, y: 300 },
    { id: 'books-1', kind: 'books', x: 692, y: 346 }, { id: 'rug-1', kind: 'rug', x: 420, y: 364 },
  ] };
}
function assertPosition(item: Furniture): void {
  const spec = furnitureCatalog[item.kind];
  if (!spec || !/^[a-z][a-z0-9-]{0,39}$/.test(item.id)) throw new Error('ROOM_INVALID_ITEM: 无效家具类型或编号。');
  if (!Number.isFinite(item.x) || !Number.isFinite(item.y) || item.x < spec.width / 2 || item.x > 840 - spec.width / 2 || item.y < 210 || item.y > 420 - spec.height / 2) {
    throw new Error('ROOM_OUT_OF_BOUNDS: 家具必须在小屋地面范围内。');
  }
}
export function validateRoom(value: unknown): RoomState {
  const state = value as RoomState;
  if (!state || state.version !== 1 || !Number.isSafeInteger(state.revision) || state.revision < 0 || !Number.isSafeInteger(state.savedRevision) || state.savedRevision < 0 || state.savedRevision > state.revision || !Array.isArray(state.furniture) || state.furniture.length > 16 || !Array.isArray(state.undo) || state.undo.length > 40) throw new Error('ROOM_INVALID_STATE: 小屋存档格式不正确。');
  const ids = new Set<string>();
  for (const item of state.furniture) { assertPosition(item); if (ids.has(item.id)) throw new Error('ROOM_DUPLICATE_ID: 家具编号重复。'); ids.add(item.id); }
  // History is executable data: replay every inverse against the saved layout before trusting an import.
  let cursor = { ...state, furniture: state.furniture.map(item => ({ ...item })), undo: [] as InverseCommand[] };
  for (const command of [...state.undo].reverse()) cursor = execute(cursor, command, false);
  return structuredClone(state);
}
function execute(state: RoomState, command: InverseCommand, remember: boolean): RoomState {
  const furniture = state.furniture.map(item => ({ ...item })); let inverse: InverseCommand;
  if (command.type === 'add') {
    if (furniture.length >= 16 || furniture.some(item => item.id === command.id)) throw new Error('ROOM_ADD_REJECTED: 家具过多或编号重复。');
    const item = { id: command.id, kind: command.kind, x: command.x, y: command.y }; assertPosition(item); furniture.push(item); inverse = { type: 'remove', id: item.id };
  } else if (command.type === 'restore') {
    assertPosition(command.item);
    if (furniture.length >= 16 || furniture.some(item => item.id === command.item.id) || !Number.isSafeInteger(command.index) || command.index < 0 || command.index > furniture.length) throw new Error('ROOM_UNDO_REJECTED: 撤销数据无效。');
    furniture.splice(command.index, 0, { ...command.item }); inverse = { type: 'remove', id: command.item.id };
  } else {
    const index = furniture.findIndex(item => item.id === command.id), current = furniture[index];
    if (!current) throw new Error('ROOM_ITEM_MISSING: 未找到家具。');
    if (command.type === 'remove') { furniture.splice(index, 1); inverse = { type: 'restore', item: current, index }; }
    else if (command.type === 'move') { const item = { ...current, x: command.x, y: command.y }; assertPosition(item); furniture[index] = item; inverse = { type: 'move', id: current.id, x: current.x, y: current.y }; }
    else throw new Error('ROOM_INVALID_COMMAND: 未知的小屋操作。');
  }
  return { ...state, furniture, revision: state.revision + 1, undo: remember ? [...state.undo, inverse].slice(-40) : state.undo };
}
/** Command data carries an exact inverse; failure leaves the original room untouched. */
export function applyRoomCommand(state: RoomState, command: RoomCommand): RoomState { return execute(state, command, true); }
export function undoRoom(state: RoomState): RoomState {
  const inverse = state.undo.at(-1); if (!inverse) return state;
  return { ...execute(state, inverse, false), undo: state.undo.slice(0, -1) };
}
export function markRoomSaved(state: RoomState): RoomState { return { ...state, savedRevision: state.revision }; }
/** The existing Phase 1 public SVG document/shape/codec API serializes the room, not private chat. */
export async function roomSvg(state: RoomState): Promise<string> {
  validateRoom(state);
  const document = new SvgDocument(840, 420);
  document.add(new Rect('wall', 0, 0, 840, 420, '#f3ecdf'));
  document.add(new Rect('floor', 0, 260, 840, 160, '#dfcfb5'));
  document.add(new Rect('window', 304, 48, 232, 174, '#acc6ca'));
  document.add(new Line('window-middle', 420, 48, 420, 222, '#f9f5ed'));
  for (const [i, item] of state.furniture.entries()) {
    const spec = furnitureCatalog[item.kind];
    const shapeId = `furniture-${i}`;
    if (item.kind === 'rug') document.add(new Ellipse(shapeId, item.x, item.y, spec.width / 2, spec.height / 2, spec.color));
    else if (item.kind === 'lamp') {
      document.add(new Line(shapeId + '-stem', item.x, item.y - 14, item.x, item.y + 35, '#786747'));
      document.add(new Rect(shapeId, item.x - 28, item.y - 45, 56, 33, spec.color));
    } else if (item.kind === 'plant') {
      document.add(new Rect(shapeId, item.x - 21, item.y, 42, 35, '#b9856b'));
      document.add(new Ellipse(shapeId + '-leaves', item.x, item.y - 20, 30, 27, spec.color));
    } else document.add(new Rect(shapeId, item.x - spec.width / 2, item.y - spec.height / 2, spec.width, spec.height, spec.color));
    const label = new Text(shapeId + '-label', item.x - 14, item.y + spec.height / 2 + 16, spec.label); label.importAttributes({ fill: '#5d625d', 'font-size': '12' }); document.add(label);
  }
  document.add(new Ellipse('whale-body', 420, 285, 88, 49, '#5f929c'));
  document.add(new Circle('whale-eye', 458, 276, 4, '#213e48'));
  document.add(new Ellipse('whale-fin', 402, 319, 24, 10, '#477b88'));
  return new SvgCodec(new ShapeFactory(new Map())).encode(document);
}
