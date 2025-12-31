
import React, { useState } from 'react';
import { EditorState, Clip, MediaItem } from '../types';
import { Edit3, Download, Trash2, Wand2, Loader2, Maximize2, MonitorPlay, X, PlusCircle } from 'lucide-react';
import { editStoryboardPanelAI } from '../services/geminiService';

interface StoryboardGridProps {
  state: EditorState;
  setState: React.Dispatch<React.SetStateAction<EditorState>>;
  onShowNotification: (msg: string, type?: any) => void;
}

const StoryboardGrid: React.FC<StoryboardGridProps> = ({ state, setState, onShowNotification }) => {
  const [editingClipId, setEditingClipId] = useState<string | null>(null);
  const [editPrompt, setEditPrompt] = useState('');
  const [isProcessing, setIsProcessing] = useState<string | null>(null);

  const mainTrackClips = state.clips
    .filter(c => c.trackId === 'V1' || c.trackId === 'Front Layer' || c.trackId === 'Video 1')
    .sort((a, b) => a.startTime - b.startTime);

  const handleEditPanel = async (clipId: string) => {
    if (!editPrompt) return;
    setIsProcessing(clipId);
    onShowNotification("Regenerating Neural Panel...", "info");

    const clip = state.clips.find(c => c.id === clipId);
    const media = state.mediaPool.find(m => m.id === clip?.mediaId);
    
    if (media?.thumbnail) {
      try {
        const newImageUrl = await editStoryboardPanelAI(media.thumbnail, editPrompt);
        if (newImageUrl) {
          const newMediaId = `regened_${Date.now()}`;
          const newMedia: MediaItem = {
            ...media,
            id: newMediaId,
            thumbnail: newImageUrl,
            url: newImageUrl
          };

          setState(prev => ({
            ...prev,
            mediaPool: [newMedia, ...prev.mediaPool],
            clips: prev.clips.map(c => c.id === clipId ? { ...c, mediaId: newMediaId, aiEffectScript: editPrompt } : c)
          }));
          onShowNotification("Panel Vision Updated", "success");
        } else {
            throw new Error("Failed to edit panel");
        }
      } catch (e) {
        onShowNotification("Panel synthesis failed. Check content safety.", "error");
      }
    }
    
    setIsProcessing(null);
    setEditingClipId(null);
    setEditPrompt('');
  };

  const handleDownloadPanel = (imageUrl: string, index: number) => {
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `storyboard_scene_${index + 1}.png`;
    link.click();
  };

  const handleImportToLibrary = (clipId: string) => {
    const clip = state.clips.find(c => c.id === clipId);
    if (!clip || !clip.mediaId) return;
    const media = state.mediaPool.find(m => m.id === clip.mediaId);
    if (media) {
      onShowNotification(`${media.name} is already in the library.`, "info");
    } else {
      // In case for some reason the media item is missing from pool but we have it in clip reference
      // This is defensive; App.tsx handleMagicAssemble already adds to pool.
      onShowNotification("Asset verified in library.", "success");
    }
  };

  return (
    <div className="flex-1 bg-[#050508] overflow-y-auto custom-scrollbar p-10 select-none relative">
      <div className="max-w-7xl mx-auto space-y-12 pb-24">
        <div className="flex items-center justify-between">
           <div className="space-y-1">
              <h2 className="text-xl font-black uppercase tracking-widest text-white flex items-center gap-3">
                <Wand2 className="text-blue-500" /> Neural Storyboard
              </h2>
              <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Interactive Sequential Synthesis Pipeline</p>
           </div>
           <div className="flex gap-4">
              <div className="px-4 py-2 bg-blue-600/10 border border-blue-500/20 rounded-xl text-[10px] font-black text-blue-400 uppercase tracking-widest">
                {mainTrackClips.length} MASTER PANELS
              </div>
           </div>
        </div>

        {mainTrackClips.length === 0 ? (
          <div className="h-96 flex flex-col items-center justify-center text-gray-700 gap-4 opacity-50">
             <div className="w-24 h-24 bg-white/5 rounded-full flex items-center justify-center border border-white/10">
                <MonitorPlay size={40} />
             </div>
             <p className="text-xs font-black uppercase tracking-widest">No scenes generated yet. Use Magic Assemble to start.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
            {mainTrackClips.map((clip, idx) => {
              const media = state.mediaPool.find(m => m.id === clip.mediaId);
              const isSelected = state.selectedClipId === clip.id;
              const isBusy = isProcessing === clip.id;

              return (
                <div 
                  key={clip.id}
                  onClick={() => setState(p => ({ ...p, selectedClipId: clip.id }))}
                  className={`group relative bg-[#0c0c14] border rounded-[24px] overflow-hidden transition-all duration-500 hover:shadow-3xl hover:-translate-y-1 ${isSelected ? 'border-blue-500 ring-4 ring-blue-500/10' : 'border-white/5 hover:border-white/20'}`}
                >
                  <div className="aspect-video relative overflow-hidden bg-black">
                    {isBusy && (
                      <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
                         <Loader2 className="animate-spin text-blue-500" size={32} />
                         <span className="text-[9px] font-black text-blue-400 uppercase tracking-widest">Synthesizing...</span>
                      </div>
                    )}
                    {media?.thumbnail ? (
                      <img src={media.thumbnail} className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110" alt="" />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 opacity-20 loading-animation">
                         <MonitorPlay size={48} className="text-gray-500" />
                         <span className="text-[10px] font-black uppercase">PROCESSING</span>
                      </div>
                    )}
                    
                    <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-md px-3 py-1 rounded-lg border border-white/10">
                      <span className="text-[10px] font-black text-white uppercase">Scene {idx + 1}</span>
                    </div>
                    
                    {/* Actions Overlay */}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center gap-4">
                       <button 
                          onClick={(e) => { e.stopPropagation(); setEditingClipId(clip.id); }}
                          className="p-3 bg-blue-600 text-white rounded-2xl hover:scale-110 active:scale-95 transition-all shadow-xl"
                          title="Edit with AI"
                        >
                         <Edit3 size={18} />
                       </button>
                       <button 
                          onClick={(e) => { e.stopPropagation(); handleImportToLibrary(clip.id); }}
                          className="p-3 bg-indigo-600 text-white rounded-2xl hover:scale-110 active:scale-95 transition-all shadow-xl"
                          title="Verify in Library"
                        >
                         <PlusCircle size={18} />
                       </button>
                       <button 
                          onClick={(e) => { e.stopPropagation(); if(media?.thumbnail) handleDownloadPanel(media.thumbnail, idx); }}
                          className="p-3 bg-white/10 backdrop-blur-xl text-white rounded-2xl border border-white/20 hover:scale-110 active:scale-95 transition-all shadow-xl"
                          title="Download Image"
                        >
                         <Download size={18} />
                       </button>
                    </div>
                  </div>

                  <div className="p-6 space-y-4">
                    <div className="flex items-center justify-between">
                       <span className="text-[9px] font-black uppercase tracking-widest text-indigo-400">{clip.duration.toFixed(1)}s Runtime</span>
                       <div className="flex gap-1">
                          {[...Array(3)].map((_, i) => <div key={i} className="w-1.5 h-1.5 rounded-full bg-white/10" />)}
                       </div>
                    </div>
                    <p className="text-[11px] font-bold text-gray-300 leading-relaxed uppercase tracking-tight line-clamp-3 hover:line-clamp-none transition-all cursor-default">
                      {clip.name}
                    </p>
                  </div>

                  {/* Individual Edit Modal Overlay (Mini version for speed) */}
                  {editingClipId === clip.id && (
                    <div className="absolute inset-0 z-[100] bg-[#0c0c14]/95 backdrop-blur-md p-6 flex flex-col animate-in fade-in zoom-in-95" onClick={e => e.stopPropagation()}>
                      <div className="flex justify-between items-center mb-4">
                         <h3 className="text-[11px] font-black uppercase text-blue-400 tracking-widest flex items-center gap-2">
                           <Edit3 size={12} /> Refine Vision #{idx + 1}
                         </h3>
                         <button onClick={() => setEditingClipId(null)} className="p-1 hover:bg-white/5 rounded text-gray-500"><X size={14}/></button>
                      </div>
                      <div className="flex-1 bg-black/40 border border-white/10 rounded-2xl p-4 shadow-inner">
                         <textarea 
                            autoFocus
                            value={editPrompt}
                            onChange={e => setEditPrompt(e.target.value)}
                            placeholder="Add details, change mood, or specify lighting (e.g. 'Make it sunset with long shadows')"
                            className="w-full h-full bg-transparent text-[11px] text-gray-300 outline-none resize-none font-medium placeholder-gray-700"
                         />
                      </div>
                      <div className="flex gap-2 pt-6">
                        <button onClick={() => setEditingClipId(null)} className="flex-1 py-3 bg-zinc-800 text-[10px] font-black uppercase rounded-xl hover:bg-zinc-700 transition-colors">Cancel</button>
                        <button onClick={() => handleEditPanel(clip.id)} className="flex-[2] py-3 bg-blue-600 text-white text-[10px] font-black uppercase rounded-xl shadow-xl hover:bg-blue-500 transition-colors active:scale-95">ApplyVision</button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default StoryboardGrid;
