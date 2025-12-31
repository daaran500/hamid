
import React, { useRef, useState, useEffect, useCallback } from 'react';
import { EditorState, Clip, Track, Keyframe } from '../types';
import { 
  Lock, Unlock, Eye, EyeOff, Trash2, 
  Volume2, VolumeX, Split, Magnet, Plus, 
  ChevronRight, ChevronLeft, GripVertical, Star
} from 'lucide-react';
import { TimelineEngine } from '../services/timelineEngine';

interface TimelineProps {
  state: EditorState;
  setState: React.Dispatch<React.SetStateAction<EditorState>>;
  onDeleteClip: () => void;
  onSplitClip: (clipId: string, time: number) => void;
  onAddTrack: (type: 'video' | 'audio' | 'subtitle') => void;
  onDeleteTrack: (trackId: string) => void;
  onAddMediaAtPosition: (mediaId: string, trackId: string, startTime: number) => void;
  onMoveTrack: (from: number, to: number) => void;
}

const Timeline: React.FC<TimelineProps> = ({ 
  state, 
  setState, 
  onDeleteClip, 
  onSplitClip,
  onDeleteTrack,
  onAddMediaAtPosition,
  onMoveTrack
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const pxPerSec = 140 * (state.zoom / 100);
  const headerWidth = 200;

  const [scrubbing, setScrubbing] = useState(false);
  const [draggingClip, setDraggingClip] = useState<{ id: string, startX: number, originalStart: number, type: 'move' | 'trim-left' | 'trim-right' } | null>(null);
  const [draggedTrackIdx, setDraggedTrackIdx] = useState<number | null>(null);

  const handleScrub = useCallback((clientX: number) => {
    if (!scrollRef.current) return;
    const rect = scrollRef.current.getBoundingClientRect();
    const scrollLeft = scrollRef.current.scrollLeft;
    const x = clientX - rect.left - headerWidth + scrollLeft;
    const newTime = Math.max(0, x / pxPerSec);
    setState(p => ({ ...p, currentTime: newTime }));
  }, [pxPerSec, headerWidth, setState]);

  const handleDragStart = (e: React.MouseEvent, clip: Clip, type: 'move' | 'trim-left' | 'trim-right') => {
    e.stopPropagation();
    setDraggingClip({ id: clip.id, startX: e.clientX, originalStart: clip.startTime, type });
  };

  const handleGlobalMouseMove = useCallback((e: MouseEvent) => {
    if (scrubbing) {
      handleScrub(e.clientX);
      return;
    }

    if (draggingClip) {
      const deltaX = e.clientX - draggingClip.startX;
      const deltaTime = deltaX / pxPerSec;
      
      setState(prev => {
        const clip = prev.clips.find(c => c.id === draggingClip.id);
        if (!clip) return prev;

        let newClips = [...prev.clips];
        if (draggingClip.type === 'move') {
          let newStart = Math.max(0, draggingClip.originalStart + deltaTime);
          if (prev.snapEnabled) {
            newStart = TimelineEngine.getSnappedTime(newStart, prev.clips, clip.id, 10 / pxPerSec);
          }
          newClips = prev.clips.map(c => c.id === clip.id ? { ...c, startTime: newStart } : c);
        } else if (draggingClip.type === 'trim-left') {
          const newStart = Math.max(0, Math.min(draggingClip.originalStart + deltaTime, clip.startTime + clip.duration - 0.1));
          const durationDelta = clip.startTime - newStart;
          newClips = prev.clips.map(c => c.id === clip.id ? { ...c, startTime: newStart, duration: clip.duration + durationDelta } : c);
        } else if (draggingClip.type === 'trim-right') {
          const newDuration = Math.max(0.1, clip.duration + deltaTime);
          newClips = prev.clips.map(c => c.id === clip.id ? { ...c, duration: newDuration } : c);
        }
        return { ...prev, clips: newClips };
      });
    }
  }, [draggingClip, scrubbing, handleScrub, pxPerSec, setState]);

  useEffect(() => {
    const endDrag = () => {
      setDraggingClip(null);
      setScrubbing(false);
    };
    window.addEventListener('mousemove', handleGlobalMouseMove);
    window.addEventListener('mouseup', endDrag);
    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', endDrag);
    };
  }, [handleGlobalMouseMove]);

  const handleTrackDragStart = (idx: number) => setDraggedTrackIdx(idx);
  const handleTrackDrop = (targetIdx: number) => {
    if (draggedTrackIdx !== null && draggedTrackIdx !== targetIdx) {
      onMoveTrack(draggedTrackIdx, targetIdx);
    }
    setDraggedTrackIdx(null);
  };

  return (
    <div className="flex-1 bg-[#050508] flex flex-col min-h-0 relative select-none">
      
      {/* CapCut Style Control Bar */}
      <div className="h-10 bg-[#0c0c14] border-b border-white/10 flex items-center px-4 justify-between shrink-0 z-[70]">
        <div className="flex items-center gap-4">
          <button onClick={() => onSplitClip(state.selectedClipId || '', state.currentTime)} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[10px] font-black uppercase text-gray-300 border border-white/5 transition-all">
            <Split size={14} className="text-blue-400" /> Split
          </button>
          <button onClick={onDeleteClip} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[10px] font-black uppercase text-gray-300 border border-white/5 transition-all">
            <Trash2 size={14} className="text-red-400" /> Delete
          </button>
          <div className="h-4 w-px bg-white/10 mx-2" />
          <button 
            onClick={() => setState(p => ({ ...p, activeTool: p.activeTool === 'ripple' ? 'select' : 'ripple' }))} 
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all border ${state.activeTool === 'ripple' ? 'bg-orange-500/20 text-orange-400 border-orange-500/30' : 'bg-zinc-800 text-gray-500 border-white/5'}`}
            title="Auto Ripple Mode"
          >
            Ripple
          </button>
          <button onClick={() => setState(p => ({ ...p, snapEnabled: !p.snapEnabled }))} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all border ${state.snapEnabled ? 'bg-blue-600/20 text-blue-400 border-blue-500/30' : 'bg-zinc-800 text-gray-500 border-white/5'}`}>
            <Magnet size={14} /> Magnet
          </button>
        </div>
        <div className="flex items-center gap-4">
           <div className="flex items-center gap-2 px-3 py-1 bg-black/40 rounded-full border border-white/5">
              <span className="text-[10px] font-mono text-blue-500">{new Date(state.currentTime * 1000).toISOString().substr(11, 11)}</span>
           </div>
           <div className="flex items-center gap-1">
             <button onClick={() => setState(p => ({ ...p, zoom: Math.max(10, p.zoom - 10) }))} className="p-1 text-gray-500 hover:text-white"><ChevronLeft size={16}/></button>
             <button onClick={() => setState(p => ({ ...p, zoom: Math.min(200, p.zoom + 10) }))} className="p-1 text-gray-500 hover:text-white"><ChevronRight size={16}/></button>
           </div>
        </div>
      </div>

      <div 
        ref={scrollRef} 
        className="flex-1 overflow-auto custom-scrollbar relative" 
        onMouseDown={(e) => { 
          if (e.target === e.currentTarget) { 
            setScrubbing(true); 
            handleScrub(e.clientX); 
          } 
        }}
      >
        <div className="min-w-max relative flex flex-col" style={{ minHeight: '100%' }}>
          
          {/* Draggable Playhead Scrubber */}
          <div 
            className="absolute top-0 bottom-0 w-[2px] bg-white z-[90] cursor-ew-resize group" 
            style={{ left: headerWidth + (state.currentTime * pxPerSec) }}
            onMouseDown={(e) => {
              e.stopPropagation();
              setScrubbing(true);
            }}
          >
            {/* The Diamond Scrubber Handle indicated in the user's screenshot */}
            <div className="absolute top-0 left-[-6px] w-3 h-3 rotate-45 bg-white shadow-[0_0_10px_rgba(255,255,255,0.5)] group-hover:scale-125 transition-transform" />
            
            {/* Extended interaction area for the playhead line */}
            <div className="absolute top-0 bottom-0 left-[-4px] right-[-4px] opacity-0 hover:bg-white/5 transition-colors" />
          </div>

          <div className="flex flex-col">
            {state.tracks.map((track, idx) => (
              <div 
                key={track.id} 
                className={`flex min-h-[72px] border-b border-white/[0.03] group relative ${draggedTrackIdx === idx ? 'opacity-20' : ''}`}
                onDragOver={e => e.preventDefault()}
                onDrop={() => handleTrackDrop(idx)}
              >
                {/* Reorderable Track Header */}
                <div 
                  draggable 
                  onDragStart={() => handleTrackDragStart(idx)}
                  className="sticky left-0 w-[200px] bg-[#0c0c10] border-r border-white/5 z-40 px-4 flex flex-col justify-center gap-2 shadow-2xl cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <GripVertical size={12} className="text-zinc-700" />
                      <span className="text-[10px] font-black text-gray-400 uppercase tracking-tighter">
                        {idx === 0 ? <span className="text-indigo-400">Front Layer</span> : `Layer ${state.tracks.length - idx}`}
                      </span>
                    </div>
                    <button onClick={() => onDeleteTrack(track.id)} className="opacity-0 group-hover:opacity-100 p-1 text-zinc-600 hover:text-red-500 transition-opacity"><Trash2 size={10}/></button>
                  </div>
                  <div className="flex items-center gap-2">
                    <TrackControl active={track.isMuted} icon={track.isMuted ? <VolumeX size={10}/> : <Volume2 size={10}/>} />
                    <TrackControl active={track.isVisible} icon={track.isVisible ? <Eye size={10}/> : <EyeOff size={10}/>} />
                    <TrackControl active={track.isLocked} icon={track.isLocked ? <Lock size={10}/> : <Unlock size={10}/>} />
                    <div className="flex-1" />
                    <div className={`text-[8px] font-black px-1.5 py-0.5 rounded ${idx === 0 ? 'bg-indigo-500/20 text-indigo-400' : 'bg-zinc-800 text-zinc-500'}`}>
                      {idx === 0 ? 'TOP' : 'OVERLAY'}
                    </div>
                  </div>
                </div>

                <div 
                  className="flex-1 relative h-[72px] bg-zinc-950/20"
                  style={{ width: 3600 * pxPerSec }}
                  onDragOver={e => e.preventDefault()}
                  onDrop={e => {
                    const mid = e.dataTransfer.getData('mid');
                    if (!mid) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    onAddMediaAtPosition(mid, track.id, (e.clientX - rect.left) / pxPerSec);
                  }}
                >
                  {state.clips.filter(c => c.trackId === track.id).map(clip => {
                    const isSelected = state.selectedClipId === clip.id;
                    const keyframes = clip.keyframes || {};
                    const keyframeTimes = Array.from(new Set((Object.values(keyframes).flat() as Keyframe[]).map(k => k.time)));

                    return (
                      <div 
                        key={clip.id}
                        onMouseDown={(e) => { if (e.button === 0) handleDragStart(e, clip, 'move'); setState(p => ({ ...p, selectedClipId: clip.id })); }}
                        className={`absolute top-2 bottom-2 rounded-md border flex flex-col cursor-pointer transition-all ${isSelected ? 'bg-indigo-600/40 border-indigo-400 z-30 shadow-[0_0_20px_rgba(99,102,241,0.3)]' : 'bg-zinc-800/80 border-white/5 hover:border-white/10'}`}
                        style={{ left: clip.startTime * pxPerSec, width: clip.duration * pxPerSec }}
                      >
                         <div className="flex-1 flex items-center px-2 overflow-hidden relative">
                           {track.type === 'video' && (
                             <div className="absolute inset-0 opacity-10 pointer-events-none flex">
                                {[...Array(Math.ceil(clip.duration))].map((_, i) => <div key={i} className="h-full w-12 border-r border-black" />)}
                             </div>
                           )}
                           <span className="text-[9px] font-black uppercase truncate tracking-tighter relative z-10">{clip.name}</span>
                           <div className="ml-auto flex items-center gap-1 relative z-10">
                              {clip.aiEffectScript && <Star size={10} className="text-yellow-400 animate-pulse" />}
                           </div>
                         </div>
                         
                         <div className="absolute bottom-1 left-0 right-0 h-1 flex pointer-events-none px-1">
                            {keyframeTimes.map(t => (
                              <div 
                                key={t} 
                                className="absolute w-1.5 h-1.5 rotate-45 bg-white shadow-[0_0_4px_white]" 
                                style={{ left: `${(t / clip.duration) * 100}%` }}
                              />
                            ))}
                         </div>

                         {isSelected && (
                           <>
                             <div onMouseDown={(e) => handleDragStart(e, clip, 'trim-left')} className="absolute left-0 top-0 bottom-0 w-1.5 bg-indigo-500 rounded-l-md cursor-ew-resize" />
                             <div onMouseDown={(e) => handleDragStart(e, clip, 'trim-right')} className="absolute right-0 top-0 bottom-0 w-1.5 bg-indigo-500 rounded-r-md cursor-ew-resize" />
                           </>
                         )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            <button onClick={() => setState(p => ({ ...p, tracks: [...p.tracks, { id: `T_${Date.now()}`, name: 'New Overlay', type: 'video', isMuted: false, isLocked: false, isVisible: true, isSolo: false }] }))} className="flex h-12 ml-[200px] border-b border-white/5 items-center px-6 gap-2 text-[9px] font-black text-zinc-600 hover:text-indigo-400 transition-colors uppercase">
              <Plus size={12} /> New Overlay Track
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const TrackControl = ({ active, icon }: any) => (
  <div className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${active ? 'bg-indigo-600 text-white' : 'text-zinc-600 hover:bg-white/5'}`}>
    {icon}
  </div>
);

export default Timeline;
