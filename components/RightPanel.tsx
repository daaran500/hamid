
import React, { useState, useEffect, useRef } from 'react';
import { EditorState, ClipProperties, AIArtifact, MediaItem, ColorWheel, Keyframe } from '../types';
import { 
  Settings2, Palette, Trash2, Search, Sparkles, Code, 
  Loader2, Volume2, Download, Zap, Maximize2, RefreshCw, Eye, Wand2, Scissors, LineChart, Mic, Waves,
  Save, Plus, Sliders, TrendingUp
} from 'lucide-react';
import { 
  generateEffectCode, generateAISoundFX, removeBackgroundAI 
} from '../services/geminiService';
import Modal from './Modal';

interface RightPanelProps {
  state: EditorState;
  setState: React.Dispatch<React.SetStateAction<EditorState>>;
  onDeleteClip: () => void;
  onUpdateClipProperty: (id: string, prop: keyof ClipProperties, val: any) => void;
  onShowNotification: (msg: string, type?: any) => void;
  onAddMediaToPool: (item: MediaItem) => void;
  onAddAIArtifact: (art: AIArtifact) => void;
}

const RightPanel: React.FC<RightPanelProps> = ({ 
  state, setState, onUpdateClipProperty, onDeleteClip, onShowNotification, onAddMediaToPool, onAddAIArtifact 
}) => {
  const [activeTab, setActiveTab] = useState<'inspect' | 'ai-core' | 'color' | 'audio' | 'export'>('inspect');
  const [aiType, setAiType] = useState<'vfx' | 'effect' | 'transition' | 'element' | 'particles' | 'random' | 'sfx'>('vfx');
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [showCodeModal, setShowCodeModal] = useState(false);
  
  const codeEditorRef = useRef<HTMLDivElement>(null);
  const cmInstance = useRef<any>(null);

  const selectedClip = state.clips.find(c => c.id === state.selectedClipId);

  useEffect(() => {
    if (activeTab === 'ai-core' && codeEditorRef.current && !cmInstance.current) {
      // @ts-ignore
      if (window.CodeMirror) {
        // @ts-ignore
        cmInstance.current = window.CodeMirror(codeEditorRef.current, {
          value: selectedClip?.aiEffectScript || "// Neural Logic Interface...",
          mode: "javascript",
          theme: "default",
          lineNumbers: true,
          viewportMargin: Infinity
        });
      }
    }
    return () => { cmInstance.current = null; };
  }, [activeTab, selectedClip?.id]);

  const handleAISynthesize = async () => {
    if (!aiPrompt) return;
    setIsSynthesizing(true);
    onShowNotification(`Synthesizing Neural ${aiType.toUpperCase()}...`, "info");
    
    try {
      let res = "";
      if (aiType === 'sfx') {
        res = await generateAISoundFX(aiPrompt) || "";
        const newItem: MediaItem = {
          id: `ai_sfx_${Date.now()}`,
          name: `SFX: ${aiPrompt.slice(0, 15)}...`,
          type: 'audio',
          url: `data:audio/mp3;base64,${res}`,
          duration: 3,
          thumbnail: 'https://img.icons8.com/ios-filled/50/3b82f6/waves.png'
        };
        onAddMediaToPool(newItem);
        onShowNotification("Audio Artifact Synthesis Complete", "success");
      } else {
        res = await generateEffectCode(aiPrompt, aiType);
        if (cmInstance.current) cmInstance.current.setValue(res);
        
        const newItem: MediaItem = {
          id: `ai_vfx_${Date.now()}`,
          name: `${aiType.toUpperCase()}: ${aiPrompt.slice(0, 15)}...`,
          type: 'effect',
          url: '',
          code: res,
          duration: 10,
          thumbnail: undefined
        };
        onAddMediaToPool(newItem);
        
        if (selectedClip) {
          handleApplyToClip(res);
        }
        onShowNotification("Visual Logic Synthesized & Applied", "success");
      }

      const art: AIArtifact = {
        id: `art_${Date.now()}`,
        type: aiType === 'sfx' ? 'sfx' : 'vfx',
        prompt: aiPrompt,
        result: res,
        timestamp: Date.now(),
        name: aiPrompt.length > 20 ? aiPrompt.slice(0, 20) + '...' : aiPrompt
      };
      onAddAIArtifact(art);
    } catch (e) {
      onShowNotification("Synthesis failed", "error");
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleApplyToClip = (code?: string) => {
    if (!selectedClip) return;
    const finalCode = code || (cmInstance.current ? cmInstance.current.getValue() : '');
    setState(p => ({
      ...p,
      clips: p.clips.map(c => c.id === selectedClip.id ? { ...c, aiEffectScript: finalCode } : c)
    }));
    onShowNotification("AI Logic Injected", "success");
  };

  const handleQuickScaleAnimate = () => {
    if (!selectedClip) return;
    
    const startKey: Keyframe = { 
      id: `k_${Date.now()}_start`, 
      time: 0, 
      value: 1.0, 
      easing: 'ease-in-out' 
    };
    
    const endKey: Keyframe = { 
      id: `k_${Date.now()}_end`, 
      time: selectedClip.duration, 
      value: 1.25, 
      easing: 'ease-in-out' 
    };

    setState(prev => ({
      ...prev,
      clips: prev.clips.map(c => c.id === selectedClip.id ? {
        ...c,
        keyframes: {
          ...c.keyframes,
          scale: [startKey, endKey]
        }
      } : c)
    }));
    onShowNotification("Scale Keyframes Applied", "success");
  };

  const handleRemoveBackground = async () => {
    if (!selectedClip) return;
    setIsSynthesizing(true);
    onShowNotification("Removing Background...", "info");
    try {
      const mask = await removeBackgroundAI("data:image/png;base64,..."); 
      onUpdateClipProperty(selectedClip.id, 'bgRemoved', true);
      onUpdateClipProperty(selectedClip.id, 'bgMask', mask);
      onShowNotification("Background Isolated", "success");
    } catch (e) {
      onShowNotification("Background removal failed", "error");
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleWheelChange = (wheel: 'shadows' | 'midtones' | 'highlights', prop: keyof ColorWheel, val: number) => {
    if (!selectedClip) return;
    const currentWheel = selectedClip.properties[wheel] || { hue: 0, saturation: 0, luminance: 0 };
    onUpdateClipProperty(selectedClip.id, wheel, { ...currentWheel, [prop]: val });
  };

  return (
    <div className="w-[340px] bg-[#0c0c14] border-l border-white/5 flex flex-col shrink-0 z-40 shadow-2xl relative">
      <div className="flex bg-black/40 border-b border-white/5 overflow-x-auto no-scrollbar shrink-0">
        <TabBtn id="inspect" active={activeTab} set={setActiveTab} label="PDM" icon={<Settings2 size={12}/>} />
        <TabBtn id="ai-core" active={activeTab} set={setActiveTab} label="AI" icon={<Sparkles size={12}/>} />
        <TabBtn id="color" active={activeTab} set={setActiveTab} label="LUT" icon={<Palette size={12}/>} />
        <TabBtn id="audio" active={activeTab} set={setActiveTab} label="MIX" icon={<Volume2 size={12}/>} />
        <TabBtn id="export" active={activeTab} set={setActiveTab} label="OUT" icon={<Download size={12}/>} />
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-8">
        {activeTab === 'ai-core' && (
          <div className="space-y-6 animate-in fade-in flex flex-col h-full">
            <div className="space-y-4">
               <div className="flex items-start justify-between">
                 <div className="space-y-1">
                    <h3 className="text-[10px] font-black text-blue-500 uppercase tracking-widest">Neural</h3>
                    <h3 className="text-[10px] font-black text-blue-500 uppercase tracking-widest">Laboratory</h3>
                 </div>
                 <div className="flex flex-wrap justify-end gap-1.5 max-w-[200px]">
                   {['vfx', 'effect', 'transition', 'element', 'particles', 'random', 'sfx'].map(t => (
                     <button 
                        key={t}
                        onClick={() => setAiType(t as any)}
                        className={`px-2.5 py-1 rounded text-[8px] font-black uppercase transition-all ${aiType === t ? 'bg-zinc-800 text-white border border-white/20' : 'bg-transparent text-gray-600 hover:text-gray-400 border border-transparent'}`}
                     >
                       {t}
                     </button>
                   ))}
                 </div>
               </div>
               
               <div className="relative group">
                 <div className="w-full h-28 bg-black/40 border border-white/10 rounded-2xl p-4 overflow-hidden focus-within:border-blue-500/50 transition-all shadow-inner">
                   <textarea 
                      value={aiPrompt}
                      onChange={e => setAiPrompt(e.target.value)}
                      placeholder={`Describe the ${aiType.toUpperCase()} logic...`}
                      className="w-full h-full bg-transparent text-[11px] text-gray-300 resize-none outline-none font-medium placeholder-gray-700"
                   />
                 </div>
                 <button 
                    onClick={handleAISynthesize}
                    disabled={isSynthesizing}
                    className="absolute bottom-3 right-3 p-2.5 bg-blue-600 hover:bg-blue-500 rounded-xl text-white shadow-lg active:scale-95 transition-all disabled:opacity-50"
                 >
                    {isSynthesizing ? <Loader2 size={14} className="animate-spin"/> : <Sparkles size={14}/>}
                 </button>
               </div>
            </div>

            {selectedClip && (
              <div className="space-y-3 bg-white/[0.02] border border-white/5 p-4 rounded-2xl shadow-xl">
                 <div className="flex items-center gap-2 text-[9px] font-black text-gray-400 uppercase tracking-widest">
                    <Wand2 size={12} className="text-blue-500" /> Frame Transformers
                 </div>
                 <div className="grid grid-cols-2 gap-2">
                    <ToolBtn onClick={handleRemoveBackground} label="Remove BG" icon={<Scissors size={14} className="text-blue-400"/>} />
                    <ToolBtn label="Smart Select" icon={<Maximize2 size={14} className="text-cyan-400"/>} />
                 </div>
              </div>
            )}

            <div className="flex-1 flex flex-col gap-2 min-h-0 pt-4 border-t border-white/5">
               <div className="flex items-center justify-between">
                 <label className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Logic Code</label>
                 <button onClick={() => setShowCodeModal(true)} className="text-gray-500 hover:text-white transition-colors"><Maximize2 size={12} /></button>
               </div>
               <div className="flex-1 min-h-[160px] border border-white/10 rounded-2xl overflow-hidden bg-black/20 relative shadow-inner">
                  <div ref={codeEditorRef} className="h-full absolute inset-0" />
               </div>
               <div className="flex gap-2 pt-4">
                 <button 
                  onClick={() => handleApplyToClip()}
                  className="flex-1 py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-xl flex items-center justify-center gap-2 active:scale-95"
                 >
                   <Zap size={14} /> Inject Logic
                 </button>
                 <button 
                  onClick={() => cmInstance.current?.setValue("")}
                  className="w-14 h-14 bg-white/5 hover:bg-white/10 rounded-2xl transition-all border border-white/5 flex items-center justify-center group"
                 >
                   <RefreshCw size={16} className="text-gray-500 group-hover:rotate-180 transition-transform duration-500" />
                 </button>
               </div>
            </div>
          </div>
        )}

        {activeTab === 'inspect' && selectedClip && (
          <div className="animate-in fade-in duration-300 space-y-6">
            <div className="flex items-center justify-between">
                <h3 className="text-[10px] font-black text-blue-500 uppercase tracking-widest">Clip PDM</h3>
                <button onClick={onDeleteClip} className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg transition-colors">
                  <Trash2 size={14}/>
                </button>
            </div>
            
            <div className="space-y-3 bg-white/[0.02] border border-white/5 p-4 rounded-2xl">
                 <div className="flex items-center gap-2 text-[9px] font-black text-gray-400 uppercase tracking-widest mb-2">
                    <TrendingUp size={12} className="text-indigo-400" /> Quick Animations
                 </div>
                 <div className="grid grid-cols-1 gap-2">
                    <button 
                      onClick={handleQuickScaleAnimate}
                      className="flex items-center gap-2 p-3 bg-indigo-600/10 hover:bg-indigo-600/20 rounded-xl transition-all border border-indigo-500/20 group active:scale-95"
                    >
                      <div className="p-2 bg-indigo-600/20 rounded-lg"><Maximize2 size={14} className="text-indigo-400"/></div>
                      <span className="text-[8px] font-black uppercase text-indigo-400">Apply Zoom In (Scale Keyframes)</span>
                    </button>
                 </div>
            </div>

            <div className="space-y-5">
              <PropRow label="X-Pos" val={selectedClip.properties.positionX} min={-1000} max={1000} step={1} onChange={v => onUpdateClipProperty(selectedClip.id, 'positionX', v)} />
              <PropRow label="Y-Pos" val={selectedClip.properties.positionY} min={-1000} max={1000} step={1} onChange={v => onUpdateClipProperty(selectedClip.id, 'positionY', v)} />
              <PropRow label="Scale" val={selectedClip.properties.scale} min={0} max={5} step={0.01} onChange={v => onUpdateClipProperty(selectedClip.id, 'scale', v)} />
              <PropRow label="Rotate" val={selectedClip.properties.rotation} min={-180} max={180} step={1} onChange={v => onUpdateClipProperty(selectedClip.id, 'rotation', v)} />
              <PropRow label="Opacity" val={selectedClip.properties.opacity} min={0} max={1} step={0.01} onChange={v => onUpdateClipProperty(selectedClip.id, 'opacity', v)} />
            </div>
          </div>
        )}

        {activeTab === 'color' && selectedClip && (
          <div className="animate-in fade-in space-y-8">
            <div className="space-y-1">
              <h3 className="text-[10px] font-black text-blue-500 uppercase tracking-widest">Color Grading</h3>
              <p className="text-[8px] text-gray-500 uppercase font-bold">Log-Space Digital Colorimetry</p>
            </div>
            
            <div className="space-y-6">
              {(['shadows', 'midtones', 'highlights'] as const).map(wheel => (
                <div key={wheel} className="space-y-3 bg-white/[0.02] border border-white/5 p-4 rounded-2xl">
                   <div className="text-[9px] font-black uppercase text-gray-400 flex items-center gap-2">
                     <div className={`w-1.5 h-1.5 rounded-full ${wheel === 'shadows' ? 'bg-zinc-600' : wheel === 'midtones' ? 'bg-gray-400' : 'bg-white'}`} />
                     {wheel}
                   </div>
                   <div className="grid grid-cols-1 gap-3">
                      <PropRow label="Hue" val={selectedClip.properties[wheel]?.hue || 0} min={-180} max={180} step={1} onChange={v => handleWheelChange(wheel, 'hue', v)} />
                      <PropRow label="Saturation" val={selectedClip.properties[wheel]?.saturation || 0} min={0} max={100} step={1} onChange={v => handleWheelChange(wheel, 'saturation', v)} />
                      <PropRow label="Luminance" val={selectedClip.properties[wheel]?.luminance || 0} min={-100} max={100} step={1} onChange={v => handleWheelChange(wheel, 'luminance', v)} />
                   </div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-white/5 space-y-4">
               <h4 className="text-[9px] font-black text-gray-500 uppercase tracking-widest">LUT Library</h4>
               <select 
                 className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-[10px] font-bold text-blue-400 outline-none"
                 value={selectedClip.properties.lut || ''}
                 onChange={e => onUpdateClipProperty(selectedClip.id, 'lut', e.target.value)}
               >
                 <option value="">Linear Rec.709</option>
                 <option value="cinematic">Cinematic Blue</option>
                 <option value="vintage">Kodak Emulation</option>
                 <option value="teal_orange">Teal & Orange</option>
                 <option value="log_to_rec709">Log to Rec.709</option>
               </select>
            </div>
          </div>
        )}

        {activeTab === 'audio' && selectedClip && (
          <div className="animate-in fade-in space-y-8">
            <div className="space-y-1">
              <h3 className="text-[10px] font-black text-blue-500 uppercase tracking-widest">Audio Console</h3>
              <p className="text-[8px] text-gray-500 uppercase font-bold">Multi-Bus Neural Mixing</p>
            </div>

            <div className="space-y-6">
               <PropRow label="Gain" val={selectedClip.properties.volume * 100} min={0} max={200} step={1} icon={<Volume2 size={12}/>} onChange={v => onUpdateClipProperty(selectedClip.id, 'volume', v / 100)} />
               <PropRow label="Stereo Pan" val={selectedClip.properties.pan} min={-1} max={1} step={0.01} icon={<Waves size={12}/>} onChange={v => onUpdateClipProperty(selectedClip.id, 'pan', v)} />
            </div>

            <div className="pt-6 border-t border-white/5 space-y-4">
               <h4 className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Equalization</h4>
               <div className="h-32 bg-black/40 border border-white/5 rounded-2xl p-4 flex items-end justify-between gap-1 shadow-inner">
                  {[...Array(12)].map((_, i) => (
                    <div key={i} className="flex-1 bg-blue-500/20 rounded-sm hover:bg-blue-500/40 transition-colors" style={{ height: `${20 + Math.random() * 80}%` }} />
                  ))}
               </div>
            </div>
          </div>
        )}
      </div>

      {showCodeModal && (
        <Modal title="Neural Code Interface" onClose={() => setShowCodeModal(false)}>
           <div className="h-[500px] w-full bg-zinc-950 p-4 flex flex-col gap-4">
              <div className="flex-1 rounded-xl border border-white/5 overflow-hidden">
                <textarea 
                  defaultValue={cmInstance.current?.getValue() || ""} 
                  className="w-full h-full bg-transparent p-4 font-mono text-xs text-blue-300 outline-none resize-none"
                  onBlur={(e) => cmInstance.current?.setValue(e.target.value)}
                />
              </div>
              <button 
                onClick={() => { handleApplyToClip(); setShowCodeModal(false); }}
                className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-black uppercase tracking-widest shadow-2xl"
              >
                Synchronize & Close
              </button>
           </div>
        </Modal>
      )}
    </div>
  );
};

const TabBtn = ({ id, active, set, label, icon }: any) => (
  <button onClick={() => set(id)} className={`flex-1 min-w-[64px] py-5 flex flex-col items-center justify-center gap-1.5 transition-all relative ${active === id ? 'text-blue-500 bg-white/5' : 'text-gray-500 hover:text-gray-300'}`}>
    {icon}
    <span className="text-[8px] font-black tracking-widest uppercase">{label}</span>
    {active === id && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 shadow-[0_0_15px_#3b82f6]" />}
  </button>
);

const ToolBtn = ({ label, icon, onClick }: any) => (
  <button onClick={onClick} className="flex items-center gap-2 p-3 bg-white/5 hover:bg-white/10 rounded-xl transition-all border border-white/5 group active:scale-95">
    <div className="p-2 bg-black/40 rounded-lg group-hover:scale-110 transition-transform">{icon}</div>
    <span className="text-[8px] font-black uppercase text-gray-400 group-hover:text-gray-200">{label}</span>
  </button>
);

const PropRow = ({ label, val, min, max, step, icon, onChange }: any) => (
  <div className="space-y-3">
    <div className="flex justify-between text-[9px] font-black text-gray-500 uppercase tracking-widest">
       <div className="flex items-center gap-2 text-gray-400">{icon} {label}</div>
       <span className="text-blue-500 font-mono">{(val || 0).toFixed(step < 1 ? 2 : 0)}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={val || 0} onChange={e => onChange(parseFloat(e.target.value))} className="w-full h-1 bg-white/5 rounded-full appearance-none accent-blue-600 cursor-pointer" />
  </div>
);

export default RightPanel;
