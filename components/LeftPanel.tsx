
import React, { useState, useRef, useEffect } from 'react';
import { MediaItem, EditorState, ProjectData, WorkspaceMode } from '../types';
import { 
  MonitorPlay, Sparkles, Globe, Video, Image as ImageIcon, 
  Zap, Search, Ghost, Mic, Volume2, 
  FileUp, FileDown, Box, Star, Code, Layers, FolderHeart, Trash2, Clock, Loader2,
  Wand2, BrainCircuit, FileText, FolderArchive, LayoutGrid, List, Info, Palette
} from 'lucide-react';
import { 
  browseWebAssets, generateAISpeech, 
  assembleStoryboardFromScript, polishScriptAI, analyzeMoodAI 
} from '../services/geminiService';
import { projectManager } from '../services/projectManager';

interface LeftPanelProps {
  state: EditorState;
  onAddMedia: (id: string) => void;
  onShowNotification: (msg: string, type?: any) => void;
  mediaPool: MediaItem[];
  setMediaPool: (pool: MediaItem[]) => void;
  onImport: (data: ProjectData) => void;
  onExportProject: () => void;
  onLoadSavedProject: (project: ProjectData) => void;
  onMagicAssemble: (script: string, enhanced: boolean, aspectRatio: "1:1" | "3:4" | "4:3" | "9:16" | "16:9", style: string) => Promise<void>;
  onSetMode: (mode: WorkspaceMode) => void;
}

const GIPHY_KEY = 'GlVGYHkr3WSBnllca54iNt0yFbjz7L65';

const LeftPanel: React.FC<LeftPanelProps> = ({ 
  state, onAddMedia, onShowNotification, mediaPool, setMediaPool, onImport, onExportProject, onLoadSavedProject, onMagicAssemble, onSetMode
}) => {
  const [activeTab, setActiveTab] = useState<'media' | 'vault' | 'magic' | 'gif'>('media');
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [gifQuery, setGifQuery] = useState('');
  const [gifResults, setGifResults] = useState<MediaItem[]>([]);
  const [magicPrompt, setMagicPrompt] = useState('At 5:29 a.m. on July 16, 1945, in the New Mexico desert, the first atomic bomb was successfully detonated.');
  const [smartEnhance, setSmartEnhance] = useState(true);
  const [genAspectRatio, setGenAspectRatio] = useState<"1:1" | "3:4" | "4:3" | "9:16" | "16:9">("16:9");
  const [genStyle, setGenStyle] = useState<string>("Cinematic");
  const [voiceText, setVoiceText] = useState('');
  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
  const [isAssembling, setIsAssembling] = useState(false);
  const [isPolishing, setIsPolishing] = useState(false);
  const [savedProjects, setSavedProjects] = useState<ProjectData[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const STYLES = [
    "None", "Cinematic", "Cartoon", "Anime Style", "Cyberpunk", "Oil Painting", "Noir", "Pencil Sketch"
  ];

  useEffect(() => {
    if (activeTab === 'vault') {
      setSavedProjects(projectManager.getProjects());
    }
  }, [activeTab]);

  const handleImportClick = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        onImport(data);
        onShowNotification("Project Imported", "success");
      } catch (err) {
        onShowNotification("Invalid Project File", "error");
      }
    };
    reader.readAsText(file);
  };

  const handleWebSearch = async () => {
    if (!searchQuery) return;
    setIsSearching(true);
    const results = await browseWebAssets(searchQuery);
    setMediaPool([...results, ...mediaPool]);
    setIsSearching(false);
    onShowNotification(`Added ${results.length} cloud assets to Store`, 'success');
  };

  const handleGifSearch = async () => {
    if (!gifQuery) return;
    setIsSearching(true);
    onShowNotification("Connecting to GIPHY...", "info");
    try {
      const res = await fetch(`https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(gifQuery)}&limit=12`);
      const data = await res.json();
      
      const results: MediaItem[] = data.data.map((gif: any) => ({
        id: `giphy_${gif.id}`,
        name: gif.title || 'Giphy GIF',
        type: 'gif',
        url: gif.images.original.url,
        thumbnail: gif.images.fixed_height_small.url,
        duration: 3
      }));

      setGifResults(results);
      onShowNotification(`Found ${results.length} GIFs`, 'success');
    } catch (err: any) {
      onShowNotification('Failed to search GIFs: ' + err.message, 'error');
    } finally {
      setIsSearching(false);
    }
  };

  const handleAddGifToLibrary = (gif: MediaItem) => {
    if (!mediaPool.find(m => m.id === gif.id)) {
      setMediaPool([gif, ...mediaPool]);
    }
    onAddMedia(gif.id);
    onShowNotification("GIF added to project", "success");
  };

  const handlePolishScript = async () => {
    if (!magicPrompt || isPolishing) return;
    setIsPolishing(true);
    onShowNotification("AI is polishing visual prompts...", "info");
    try {
      const refined = await polishScriptAI(magicPrompt);
      setMagicPrompt(refined);
      onShowNotification("Script visually refined!", "success");
    } catch (e) {
      onShowNotification("Polishing failed", "error");
    } finally {
      setIsPolishing(false);
    }
  };

  const handleAssemble = async () => {
    if (!magicPrompt) return;
    setIsAssembling(true);
    onShowNotification("Neural Assembler Active...", "info");
    try {
      onSetMode('storyboard');
      await onMagicAssemble(magicPrompt, smartEnhance, genAspectRatio, genStyle === "None" ? "" : genStyle);
      onShowNotification("Storyboard Synthesized!", "success");
    } catch (e) {
      onShowNotification("Storyboard assembly failed", "error");
    } finally {
      setIsAssembling(false);
    }
  };

  const handleVoiceGenerate = async () => {
    if (!voiceText) return;
    setIsGeneratingVoice(true);
    try {
      const audioData = await generateAISpeech(voiceText);
      if (audioData) {
        const id = `voice_${Date.now()}`;
        const newMedia: MediaItem = {
          id,
          name: `Voice: ${voiceText.slice(0, 15)}...`,
          type: 'audio',
          url: `data:audio/mp3;base64,${audioData}`,
          duration: 5,
          thumbnail: 'https://img.icons8.com/ios-filled/50/3b82f6/microphone.png'
        };
        setMediaPool([newMedia, ...mediaPool]);
        onShowNotification("AI Voice Synthesized & Stored", "success");
        setVoiceText('');
      }
    } catch (error) {
      onShowNotification("Voice synthesis failed", "error");
    } finally {
      setIsGeneratingVoice(false);
    }
  };

  const handleDeleteProject = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm("Delete this project permanently?")) {
      projectManager.deleteProject(id);
      setSavedProjects(projectManager.getProjects());
      onShowNotification("Project Removed from Vault", "info");
    }
  };

  return (
    <div className="w-[320px] bg-[#0c0c14] border-r border-white/5 flex flex-col shrink-0 z-40 overflow-hidden shadow-3xl">
      <input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={handleFileChange} />
      
      <div className="flex bg-black/40 border-b border-white/5 overflow-x-auto no-scrollbar">
        <TabItem id="media" active={activeTab} onClick={setActiveTab} icon={<MonitorPlay size={12}/>} label="PDM" />
        <TabItem id="vault" active={activeTab} onClick={setActiveTab} icon={<FolderHeart size={12}/>} label="VAULT" />
        <TabItem id="gif" active={activeTab} onClick={setActiveTab} icon={<Ghost size={12}/>} label="GIF" />
        <TabItem id="magic" active={activeTab} onClick={setActiveTab} icon={<Sparkles size={12}/>} label="MAGIC" />
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 flex flex-col gap-6">
        {activeTab === 'media' && (
          <div className="space-y-4 animate-in fade-in">
            <div className="flex items-center justify-between mb-2">
               <h3 className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Asset Manager</h3>
               <div className="flex gap-2">
                 <button onClick={handleImportClick} className="p-1.5 text-gray-400 hover:text-blue-500 transition-colors" title="Import External Project"><FileUp size={14}/></button>
                 <button onClick={onExportProject} className="p-1.5 text-gray-400 hover:text-blue-500 transition-colors" title="Export Project File"><FileDown size={14}/></button>
               </div>
            </div>

            <div className="flex items-center gap-2 bg-black/40 p-2 rounded-xl border border-white/5">
              <Search size={14} className="text-gray-500 ml-2" />
              <input 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleWebSearch()}
                placeholder="Search Media Store..." 
                className="bg-transparent text-[11px] outline-none flex-1 py-1"
              />
              <button onClick={handleWebSearch} className="p-1.5 hover:bg-white/10 rounded-lg text-blue-500">
                {isSearching ? <Loader2 size={14} className="animate-spin text-blue-500" /> : <Globe size={14} />}
              </button>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              {mediaPool.filter(m => m.type !== 'gif' && m.type !== 'sticker').map(item => (
                <div 
                  key={item.id} 
                  draggable
                  onDragStart={e => e.dataTransfer.setData('mid', item.id)}
                  onClick={() => onAddMedia(item.id)}
                  className="bg-white/5 border border-white/5 rounded-xl p-2 hover:border-blue-500/50 cursor-grab active:cursor-grabbing transition-all group relative overflow-hidden"
                >
                  <div className="aspect-video bg-black rounded-lg overflow-hidden relative mb-2">
                    {item.thumbnail ? (
                      <img src={item.thumbnail} className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" alt="" />
                    ) : item.type === 'effect' ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-blue-600/10 gap-2">
                         <Layers size={24} className="text-blue-500" />
                         <span className="text-[7px] font-black text-blue-400">NEURAL KERNEL</span>
                      </div>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-blue-500/30">
                        <Box size={24} />
                      </div>
                    )}
                    <div className="absolute bottom-1 right-1 bg-black/80 px-1 rounded text-[8px] font-mono text-cyan-400">
                      {item.type === 'effect' ? 'VFX' : `${item.duration}s`}
                    </div>
                  </div>
                  <div className="text-[10px] font-bold truncate text-gray-300 uppercase tracking-tighter flex items-center gap-1.5">
                    {item.type === 'effect' ? <Code size={10} className="text-yellow-400"/> : 
                     item.type === 'video' ? <Video size={10} className="text-blue-500"/> : <ImageIcon size={10} className="text-cyan-400"/>}
                    {item.name}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'vault' && (
          <div className="space-y-4 animate-in fade-in">
             <div className="flex items-center justify-between mb-2">
                <h3 className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Saved Projects</h3>
                <FolderHeart size={14} className="text-gray-500" />
             </div>
             {savedProjects.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-center px-4 bg-white/[0.02] border border-white/5 rounded-2xl">
                    <Clock size={24} className="text-gray-700 mb-3" />
                    <p className="text-[10px] font-bold text-gray-600 uppercase">No saved projects found</p>
                </div>
             ) : (
                <div className="space-y-2">
                    {savedProjects.map(project => (
                        <div key={project.id} onClick={() => onLoadSavedProject(project)} className={`group relative flex flex-col gap-2 p-3 bg-white/5 border rounded-xl cursor-pointer transition-all ${projectManager.currentProject?.id === project.id ? 'border-blue-500/50 bg-blue-500/5' : 'border-white/5 hover:border-white/10 hover:bg-white/10'}`}>
                            <div className="flex items-start justify-between">
                                <div className="flex flex-col">
                                    <span className="text-[11px] font-black uppercase text-gray-200 truncate max-w-[180px]">{project.name}</span>
                                    <span className="text-[8px] font-bold text-gray-500 uppercase flex items-center gap-1"><Clock size={8}/> {new Date(project.modified || 0).toLocaleDateString()}</span>
                                </div>
                                <button onClick={(e) => handleDeleteProject(e, project.id!)} className="p-1.5 text-gray-600 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"><Trash2 size={12} /></button>
                            </div>
                        </div>
                    ))}
                </div>
             )}
          </div>
        )}

        {activeTab === 'gif' && (
          <div className="space-y-4 animate-in fade-in">
            <div className="flex items-center justify-between mb-2">
               <h3 className="text-[10px] font-black text-pink-400 uppercase tracking-widest">Neural GIF Portal</h3>
               <Ghost size={14} className="text-pink-500" />
            </div>

            <div className="flex items-center gap-2 bg-black/40 p-2 rounded-xl border border-white/5 focus-within:border-pink-500/50 transition-all">
              <input 
                value={gifQuery}
                onChange={e => setGifQuery(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleGifSearch()}
                placeholder="Search GIPHY Archive..." 
                className="bg-transparent text-[11px] outline-none flex-1 py-1"
              />
              <button onClick={handleGifSearch} className="p-1.5 hover:bg-white/10 rounded-lg text-pink-500">
                {isSearching ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {(gifResults.length > 0 ? gifResults : mediaPool.filter(m => m.type === 'gif')).map(item => (
                <div 
                  key={item.id} 
                  draggable
                  onDragStart={e => e.dataTransfer.setData('mid', item.id)}
                  onClick={() => handleAddGifToLibrary(item)}
                  className="bg-white/5 border border-white/5 rounded-xl p-1 hover:border-pink-500/50 cursor-grab active:cursor-grabbing transition-all group overflow-hidden"
                >
                  <div className="aspect-square bg-black rounded-lg overflow-hidden relative">
                    <img src={item.thumbnail} className="w-full h-full object-cover" alt="" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <Zap size={16} className="text-pink-400" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'magic' && (
          <div className="space-y-6 animate-in slide-in-from-left">
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                 <h3 className="text-[10px] font-black text-cyan-400 uppercase tracking-widest">Auto Storyboard</h3>
                 <div className="flex bg-black/40 rounded-lg p-1 border border-white/5">
                    <button 
                      onClick={() => onSetMode('video')}
                      className={`p-1.5 rounded transition-all ${state.activeMode === 'video' ? 'bg-zinc-800 text-blue-400' : 'text-gray-600'}`}
                      title="Timeline View"
                    >
                      <List size={12} />
                    </button>
                    <button 
                      onClick={() => onSetMode('storyboard')}
                      className={`p-1.5 rounded transition-all ${state.activeMode === 'storyboard' ? 'bg-zinc-800 text-blue-400' : 'text-gray-600'}`}
                      title="Grid View"
                    >
                      <LayoutGrid size={12} />
                    </button>
                 </div>
              </div>
              
              <div className="w-full h-40 bg-black/60 border border-white/10 rounded-2xl p-4 shadow-inner relative group">
                <textarea 
                  value={magicPrompt}
                  onChange={e => setMagicPrompt(e.target.value)}
                  placeholder="Describe your scene sequence..."
                  className="w-full h-full bg-transparent text-[11px] text-gray-300 outline-none resize-none placeholder-gray-600 font-medium"
                />
                <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-50 transition-opacity">
                   <Wand2 size={12} className="text-gray-500" />
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-3">
                      <div className="relative inline-flex items-center cursor-pointer">
                        <input 
                          type="checkbox" 
                          id="smart-enhance" 
                          checked={smartEnhance}
                          onChange={e => setSmartEnhance(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-gray-300 after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-blue-600"></div>
                      </div>
                      <label htmlFor="smart-enhance" className="text-[9px] font-bold text-gray-400 uppercase cursor-pointer select-none hover:text-gray-200 transition-colors flex items-center gap-1.5">
                        Smart Enhance <span title="AI analyzes scene details to rewrite prompts for better visuals"><Info size={10} className="text-gray-600" /></span>
                      </label>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 bg-white/[0.02] border border-white/5 p-3 rounded-2xl">
                    <div className="flex items-center gap-2 mb-1">
                       <LayoutGrid size={10} className="text-blue-500" />
                       <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Image Aspect Ratio</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                       { (["16:9", "9:16", "1:1"] as const).map(ratio => (
                         <button 
                           key={ratio}
                           onClick={() => setGenAspectRatio(ratio)}
                           className={`py-2 rounded-xl text-[9px] font-black transition-all border ${genAspectRatio === ratio ? 'bg-blue-600/10 border-blue-500/30 text-blue-400' : 'bg-zinc-800 border-transparent text-zinc-500 hover:text-zinc-300'}`}
                         >
                           {ratio}
                         </button>
                       ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 bg-white/[0.02] border border-white/5 p-3 rounded-2xl">
                    <div className="flex items-center gap-2 mb-1">
                       <Palette size={10} className="text-purple-500" />
                       <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">Image Style</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                       { STYLES.map(style => (
                         <button 
                           key={style}
                           onClick={() => setGenStyle(style)}
                           className={`py-2 px-1 rounded-xl text-[8px] font-black transition-all border truncate ${genStyle === style ? 'bg-purple-600/10 border-purple-500/30 text-purple-400' : 'bg-zinc-800 border-transparent text-zinc-500 hover:text-zinc-300'}`}
                         >
                           {style.toUpperCase()}
                         </button>
                       ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <button 
                    onClick={handlePolishScript}
                    disabled={isPolishing || !magicPrompt}
                    className="w-full h-11 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-[9px] font-black uppercase flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
                  >
                    {isPolishing ? <Loader2 size={12} className="animate-spin" /> : <BrainCircuit size={12} className="text-blue-400" />}
                    Polish Prompts
                  </button>

                  <button 
                    onClick={handleAssemble}
                    disabled={isAssembling || !magicPrompt}
                    className="w-full py-4 bg-gradient-to-r from-blue-700 to-cyan-600 hover:from-blue-600 hover:to-cyan-500 rounded-2xl text-[11px] font-black uppercase tracking-[0.1em] flex items-center justify-center gap-3 shadow-2xl hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
                  >
                    {isAssembling ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} fill="currentColor" />} 
                    {isAssembling ? 'Assembling...' : 'Magic Assemble'}
                  </button>
                </div>
              </div>
            </section>

            <section className="space-y-4 pt-6 border-t border-white/5">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-500/10 rounded-lg"><Mic size={14} className="text-blue-400" /></div>
                <h3 className="text-[10px] font-black text-blue-400 uppercase tracking-widest">AI Voice Generator</h3>
              </div>
              <div className="w-full h-24 bg-black/60 border border-white/10 rounded-2xl p-4 shadow-inner">
                <textarea 
                  value={voiceText}
                  onChange={setVoiceText}
                  placeholder="Script for high-fidelity neural synthesis..."
                  className="w-full h-full bg-transparent text-[11px] text-gray-300 outline-none resize-none placeholder-gray-600 font-medium"
                />
              </div>
              <button 
                onClick={handleVoiceGenerate}
                disabled={isGeneratingVoice || !voiceText}
                className="w-full py-3 bg-white/5 border border-white/10 hover:bg-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all disabled:opacity-30 group"
              >
                {isGeneratingVoice ? <Loader2 size={14} className="animate-spin text-blue-500" /> : <Volume2 size={14} className="group-hover:text-blue-400 transition-colors" />}
                Generate & Save
              </button>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};

const TabItem = ({ id, active, onClick, icon, label }: any) => (
  <button onClick={() => onClick(id)} className={`flex-1 min-w-[64px] py-4 flex flex-col items-center justify-center gap-1.5 transition-all relative ${active === id ? 'text-blue-500 bg-blue-500/5' : 'text-gray-500 hover:text-gray-400'}`}>
    {icon}
    <span className="text-[8px] font-black tracking-widest uppercase">{label}</span>
    {active === id && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 shadow-[0_0_10px_#3b82f6]" />}
  </button>
);

export default LeftPanel;
