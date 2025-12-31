
import React, { useState, useEffect } from 'react';
import { 
  X, CheckCircle, Loader2, Download, Video, Music, Monitor, 
  Smartphone, Zap, ChevronRight, Settings, Activity, FileVideo,
  Globe, Film, Archive, Layers, MonitorPlay, Waves, ShieldCheck
} from 'lucide-react';
import { ExportEngine } from '../services/exportEngine';
import { ExportPreset } from '../types';

interface ExportModalProps {
  status: 'configuring' | 'exporting' | 'completed' | 'error';
  progress: number;
  onClose: () => void;
  onStartExport: (settings: ExportPreset) => void;
  onDownload?: () => void;
}

type ExportTab = 'presets' | 'format' | 'video' | 'audio' | 'advanced';

const ExportModal: React.FC<ExportModalProps> = ({ status, progress, onClose, onStartExport, onDownload }) => {
  const [activeTab, setActiveTab] = useState<ExportTab>('presets');
  const [settings, setSettings] = useState<ExportPreset>(Object.values(ExportEngine.PRESETS)[0]);
  const [metadata, setMetadata] = useState({ title: 'Export_1', artist: '', copyright: '' });

  const handlePresetSelect = (preset: ExportPreset) => {
    setSettings(preset);
  };

  const updateSetting = (key: keyof ExportPreset, val: any) => {
    setSettings(prev => ({ ...prev, [key]: val }));
  };

  const getPresetIcon = (id: string) => {
    if (id.includes('youtube')) return <Film className="text-red-500" />;
    if (id.includes('insta') || id.includes('tiktok')) return <Smartphone className="text-pink-500" />;
    if (id.includes('prores') || id.includes('cinema')) return <Video className="text-indigo-500" />;
    if (id.includes('web')) return <Globe className="text-emerald-500" />;
    if (id.includes('archive')) return <Archive className="text-amber-500" />;
    return <Layers />;
  };

  const estimatedSize = () => {
    const br = settings.bitrate.endsWith('k') ? parseInt(settings.bitrate) * 1000 : 
               settings.bitrate === 'lossless' ? 100000000 : 10000000;
    return `~${Math.round((br * 60) / (8 * 1024 * 1024))} MB`;
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/90 backdrop-blur-xl animate-in fade-in duration-300">
      <div className="w-[900px] max-h-[90vh] bg-[#0c0c14] border border-white/10 rounded-[32px] shadow-3xl flex flex-col overflow-hidden relative">
        
        {/* Modal Header */}
        <div className="h-16 px-8 flex items-center justify-between border-b border-white/5 bg-black/20">
          <div className="flex items-center gap-3">
             <div className="p-2 bg-indigo-600/20 rounded-lg">
                <FileVideo size={18} className="text-indigo-400" />
             </div>
             <h2 className="text-sm font-black uppercase tracking-widest text-white">
               {status === 'configuring' ? 'Rendering Master Configuration' : 'Synthesizing Rendering Pipeline'}
             </h2>
          </div>
          <button onClick={onClose} className="p-2 text-zinc-500 hover:text-white transition-colors">
            <X size={20} />
          </button>
        </div>

        {status === 'configuring' ? (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Tabs */}
            <div className="flex bg-black/40 border-b border-white/5 px-6">
              <TabItem id="presets" active={activeTab} set={setActiveTab} label="Presets" />
              <TabItem id="format" active={activeTab} set={setActiveTab} label="Format" />
              <TabItem id="video" active={activeTab} set={setActiveTab} label="Video" />
              <TabItem id="audio" active={activeTab} set={setActiveTab} label="Audio" />
              <TabItem id="advanced" active={activeTab} set={setActiveTab} label="Advanced" />
            </div>

            <div className="flex-1 flex overflow-hidden">
              <div className="flex-1 p-8 overflow-y-auto custom-scrollbar">
                {activeTab === 'presets' && (
                  <div className="grid grid-cols-2 gap-4 animate-in fade-in duration-200">
                    {Object.values(ExportEngine.PRESETS).map(preset => (
                      <button
                        key={preset.id}
                        onClick={() => handlePresetSelect(preset)}
                        className={`p-4 rounded-2xl flex items-center gap-4 transition-all border text-left ${
                          settings.id === preset.id 
                            ? 'bg-indigo-600/10 border-indigo-500/30 ring-1 ring-indigo-500/20' 
                            : 'bg-white/[0.02] border-white/5 hover:bg-white/5'
                        }`}
                      >
                        <div className="p-3 bg-black/40 rounded-xl">
                          {getPresetIcon(preset.id)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-[11px] font-black uppercase tracking-tighter text-white truncate">{preset.name}</div>
                          <div className="text-[9px] font-mono text-zinc-500">{preset.resolution} • {preset.format.toUpperCase()}</div>
                        </div>
                        {settings.id === preset.id && <CheckCircle size={14} className="text-indigo-400" />}
                      </button>
                    ))}
                  </div>
                )}

                {activeTab === 'format' && (
                  <div className="grid grid-cols-2 gap-4 animate-in fade-in duration-200">
                    {Object.values(ExportEngine.FORMATS).map(fmt => (
                      <button
                        key={fmt.id}
                        onClick={() => updateSetting('format', fmt.id)}
                        className={`p-6 rounded-2xl flex flex-col gap-3 transition-all border text-left ${
                          settings.format === fmt.id 
                            ? 'bg-indigo-600/10 border-indigo-500/30' 
                            : 'bg-white/[0.02] border-white/5 hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black text-white">{fmt.name}</span>
                          <span className="text-[9px] font-mono text-indigo-400 px-1.5 py-0.5 bg-indigo-500/10 rounded">{fmt.ext}</span>
                        </div>
                        <div className="flex gap-2">
                          {fmt.web && <Tag label="WEB READY" />}
                          {fmt.streaming && <Tag label="STREAMING" />}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {activeTab === 'video' && (
                  <div className="space-y-6 animate-in fade-in duration-200">
                    <div className="grid grid-cols-2 gap-6">
                      <Field label="Resolution">
                        <select 
                          value={settings.resolution} 
                          onChange={e => updateSetting('resolution', e.target.value)}
                          className="w-full bg-black/40 border border-white/5 rounded-xl p-3 text-[11px] font-bold text-indigo-400 outline-none"
                        >
                          {ExportEngine.RESOLUTIONS.map(res => <option key={res} value={res}>{res}</option>)}
                        </select>
                      </Field>
                      <Field label="Video Codec">
                        <select 
                          value={settings.videoCodec} 
                          onChange={e => updateSetting('videoCodec', e.target.value)}
                          className="w-full bg-black/40 border border-white/5 rounded-xl p-3 text-[11px] font-bold text-indigo-400 outline-none"
                        >
                          {ExportEngine.VIDEO_CODECS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </Field>
                      <Field label="Frame Rate">
                        <select 
                          value={settings.frameRate} 
                          onChange={e => updateSetting('frameRate', parseInt(e.target.value))}
                          className="w-full bg-black/40 border border-white/5 rounded-xl p-3 text-[11px] font-bold text-indigo-400 outline-none"
                        >
                          {ExportEngine.FRAME_RATES.map(fps => <option key={fps} value={fps}>{fps} FPS</option>)}
                        </select>
                      </Field>
                      <Field label="Bitrate">
                        <select 
                          value={settings.bitrate} 
                          onChange={e => updateSetting('bitrate', e.target.value)}
                          className="w-full bg-black/40 border border-white/5 rounded-xl p-3 text-[11px] font-bold text-indigo-400 outline-none"
                        >
                          {ExportEngine.BITRATES.map(br => <option key={br} value={br}>{br}</option>)}
                        </select>
                      </Field>
                    </div>
                  </div>
                )}

                {activeTab === 'audio' && (
                  <div className="space-y-6 animate-in fade-in duration-200">
                    <div className="grid grid-cols-2 gap-6">
                      <Field label="Audio Codec">
                        <select 
                          value={settings.audioCodec} 
                          onChange={e => updateSetting('audioCodec', e.target.value)}
                          className="w-full bg-black/40 border border-white/5 rounded-xl p-3 text-[11px] font-bold text-indigo-400 outline-none"
                        >
                          {ExportEngine.AUDIO_CODECS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </Field>
                      <Field label="Audio Sample Rate">
                        <select className="w-full bg-black/40 border border-white/5 rounded-xl p-3 text-[11px] font-bold text-indigo-400 outline-none">
                          <option>48000 Hz</option>
                          <option>44100 Hz</option>
                        </select>
                      </Field>
                    </div>
                    <div className="bg-white/[0.02] border border-white/5 p-4 rounded-2xl flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Waves size={16} className="text-indigo-400" />
                        <span className="text-[10px] font-black text-gray-400 uppercase">Normalize Master Volume</span>
                      </div>
                      <input type="checkbox" defaultChecked className="accent-indigo-500" />
                    </div>
                  </div>
                )}

                {activeTab === 'advanced' && (
                  <div className="space-y-6 animate-in fade-in duration-200">
                    <Field label="Project Metadata">
                      <div className="space-y-3">
                        <input 
                          placeholder="Video Title" 
                          value={metadata.title}
                          onChange={e => setMetadata(p => ({ ...p, title: e.target.value }))}
                          className="w-full bg-black/40 border border-white/5 rounded-xl p-3 text-[11px] font-bold text-white outline-none" 
                        />
                        <input 
                          placeholder="Artist/Creator" 
                          className="w-full bg-black/40 border border-white/5 rounded-xl p-3 text-[11px] font-bold text-white outline-none" 
                        />
                      </div>
                    </Field>
                    <div className="grid grid-cols-2 gap-4">
                       <Toggle label="Hardware Acceleration" defaultOn />
                       <Toggle label="Fast Start (Web)" defaultOn />
                       <Toggle label="Two-Pass Encoding" />
                       <Toggle label="Embed Subtitles" />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Summary Footer */}
            <div className="h-24 bg-black/40 border-t border-white/5 px-8 flex items-center justify-between">
              <div className="flex items-center gap-8">
                 <SummaryItem label="Format" val={`${settings.format.toUpperCase()} (${settings.videoCodec.toUpperCase()})`} />
                 <SummaryItem label="Output" val={settings.resolution.replace('x', '×')} />
                 <SummaryItem label="Size" val={estimatedSize()} />
              </div>
              <button 
                onClick={() => onStartExport(settings)}
                className="px-10 h-14 bg-white hover:bg-zinc-200 text-black rounded-2xl font-black text-[12px] uppercase tracking-[0.2em] transition-all flex items-center gap-3 shadow-2xl active:scale-95"
              >
                <Zap size={18} fill="currentColor" /> Start Rendering
              </button>
            </div>
          </div>
        ) : (
          /* Rendering Pipeline View */
          <div className="flex-1 p-12 flex flex-col items-center justify-center space-y-12">
            <div className="relative">
               <div className="w-32 h-32 rounded-full border-4 border-indigo-500/10 flex items-center justify-center">
                  {status === 'completed' ? (
                    <div className="animate-in zoom-in duration-500">
                       <CheckCircle size={64} className="text-emerald-400 drop-shadow-[0_0_15px_rgba(52,211,153,0.5)]" />
                    </div>
                  ) : (
                    <Loader2 size={48} className="text-indigo-500 animate-spin" />
                  )}
               </div>
               {status === 'exporting' && (
                 <div className="absolute inset-0 w-32 h-32 rounded-full border-t-4 border-indigo-500 animate-[spin_2s_linear_infinite]" />
               )}
            </div>

            <div className="w-full max-w-md space-y-6 text-center">
              <div className="space-y-2">
                <div className="flex justify-between items-end">
                   <span className="text-[10px] font-black text-zinc-600 uppercase tracking-widest">Synthesis Phase</span>
                   <span className="text-2xl font-mono font-black text-indigo-500">{Math.round(progress)}%</span>
                </div>
                <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden border border-white/5 relative">
                   <div 
                     className="absolute inset-0 bg-gradient-to-r from-indigo-600 via-blue-400 to-indigo-600 transition-all duration-300 shadow-[0_0_20px_rgba(99,102,241,0.4)]" 
                     style={{ width: `${progress}%` }} 
                   />
                </div>
              </div>

              {/* Logs */}
              <div className="h-32 bg-black/60 rounded-3xl p-6 overflow-y-auto custom-scrollbar border border-white/5 font-mono text-[9px] text-zinc-500 space-y-2 uppercase text-left shadow-inner">
                 <div className="text-indigo-400/60">[KERNEL] CORE SYNC SUCCESSFUL v4.1.0</div>
                 {progress > 10 && <div>[ENGINE] ALLOCATING MASTER BUFFER...</div>}
                 {progress > 30 && <div>[RENDER] COMPOSITING TRACK LAYERS (V1-V{Math.ceil(progress/10)})...</div>}
                 {progress > 60 && <div>[AUDIO] WEAVING NEURAL SAMPLE STREAMS...</div>}
                 {progress >= 100 && <div className="text-emerald-400">[READY] SYNTESIS COMPLETE. READY FOR IO.</div>}
              </div>

              {status === 'completed' && (
                <button 
                  onClick={onDownload}
                  className="w-full h-16 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-black uppercase tracking-widest shadow-2xl transition-all animate-in slide-in-from-bottom-4 active:scale-95 flex items-center justify-center gap-3"
                >
                  <Download size={18} /> Download Master File
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const TabItem = ({ id, active, set, label }: any) => (
  <button 
    onClick={() => set(id)}
    className={`px-6 py-5 text-[10px] font-black uppercase tracking-widest transition-all relative ${
      active === id ? 'text-indigo-400' : 'text-zinc-600 hover:text-zinc-400'
    }`}
  >
    {label}
    {active === id && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500 shadow-[0_0_10px_#6366f1]" />}
  </button>
);

const Field = ({ label, children }: any) => (
  <div className="space-y-2">
    <label className="text-[9px] font-black text-zinc-600 uppercase tracking-widest block">{label}</label>
    {children}
  </div>
);

const Tag = ({ label }: any) => (
  <span className="text-[7px] font-black text-zinc-500 bg-white/5 px-1.5 py-0.5 rounded border border-white/5">{label}</span>
);

const Toggle = ({ label, defaultOn }: any) => (
  <div className="bg-white/[0.02] border border-white/5 p-4 rounded-2xl flex items-center justify-between">
     <span className="text-[9px] font-black text-gray-500 uppercase">{label}</span>
     <input type="checkbox" defaultChecked={defaultOn} className="accent-indigo-500" />
  </div>
);

const SummaryItem = ({ label, val }: any) => (
  <div className="flex flex-col">
    <span className="text-[8px] font-black text-zinc-600 uppercase tracking-widest">{label}</span>
    <span className="text-[11px] font-bold text-gray-300">{val}</span>
  </div>
);

export default ExportModal;
