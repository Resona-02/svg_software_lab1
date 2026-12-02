import type { RestorePreview, WhaleAction, WhaleView } from '../contracts.js';
import { parseView } from './RemoteAdapter.js';
import type { WhaleEventStream, WhaleRemote } from './RemoteAdapter.js';

export type WhaleTab = 'home' | 'chat' | 'journal' | 'learning' | 'personality' | 'settings';
export interface WhaleClientState { view?: WhaleView; tab: WhaleTab; loading: boolean; pending: number; chatting: boolean; widgetOpen: boolean; pageVisible: boolean; error?: string; notice?: string; preview?: RestorePreview; connection: 'starting' | 'live' | 'closed' }

/** One observable instance owns browser state and exactly one native subscription. It never initiates model calls on mount. */
export class WhaleController {
  private state: WhaleClientState = { tab: 'home', loading: false, pending: 0, chatting: false, widgetOpen: false, pageVisible: false, connection: 'starting' };
  private readonly listeners = new Set<() => void>();
  private disposed = false;
  private started = false;
  private stream?: WhaleEventStream;
  private lastActivityReport = 0;
  private lastBrowserActivity?: { visible: boolean; typing: boolean; lastActiveAt: number };
  private chatEpoch = 0;
  private previewEpoch = 0;
  private pdfEpoch = 0;
  private previewSource?: string;
  constructor(private readonly remote: WhaleRemote) {}
  readonly getSnapshot = () => this.state;
  readonly subscribe = (listener: () => void) => { if (this.disposed) return () => undefined; this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  async start(): Promise<void> {
    if (this.started || this.disposed) return;
    this.started = true; this.update({ loading: true, error: undefined });
    try { this.accept(await this.remote.getState()); if (!this.disposed) this.follow(); }
    catch (error) { this.started = false; this.fail(error); }
    finally { this.update({ loading: false }); }
  }
  async reload(): Promise<void> {
    if (this.disposed) return;
    await this.run(async () => this.accept(await this.remote.getState()));
    if (!this.stream && !this.disposed) this.follow();
  }
  setTab(tab: WhaleTab): void { this.update({ tab }); }
  setWidgetOpen(widgetOpen: boolean): void { this.update({ widgetOpen }); }
  setPageVisible(pageVisible: boolean): void {
    if (pageVisible === this.state.pageVisible) return;
    this.update({ pageVisible });
    const last = this.lastBrowserActivity;
    if (last) this.reportActivity(last.visible, last.typing, last.lastActiveAt, true);
  }
  clearNotice(): void { this.update({ notice: undefined, error: undefined, ...(this.state.view ? { view: { ...this.state.view, notice: undefined } } : {}) }); }
  async act(action: WhaleAction): Promise<void> { await this.run(async () => this.accept(await this.remote.act(action))); }
  async importPdf(file: File, title = file.name): Promise<boolean> {
    const epoch = ++this.pdfEpoch;
    let done = false, uploadId: string | undefined;
    await this.run(async () => {
      try {
        if (!/\.pdf$/i.test(file.name) || file.size > 40 * 1024 * 1024 || file.size === 0) throw new Error('请选择不超过 40 MiB 的 PDF 文件。');
        const bytes = new Uint8Array(await file.arrayBuffer());
        const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), n => n.toString(16).padStart(2, '0')).join('');
        if (this.disposed || epoch !== this.pdfEpoch) return;
        let view = await this.remote.act({ type: 'book.upload.start', name: file.name, bytes: bytes.length, sha256 }); this.accept(view);
        const upload = view.books?.upload;
        if (!upload) throw new Error('未建立 PDF 导入，请检查前后端插件版本。');
        uploadId = upload.uploadId;
        for (let offset = 0; offset < bytes.length; offset += upload.chunkBytes) {
          if (this.disposed || epoch !== this.pdfEpoch) throw new Error('PDF 导入已停止。');
          const part = bytes.subarray(offset, offset + upload.chunkBytes);
          let binary = ''; for (let i = 0; i < part.length; i += 8192) binary += String.fromCharCode(...part.subarray(i, i + 8192));
          view = await this.remote.act({ type: 'book.upload.chunk', uploadId, offset, base64: btoa(binary) }); this.accept(view);
          this.update({ notice: `正在导入 PDF · ${Math.round((offset + part.length) / bytes.length * 100)}%` });
        }
        if (epoch !== this.pdfEpoch) throw new Error('PDF 导入已停止。');
        this.update({ notice: '正在整理 PDF 页码和文字…' });
        this.accept(await this.remote.act({ type: 'book.upload.finish', uploadId, title: title.slice(0, 160) })); done = true;
        this.update({ notice: '已加入共读书架。' });
      } finally { if (!done && uploadId) await this.remote.act({ type: 'book.upload.cancel', uploadId }).then(view => this.accept(view), () => undefined); }
    });
    return done;
  }
  async cancelPdf(): Promise<void> { this.pdfEpoch++; const uploadId = this.state.view?.books?.upload?.uploadId; if (uploadId) await this.act({ type: 'book.upload.cancel', uploadId }); }
  async chat(text: string, mode: 'local' | 'model'): Promise<boolean> {
    if (this.disposed || this.state.chatting || !text.trim()) return false;
    if (mode === 'model' && !this.state.view?.model.available) { this.update({ error: this.state.view?.model.message ?? '尚未配置可用模型。' }); return false; }
    const epoch = ++this.chatEpoch;
    this.update({ chatting: true, error: undefined });
    try { const view = await this.remote.sendChat(text.trim(), mode); if (this.disposed || epoch !== this.chatEpoch) return false; this.accept(view); return true; }
    catch (error) { if (epoch === this.chatEpoch) this.fail(error); return false; }
    finally { if (epoch === this.chatEpoch) this.update({ chatting: false }); }
  }
  async cancelChat(): Promise<void> { const epoch = ++this.chatEpoch; try { await this.remote.cancelChat(); if (epoch === this.chatEpoch) this.update({ chatting: false, notice: '已请求停止；已保存的原文保留。' }); } catch (error) { if (epoch === this.chatEpoch) this.fail(error); } }
  async exportBackup(): Promise<string | undefined> { let result: string | undefined; await this.run(async () => { result = await this.remote.exportBackup(); }); return result; }
  async previewRestore(text: string): Promise<void> { const epoch = ++this.previewEpoch; this.previewSource = undefined; this.update({ preview: undefined }); await this.run(async () => { const preview = await this.remote.previewRestore(text); if (epoch === this.previewEpoch) { this.previewSource = text; this.update({ preview }); } }); }
  clearRestorePreview(): void { this.previewEpoch++; this.previewSource = undefined; this.update({ preview: undefined }); }
  async restoreBackup(text: string): Promise<boolean> {
    const fingerprint = this.state.preview?.fingerprint; if (!fingerprint || text !== this.previewSource) { this.clearRestorePreview(); return false; }
    let restored = false;
    await this.run(async () => { this.accept(await this.remote.restoreBackup(text, fingerprint)); this.clearRestorePreview(); this.update({ notice: '备份已恢复，当前列表已刷新。' }); restored = true; });
    return restored;
  }
  reportActivity(visible: boolean, typing: boolean, lastActiveAt: number, force = false): void {
    this.lastBrowserActivity = { visible, typing, lastActiveAt };
    const now = Date.now(); if (this.disposed || (!force && now - this.lastActivityReport < 4000)) return;
    this.lastActivityReport = now;
    void this.remote.act({ type: 'activity', clientId: this.clientId, visible, roomVisible: visible && this.state.pageVisible, typing, lastActiveAt }).then(view => this.accept(view), () => undefined);
  }
  private readonly clientId = 'whale-browser-' + Math.random().toString(36).slice(2);
  dispose(): void {
    if (this.disposed) return;
    const uploadId = this.state.view?.books?.upload?.uploadId; if(uploadId)void this.remote.act({ type:'book.upload.cancel',uploadId }).catch(()=>undefined);
    this.disposed = true; this.pdfEpoch++; this.chatEpoch++; this.previewEpoch++; this.previewSource = undefined;
    this.stream?.dispose(); this.stream = undefined;
    if (this.state.chatting) void this.remote.cancelChat().catch(() => undefined);
    this.listeners.clear();
  }
  private follow(): void {
    this.stream?.dispose();
    const stream = this.remote.events(); this.stream = stream; this.update({ connection: 'live' });
    void (async () => {
      try { for await (const value of stream) { if (this.disposed || this.stream !== stream) break; this.accept(parseView(value)); } }
      catch (error) { if (!this.disposed && this.stream === stream) this.fail(error); }
      finally { if (this.stream === stream) { stream.dispose(); this.stream = undefined; this.update({ connection: 'closed' }); } }
    })();
  }
  private accept(view: WhaleView): void { if (!this.disposed && (!this.state.view || view.revision >= this.state.view.revision)) this.update({ view }); }
  private async run(task: () => Promise<void>): Promise<void> {
    if (this.disposed) return;
    this.update({ pending: this.state.pending + 1, error: undefined });
    try { await task(); } catch (error) { this.fail(error); }
    finally { this.update({ pending: Math.max(0, this.state.pending - 1) }); }
  }
  private fail(error: unknown): void { this.update({ error: error instanceof Error ? error.message : String(error) }); }
  private update(patch: Partial<WhaleClientState>): void { if (this.disposed) return; this.state = { ...this.state, ...patch }; for (const listener of this.listeners) listener(); }
}
