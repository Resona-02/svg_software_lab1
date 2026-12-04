declare const require: { async?: (file: string) => Promise<{ url: string }> };
declare const __WHALE_LOCAL_ASSETS__: boolean;
export type CharacterArt = 'still' | 'idle' | 'run' | 'actions';
const localBuild = typeof __WHALE_LOCAL_ASSETS__ !== 'undefined' && __WHALE_LOCAL_ASSETS__;
export const characterAssets = { deepseek: { name: 'DeepSeek 小鲸鱼', still: '', idle: '', run: '', actions: '', thinking: '' } };
export interface CharacterAssetSnapshot { still: string; idle: string; run: string; actions: string; localBuild: boolean; status: 'missing'|'loading'|'ready'|'failed'; message: string }
let state: CharacterAssetSnapshot = { still:'',idle:'',run:'',actions:'',localBuild,status:localBuild?'loading':'missing',message:localBuild?'正在读取本机角色素材':'公开构建不包含未明确许可的大肥鱼素材，可使用本机素材构建。' };
const listeners=new Set<()=>void>();const pending=new Map<CharacterArt,Promise<string>>();
export const characterAssetStore={getSnapshot:()=>state,subscribe:(fn:()=>void)=>{listeners.add(fn);return()=>listeners.delete(fn);}};
const emit=(patch:Partial<CharacterAssetSnapshot>)=>{state={...state,...patch};for(const fn of listeners)fn();};
/** Native lazy CJS chunks, verified against the installed rc.1 public module contract. */
export async function loadCharacterArt(action:CharacterArt):Promise<string>{
  if(!localBuild)return '';
  const existing=pending.get(action);if(existing)return existing;
  const operation=(async()=>{
    try{
      if(typeof require==='undefined'||!require.async)throw new Error('当前模块加载器不支持角色资源块。');
      const result=await require.async(`./client.character-${action}.js`);
      if(!result.url?.startsWith('data:image/'))throw new Error('本机素材块缺失或格式不兼容。');
      characterAssets.deepseek[action]=result.url;if(action==='run')characterAssets.deepseek.thinking=result.url;
      emit({[action]:result.url,status:'ready',message:'大肥鱼本机素材已加载；资源仅供本机预览。'});return result.url;
    }catch(error){emit({status:'failed',message:(error as Error).message});throw error;}
  })();pending.set(action,operation);return operation;
}
