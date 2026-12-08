import type { FocusAction, FocusView } from './domain/Focus.js';
import type { RoomSceneSnapshot, RoomSceneAction } from './host/RoomSceneService.js';
import type { summarizeUsage, UsageEntry } from './domain/UsageLedger.js';
import type { WhaleRequestReceipt } from './host/DshWhaleModel.js';
import type { WeatherView, WeatherPreset } from './domain/Weather.js';
import type { LifeSettings, LifeView } from './domain/Life.js';
/** Explicit browser DTOs; no credentials, compiler objects or private filesystem paths. */
export interface PersonalityView { id: string; version: number; name: string; prompt: string; energy: number; verbosity: number; memeFrequency: number; createdAt: string }
export interface BookShelfView {
  upload?: { uploadId: string; received: number; bytes: number; name: string; chunkBytes: number; expiresAt: number };
  items: { id: string; title: string; kind: 'pdf' | 'article' | 'text'; pageCount: number; page: number; offset: number; finished: boolean; autoRead: boolean; next?: { label: string; text: string; digest: string }; lastRead?: { label: string; excerpt: string; summary?: string; mode: 'local' | 'model'; at: string } }[];
}
export interface WhaleView {
  focus?: FocusView;
  books?: BookShelfView;
  life?: LifeView;
  weather?: WeatherView;
  scene?: RoomSceneSnapshot;
  usage?: ReturnType<typeof summarizeUsage> & { recent: UsageEntry[] };
  contextReceipt?: WhaleRequestReceipt;
  environment?: { pluginVersion: string; threeVersion: string; nodeVersion: string; profile: string; storage: string; localCharacterAssets: boolean; modelRequestActive: boolean; };
  revision: number;
  status: 'resting' | 'waiting' | 'thinking' | 'attention' | 'done' | 'error';
  room: { furniture: { id: string; type: string; x: number; y: number; bounds?: {minX:number;maxX:number;minY:number;maxY:number} }[]; canUndo: boolean; dirty: boolean; svg?: string };
  personality: { current: PersonalityView; versions: PersonalityView[]; preview: { input: string; reply: string }[] };
  chat: { branchId: string; personalityVersion?: number; branches: { id: string; name: string }[]; messages: { id: string; role: string; text: string; createdAt: string; mode: string; personalityVersion?: number }[];
    hasMore: boolean; offset: number; total: number; checkpoints: { id: string; label: string; createdAt: string; personalityVersion?: number }[]; contextNotice: string };
  memories: { id: string; text: string; sourceIds: string[]; version: number; kind?: string }[];
  learning: { items: { id: string; title: string; kind: string; status: string; sourceUrl?: string; materialType?: string; summary?: string; publishedAt?: string; fetchedAt?: string; stale?: boolean; favorite?: boolean; sourceText?: string; explanation?: string; disabled?: boolean; preference?: number }[]; query: string };
  greeting: { enabled: boolean; minIntervalMinutes: number; dailyLimit: number; quietStart: string; quietEnd: string; timeZone: string; pausedUntil?: number; greetOnOpen?: boolean; greetOnTaskEnd?: boolean; modelEnabled: boolean; modelDailyLimit: number; modelDailyTokenBudget: number; modelMaxOutputTokens: number; reason: string; nextAt?: number; lastText?: string; lastId?: string; lastMode?: 'local'|'model'; dailyCount: number };
  model: { available: boolean; label: string; message: string };
  notice?: string;
}
export type WhaleAction = RoomSceneAction | FocusAction
  | { type: 'life.configure'; settings: LifeSettings }
  | { type: 'life.summarize' }
  | { type: 'life.pin'; day: string; pinned: boolean }
  | { type: 'weather.configure'; enabled: boolean; preset: 'auto' | WeatherPreset }
  | { type: 'room.add'; kind: string }
  | { type: 'room.move'; id: string; x: number; y: number }
  | { type: 'room.remove'; id: string }
  | { type: 'room.undo' | 'room.save' }
  | { type: 'personality.save'; name: string; prompt: string; energy: number; verbosity: number; memeFrequency: number }
  | { type: 'personality.restore'; version: number }
  | { type: 'chat.history'; offset: number }
  | { type: 'chat.switch'; branchId: string }
  | { type: 'chat.archive'; title: string; summary: string }
  | { type: 'chat.fork' | 'chat.resume'; checkpointId: string; adoptCurrentPreferences?: boolean; name?: string }
  | { type: 'chat.new'; name: string }
  | { type: 'memory.remember'; text: string; sourceIds: string[] }
  | { type: 'memory.correct'; id: string; text: string }
  | { type: 'memory.forget'; id: string }
  | { type: 'learning.import'; title: string; kind: 'text' | 'srt' | 'vtt' | 'video-link'; text?: string; url?: string }
  | { type: 'book.upload.start'; name: string; bytes: number; sha256: string }
  | { type: 'book.upload.chunk'; uploadId: string; offset: number; base64: string }
  | { type: 'book.upload.finish'; uploadId: string; title: string }
  | { type: 'book.upload.cancel'; uploadId: string }
  | { type: 'book.fromMaterial'; id: string }
  | { type: 'book.configure'; id: string; autoRead: boolean }
  | { type: 'book.read'; id: string; mode: 'local' | 'model'; expectedDigest?: string }
  | { type: 'book.remove'; id: string }
  | { type: 'learning.fetch'; url: string; kind: 'article' | 'rss' }
  | { type: 'learning.favorite'; id: string; kind: 'meme' | 'news' | 'video-note' | 'note'; meaning?: string; context?: string; example?: string }
  | { type: 'learning.preference'; id: string; disabled: boolean; preference: number }
  | { type: 'learning.search'; query: string }
  | { type: 'learning.refresh'; id: string }
  | { type: 'greeting.configure'; enabled: boolean; minIntervalMinutes: number; dailyLimit: number; quietStart: string; quietEnd: string; timeZone: string; greetOnOpen?: boolean; greetOnTaskEnd?: boolean; modelEnabled?: boolean; modelDailyLimit?: number; modelDailyTokenBudget?: number; modelMaxOutputTokens?: number }
  | { type: 'greeting.pause'; until: number }
  | { type: 'greeting.ack'; ignored: boolean }
  | { type: 'activity'; clientId: string; visible: boolean; roomVisible?: boolean; typing: boolean; lastActiveAt: number }
  | { type: 'pet'; interaction: 'wave' | 'feed' | 'rest' };

export interface RestorePreview { fingerprint: string; files: { path: string; bytes: number; sha256: string }[]; warnings: string[] }
