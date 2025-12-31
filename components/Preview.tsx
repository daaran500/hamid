
import React, { useMemo, useRef, useState, useEffect } from 'react';
import { EditorState, Clip, ClipProperties, DesignElement } from '../types';
import { TIMELINE_KEYFRAME_ENGINE } from '../TIMELINE_KEYFRAME_ENGINE';
import { Play, Pause } from 'lucide-react';

interface PreviewProps {
  state: EditorState;
  setState: React.Dispatch<React.SetStateAction<EditorState>>;
  onPushHistory: () => void;
}

const Preview: React.FC<PreviewProps> = ({ state, setState, onPushHistory }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const effectInstances = useRef<Record<string, { instance: any, source: string }>>({});

  const CORE_GET_LIVE_PROPS = (target: Clip | DesignElement, currentTime: number, isClip: boolean): ClipProperties => {
    const relTime = isClip ? currentTime - (target as Clip).startTime : currentTime;
    const props = { ...target.properties };
    
    if (target.keyframes) {
      Object.keys(target.keyframes).forEach(key => {
        const propKey = key as keyof ClipProperties;
        if (typeof props[propKey] === 'number') {
          (props as any)[propKey] = TIMELINE_KEYFRAME_ENGINE.getInterpolatedValue(
            target.keyframes![propKey], 
            relTime, 
            props[propKey] as number
          );
        }
      });
    }
    return props;
  };

  /**
   * UNIFIED OVERLAY SYSTEM:
   * Clips are filtered by time and then sorted by their track's index.
   * We reverse the tracks array for rendering so that the TOP track in the UI 
   * is the LAST one drawn (appearing on top).
   */
  const activeClips = useMemo(() => {
    const trackOrder = [...state.tracks].reverse(); // Reverse so top tracks are rendered last (on top)
    
    return state.clips
      .filter(c => {
        const track = state.tracks.find(t => t.id === c.trackId);
        const isActive = state.currentTime >= c.startTime && state.currentTime <= c.startTime + c.duration;
        return isActive && track?.isVisible !== false;
      })
      .sort((a, b) => {
        const indexA = trackOrder.findIndex(t => t.id === a.trackId);
        const indexB = trackOrder.findIndex(t => t.id === b.trackId);
        return indexA - indexB;
      });
  }, [state.clips, state.currentTime, state.tracks]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameId: number;
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      activeClips.forEach(clip => {
        // Render Neural Effects (VFX Overlays)
        const script = clip.aiEffectScript?.trim();
        if (script) {
          if (!effectInstances.current[clip.id] || effectInstances.current[clip.id].source !== script) {
            try {
              let wrappedScript = script;
              if (script.startsWith('{') && !script.startsWith('(')) wrappedScript = `(${script})`;
              const effectObj = (0, eval)(wrappedScript); 
              if (effectObj && typeof effectObj.render === 'function') {
                effectInstances.current[clip.id] = { instance: effectObj, source: script };
              }
            } catch (e) {
              effectInstances.current[clip.id] = { instance: null, source: script };
            }
          }

          const effect = effectInstances.current[clip.id]?.instance;
          if (effect) {
            const relTime = state.currentTime - clip.startTime;
            const liveProps = CORE_GET_LIVE_PROPS(clip, state.currentTime, true);
            ctx.save();
            try {
              effect.render(ctx, relTime, canvas.width, canvas.height, liveProps);
            } catch (e) {}
            ctx.restore();
          }
        }
      });

      frameId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(frameId);
  }, [activeClips, state.currentTime]);

  const handlePlayToggle = () => {
    setState(p => ({ ...p, isPlaying: !p.isPlaying }));
  };

  return (
    <div className="h-[55%] bg-[#050508] flex flex-col items-center justify-center relative group overflow-hidden border-b border-white/5">
      <div className="absolute top-4 left-6 z-50 flex items-center gap-4">
         <div className="bg-black/80 backdrop-blur-xl px-4 py-1.5 rounded-lg border border-white/10 flex items-center gap-3">
            <span className="font-mono text-cyan-400 text-xs font-bold">
              {new Date(state.currentTime * 1000).toISOString().substr(14, 9)}
            </span>
         </div>
         <div className="bg-indigo-600/10 px-3 py-1.5 rounded-lg border border-indigo-500/20 text-[9px] font-black uppercase text-indigo-400 flex items-center gap-2">
           {state.isPlaying ? <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse" /> : null}
           LAYERED COMPOSING
         </div>
      </div>

      <div className="w-full h-full flex items-center justify-center relative p-12">
        <div 
          ref={containerRef}
          className="relative bg-black shadow-2xl overflow-hidden ring-1 ring-white/10"
          style={{ width: '100%', maxWidth: '85%', aspectRatio: '16/9' }}
          onMouseDown={() => setState(p => ({ ...p, selectedElementId: null }))}
        >
          {activeClips.map((clip, idx) => {
            const media = state.mediaPool.find(m => m.id === clip.mediaId);
            const liveProps = CORE_GET_LIVE_PROPS(clip, state.currentTime, true);
            
            // Stacking calculation
            const zIndex = idx * 10;

            return (
              <div 
                key={clip.id}
                style={{
                  position: 'absolute', width: '100%', height: '100%',
                  transform: `translate(${liveProps.positionX}px, ${liveProps.positionY}px) scale(${liveProps.scale}) rotate(${liveProps.rotation}deg)`,
                  opacity: liveProps.opacity,
                  filter: `brightness(${liveProps.brightness}%) contrast(${liveProps.contrast}%) saturate(${liveProps.saturation}%) blur(${liveProps.blur}px)`,
                  clipPath: liveProps.bgRemoved ? liveProps.bgMask : 'none',
                  zIndex: zIndex
                }}
                className={state.selectedClipId === clip.id ? 'outline outline-2 outline-blue-500 shadow-[0_0_40px_rgba(59,130,246,0.4)]' : ''}
              >
                {media?.thumbnail && <img src={media.thumbnail} className="w-full h-full object-cover" draggable={false} alt="" />}
                {media?.type === 'image' && media?.url && <img src={media.url} className="w-full h-full object-contain" draggable={false} alt="" />}
                {clip.type === 'subtitle' && (
                  <div className="w-full h-full flex items-end justify-center pb-12">
                     <span className="bg-black/60 px-4 py-1 rounded text-white text-lg font-bold border border-white/10">{clip.name}</span>
                  </div>
                )}
              </div>
            );
          })}
          {/* Neural Effect Layer - Synchronized with Stacking */}
          <canvas ref={canvasRef} width={1920} height={1080} className="absolute inset-0 w-full h-full pointer-events-none z-[1000]" />
        </div>
      </div>

      <div className="absolute bottom-8 flex items-center gap-6 bg-black/60 backdrop-blur-2xl px-10 py-3 rounded-full border border-white/10 opacity-0 group-hover:opacity-100 transition-all duration-300">
         <button onClick={handlePlayToggle} className="w-12 h-12 bg-indigo-600 hover:bg-indigo-500 rounded-full flex items-center justify-center shadow-xl active:scale-95 text-white">
            {state.isPlaying ? <Pause size={22}/> : <Play size={22} className="ml-1" />}
         </button>
      </div>
    </div>
  );
};

export default Preview;
