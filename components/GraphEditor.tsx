
import React, { useRef, useMemo, useState, useEffect } from 'react';
import { EditorState, Clip, Keyframe, ClipProperties } from '../types';
import { 
  X, 
  Plus, 
  Trash2, 
  Waves,
  MousePointer2,
  Magnet,
  ChevronRight,
  ChevronLeft,
  LineChart,
  Spline
} from 'lucide-react';

interface GraphEditorProps {
  state: EditorState;
  setState: React.Dispatch<React.SetStateAction<EditorState>>;
  clipId: string;
  property: keyof ClipProperties;
}

const GraphEditor: React.FC<GraphEditorProps> = ({ state, setState, clipId, property }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const clip = state.clips.find(c => c.id === clipId);
  const keyframes = clip?.keyframes?.[property] || [];

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectionBox, setSelectionBox] = useState<{ x: number, y: number, w: number, h: number } | null>(null);
  const [snapEnabled, setSnapEnabled] = useState(true);

  const pxPerSec = 160 * (state.zoom / 100);
  const editorHeight = 320;
  const paddingY = 60;

  const bounds = useMemo(() => {
    if (keyframes.length === 0) return { min: 0, max: 100 };
    let min = Math.min(...keyframes.map(k => k.value));
    let max = Math.max(...keyframes.map(k => k.value));
    if (min === max) { min -= 10; max += 10; }
    const range = max - min;
    return { min: min - range * 0.4, max: max + range * 0.4 };
  }, [keyframes]);

  const valueToY = (val: number) => {
    const range = bounds.max - bounds.min;
    const progress = (val - bounds.min) / range;
    return editorHeight - paddingY - (progress * (editorHeight - paddingY * 2));
  };

  const yToValue = (y: number) => {
    const availableHeight = editorHeight - paddingY * 2;
    const progress = 1 - (y - paddingY) / availableHeight;
    return bounds.min + progress * (bounds.max - bounds.min);
  };

  const handleBgMouseDown = (e: React.MouseEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const startX = e.clientX - rect.left + containerRef.current.scrollLeft;
    const startY = e.clientY - rect.top;

    if (!e.shiftKey) setSelectedIds([]);

    const onMove = (moveEvent: MouseEvent) => {
      const currentX = moveEvent.clientX - rect.left + containerRef.current!.scrollLeft;
      const currentY = moveEvent.clientY - rect.top;
      
      const x = Math.min(startX, currentX);
      const y = Math.min(startY, currentY);
      const w = Math.abs(currentX - startX);
      const h = Math.abs(currentY - startY);
      
      setSelectionBox({ x, y, w, h });

      const inside = keyframes.filter(k => {
        const kx = k.time * pxPerSec;
        const ky = valueToY(k.value);
        return kx >= x && kx <= x + w && ky >= y && ky <= y + h;
      }).map(k => k.id);
      
      setSelectedIds(prev => e.shiftKey ? Array.from(new Set([...prev, ...inside])) : inside);
    };

    const onUp = () => {
      setSelectionBox(null);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleHandleMouseDown = (e: React.MouseEvent, keyId: string, handleType: 'in' | 'out') => {
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    
    const targetKeyframe = keyframes.find(k => k.id === keyId)!;
    const originalHandle = handleType === 'in' ? 
      (targetKeyframe.handleIn || { x: -0.2, y: 0 }) : 
      (targetKeyframe.handleOut || { x: 0.2, y: 0 });

    const onMove = (moveEvent: MouseEvent) => {
      const dx = (moveEvent.clientX - startX) / pxPerSec;
      const valDelta = (bounds.max - bounds.min) * (-(moveEvent.clientY - startY) / (editorHeight - paddingY * 2));

      setState(prev => ({
        ...prev,
        clips: prev.clips.map(c => c.id === clipId ? {
          ...c,
          keyframes: {
            ...c.keyframes,
            [property]: (c.keyframes![property]!).map(k => {
              if (k.id !== keyId) return k;
              const prop = handleType === 'in' ? 'handleIn' : 'handleOut';
              return {
                ...k,
                easing: 'bezier',
                [prop]: {
                  x: originalHandle.x + dx,
                  y: originalHandle.y + valDelta
                }
              };
            })
          }
        } : c)
      }));
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleKeyframeMouseDown = (e: React.MouseEvent, keyId: string) => {
    e.stopPropagation();
    
    let currentSelection = [...selectedIds];
    if (!currentSelection.includes(keyId)) {
      currentSelection = e.shiftKey ? [...currentSelection, keyId] : [keyId];
      setSelectedIds(currentSelection);
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const originals = keyframes
      .filter(k => currentSelection.includes(k.id))
      .map(k => ({ id: k.id, time: k.time, value: k.value }));

    const onMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      const timeDelta = dx / pxPerSec;
      const valRange = bounds.max - bounds.min;
      const valDelta = (valRange * (-dy / (editorHeight - paddingY * 2)));

      setState(prev => {
        const targetClip = prev.clips.find(c => c.id === clipId);
        if (!targetClip) return prev;

        const kfs = [...(targetClip.keyframes?.[property] || [])];
        const newKfs = kfs.map(k => {
          if (!currentSelection.includes(k.id)) return k;
          const orig = originals.find(o => o.id === k.id)!;
          
          let newTime = orig.time + timeDelta;
          let newVal = orig.value + valDelta;

          if (snapEnabled) {
            newTime = Math.round(newTime * 30) / 30;
            newVal = Math.round(newVal * 100) / 100;
          }

          return { ...k, time: Math.max(0, Math.min(targetClip.duration, newTime)), value: newVal };
        }).sort((a, b) => a.time - b.time);

        return {
          ...prev,
          clips: prev.clips.map(c => c.id === clipId ? {
            ...c,
            keyframes: { ...c.keyframes, [property]: newKfs }
          } : c)
        };
      });
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const deleteKeyframe = (id: string) => {
    setState(prev => ({
      ...prev,
      clips: prev.clips.map(c => 
        c.id === clipId ? {
          ...c,
          keyframes: {
            ...c.keyframes,
            [property]: (c.keyframes![property] || []).filter(k => k.id !== id)
          }
        } : c
      )
    }));
    setSelectedIds(prev => prev.filter(sid => sid !== id));
  };

  const renderCurve = () => {
    if (keyframes.length < 2) return null;
    let d = `M ${keyframes[0].time * pxPerSec} ${valueToY(keyframes[0].value)}`;
    
    for (let i = 0; i < keyframes.length - 1; i++) {
      const k1 = keyframes[i];
      const k2 = keyframes[i + 1];
      const x1 = k1.time * pxPerSec;
      const y1 = valueToY(k1.value);
      const x2 = k2.time * pxPerSec;
      const y2 = valueToY(k2.value);
      const dx = x2 - x1;
      
      if (k1.easing === 'linear') {
        d += ` L ${x2} ${y2}`;
      } else {
        let cp1x, cp1y, cp2x, cp2y;

        if (k1.easing === 'bezier' && k1.handleOut && k2.handleIn) {
          cp1x = x1 + k1.handleOut.x * pxPerSec;
          cp1y = valueToY(k1.value + k1.handleOut.y);
          cp2x = x2 + k2.handleIn.x * pxPerSec;
          cp2y = valueToY(k2.value + k2.handleIn.y);
        } else {
          // Preset visual approximations
          switch (k1.easing) {
            case 'ease-in': 
              cp1x = x1 + dx * 0.42; cp1y = y1; cp2x = x2; cp2y = y2; break;
            case 'ease-out': 
              cp1x = x1; cp1y = y1; cp2x = x2 - dx * 0.42; cp2y = y2; break;
            case 'ease-in-out': 
              cp1x = x1 + dx * 0.42; cp1y = y1; cp2x = x2 - dx * 0.42; cp2y = y2; break;
            default:
              cp1x = x1 + dx * 0.33; cp1y = y1; cp2x = x2 - dx * 0.33; cp2y = y2;
          }
        }
        d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${x2} ${y2}`;
      }
    }
    return <path d={d} fill="none" stroke="#3b82f6" strokeWidth="2.5" className="drop-shadow-[0_0_12px_rgba(59,130,246,0.4)]" />;
  };

  const renderHandles = (k: Keyframe) => {
    const isSelected = selectedIds.includes(k.id);
    if (!isSelected) return null;

    const x = k.time * pxPerSec;
    const y = valueToY(k.value);
    
    const hIn = k.handleIn || { x: -0.2, y: 0 };
    const hOut = k.handleOut || { x: 0.2, y: 0 };

    return (
      <g key={`handles-${k.id}`}>
        {/* Handle Out */}
        <line 
          x1={x} y1={y} 
          x2={x + hOut.x * pxPerSec} y2={valueToY(k.value + hOut.y)} 
          stroke="#fbbf24" strokeWidth="1" strokeDasharray="4 2"
        />
        <circle 
          cx={x + hOut.x * pxPerSec} cy={valueToY(k.value + hOut.y)} 
          r="4" fill="#fbbf24" className="cursor-pointer hover:scale-150 transition-transform"
          onMouseDown={(e) => handleHandleMouseDown(e, k.id, 'out')}
        />

        {/* Handle In */}
        <line 
          x1={x} y1={y} 
          x2={x + hIn.x * pxPerSec} y2={valueToY(k.value + hIn.y)} 
          stroke="#fbbf24" strokeWidth="1" strokeDasharray="4 2"
        />
        <circle 
          cx={x + hIn.x * pxPerSec} cy={valueToY(k.value + hIn.y)} 
          r="4" fill="#fbbf24" className="cursor-pointer hover:scale-150 transition-transform"
          onMouseDown={(e) => handleHandleMouseDown(e, k.id, 'in')}
        />
      </g>
    );
  };

  if (!clip) return null;

  return (
    <div className="flex-1 bg-[#050508] flex flex-col min-h-0 relative border-t border-white/5 animate-in slide-in-from-bottom-4 duration-500">
      <div className="h-12 bg-[#0c0c14] border-b border-white/5 flex items-center px-6 justify-between shrink-0">
        <div className="flex items-center gap-6">
          <div className="p-2 bg-blue-500/10 text-blue-500 rounded-lg">
            <LineChart size={16} />
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-200">Graph Editor</span>
            <span className="text-[9px] font-bold text-blue-400 uppercase tracking-widest">{property}</span>
          </div>
          <div className="h-6 w-px bg-white/5 mx-2" />
          <button 
            onClick={() => setSnapEnabled(!snapEnabled)}
            className={`p-2 rounded-lg transition-all ${snapEnabled ? 'bg-blue-600 text-white shadow-[0_0_15px_rgba(59,130,246,0.5)]' : 'text-gray-500 hover:text-gray-300 bg-white/5'}`}
            title="Toggle Snapping"
          >
            <Magnet size={14} />
          </button>
        </div>
        <button 
          onClick={() => setState(prev => ({ ...prev, editingProperty: null }))}
          className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-gray-300 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
        >
          CLOSE <X size={14} />
        </button>
      </div>

      <div 
        ref={containerRef}
        className="flex-1 overflow-x-auto overflow-y-hidden custom-scrollbar relative bg-[#050508]"
        onMouseDown={handleBgMouseDown}
      >
        <div 
          className="relative h-full" 
          style={{ width: clip.duration * pxPerSec + 400 }}
        >
          <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-[0.05]">
            <defs>
              <pattern id="graph-grid" width={pxPerSec / 5} height={20} patternUnits="userSpaceOnUse">
                <path d={`M ${pxPerSec / 5} 0 L 0 0 0 20`} fill="none" stroke="white" strokeWidth="1"/>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#graph-grid)" />
          </svg>

          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            {renderCurve()}
            {keyframes.map(renderHandles)}
          </svg>

          {selectionBox && (
            <div 
              className="absolute border border-blue-500/50 bg-blue-500/10 pointer-events-none z-50 rounded-sm"
              style={{ left: selectionBox.x, top: selectionBox.y, width: selectionBox.w, height: selectionBox.h }}
            />
          )}

          {keyframes.map(k => {
            const isSelected = selectedIds.includes(k.id);
            return (
              <div
                key={k.id}
                className="absolute group z-30"
                style={{
                  left: k.time * pxPerSec,
                  top: valueToY(k.value)
                }}
              >
                <div
                  onMouseDown={(e) => handleKeyframeMouseDown(e, k.id)}
                  onContextMenu={(e) => { e.preventDefault(); deleteKeyframe(k.id); }}
                  className={`w-3.5 h-3.5 rotate-45 border-2 cursor-grab active:cursor-grabbing transition-all -translate-x-1/2 -translate-y-1/2 ${
                    isSelected 
                      ? 'bg-blue-400 border-white shadow-[0_0_20px_rgba(59,130,246,0.6)] scale-110 z-40' 
                      : 'bg-[#1e1e24] border-blue-600 hover:border-white hover:scale-125'
                  }`}
                />
                
                {isSelected && (
                  <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-[#0c0c14] border border-white/10 rounded-xl p-2 flex gap-1.5 z-50 shadow-2xl animate-in fade-in slide-in-from-top-2">
                    {(['linear', 'ease-in', 'ease-out', 'ease-in-out', 'bezier'] as const).map(eType => (
                      <button 
                        key={eType}
                        onClick={() => {
                          setState(prev => ({
                            ...prev,
                            clips: prev.clips.map(c => c.id === clipId ? {
                              ...c,
                              keyframes: {
                                ...c.keyframes,
                                [property]: (c.keyframes![property]!).map(kf => 
                                  selectedIds.includes(kf.id) ? { 
                                    ...kf, 
                                    easing: eType,
                                    handleIn: eType === 'bezier' ? (kf.handleIn || { x: -0.2, y: 0 }) : undefined,
                                    handleOut: eType === 'bezier' ? (kf.handleOut || { x: 0.2, y: 0 }) : undefined
                                  } : kf
                                )
                              }
                            } : c)
                          }));
                        }}
                        className={`px-3 py-1 text-[8px] font-black uppercase rounded-lg transition-all ${k.easing === eType ? 'bg-blue-600 text-white shadow-lg' : 'hover:bg-white/5 text-gray-500 hover:text-gray-300'}`}
                      >
                        {eType === 'bezier' ? 'BEZ' : eType.split('-').map(s => s[0]).join('')}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <div 
            className="absolute top-0 bottom-0 w-[2px] bg-red-600/60 z-40 pointer-events-none"
            style={{ left: (state.currentTime - clip.startTime) * pxPerSec }}
          >
            <div className="absolute top-0 left-[-5px] w-3 h-3 rounded-full bg-red-600 shadow-[0_0_12px_rgba(239,68,68,0.7)]" />
          </div>
        </div>
      </div>
      
      <div className="h-12 bg-[#0a0a0a] border-t border-white/5 flex items-center px-8 gap-8 shrink-0">
        <div className="flex items-center gap-6 text-[9px] font-black uppercase text-gray-500 tracking-[0.2em]">
           <div className="flex items-center gap-2"><MousePointer2 size={12} className="text-blue-500"/> Select / Lasso</div>
           <div className="flex items-center gap-2"><Spline size={12} className="text-[#fbbf24]"/> Drag Yellow Handles to Bend Curves</div>
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-2 text-[9px] font-mono text-gray-500">
          Value: <span className="text-blue-400">{bounds.min.toFixed(2)} - {bounds.max.toFixed(2)}</span>
        </div>
      </div>
    </div>
  );
};

export default GraphEditor;
