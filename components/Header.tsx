
import React, { useState, useRef, useEffect } from 'react';
import { EditorState, EditorTool, MediaItem } from '../types';
import { 
  MousePointer2, Scissors, Hand, Atom, 
  Download, Magnet, Grid3X3,
  ArrowLeftRight, Repeat, PenTool, Radio, Zap, Save, Loader2, Mic
} from 'lucide-react';
import { projectManager } from '../services/projectManager';

interface HeaderProps {
  state: EditorState;
  setState: React.Dispatch<React.SetStateAction<EditorState>>;
  onExport: () => void;
  onSave: () => void;
  onAddMediaToPool: (item: MediaItem) => void;
}

const Header: React.FC<HeaderProps> = ({ state, setState, onExport, onSave, onAddMediaToPool }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordTime, setRecordTime] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isRecording) {
      timerRef.current = window.setInterval(() => {
        setRecordTime(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      setRecordTime(0);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isRecording]);

  const tools: { id: EditorTool; icon: React.ReactNode; label: string }[] = [
    { id: 'select', icon: <MousePointer2 size={16}/>, label: 'Select (V)' },
    { id: 'razor', icon: <Scissors size={16}/>, label: 'Razor (C)' },
    { id: 'ripple', icon: <ArrowLeftRight size={16}/>, label: 'Ripple (B)' },
    { id: 'slip', icon: <Repeat size={16}/>, label: 'Slip (Y)' },
    { id: 'slide', icon: <ArrowLeftRight size={16}/>, label: 'Slide (U)' },
    { id: 'pen', icon: <PenTool size={16}/>, label: 'Pen (P)' },
    { id: 'hand', icon: <Hand size={16}/>, label: 'Hand (H)' },
  ];

  const handleRecord = async () => {
    if (!isRecording) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
        mediaRecorderRef.current = recorder;
        chunksRef.current = [];
        startTimeRef.current = Date.now();

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };

        recorder.onstop = async () => {
          const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
          const duration = (Date.now() - startTimeRef.current) / 1000;
          
          const reader = new FileReader();
          reader.readAsDataURL(blob);
          reader.onloadend = () => {
            const base64data = reader.result as string;
            const newItem: MediaItem = {
              id: `rec_${Date.now()}`,
              name: `Record ${new Date().toLocaleTimeString()}`,
              type: 'audio',
              url: base64data,
              duration: Math.max(1, duration),
              thumbnail: 'https://img.icons8.com/ios-filled/50/3b82f6/microphone.png',
              tags: ['recorded']
            };
            onAddMediaToPool(newItem);
          };

          stream.getTracks().forEach(track => track.stop());
        };

        recorder.start();
        setIsRecording(true);
      } catch (err) {
        console.error("Microphone access denied", err);
        alert("Microphone access is required for recording.");
      }
    } else {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <header className="h-14 bg-[#0c0c14] border-b border-white/5 flex items-center px-6 shrink-0 z-50 shadow-2xl relative">
      <div className="flex items-center gap-4 w-[240px]">
        <div className="p-2 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl">
          <Zap size={20} className="text-white" />
        </div>
        <div className="flex flex-col">
            <span className="text-[10px] font-black tracking-widest text-white uppercase">AETHER PRO</span>
            {projectManager.currentProject && (
                <span className="text-[8px] font-bold text-gray-500 uppercase truncate max-w-[120px]">
                    {projectManager.currentProject.name} (v{projectManager.currentProject.version})
                </span>
            )}
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center gap-1 bg-black/40 p-1 rounded-xl">
        {tools.map(tool => (
          <button
            key={tool.id}
            title={tool.label}
            onClick={() => setState(prev => ({ ...prev, activeTool: tool.id }))}
            className={`p-2 rounded-lg transition-all ${state.activeTool === tool.id ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'}`}
          >
            {tool.icon}
          </button>
        ))}
        <div className="w-px h-5 bg-white/10 mx-2" />
        <button 
          onClick={() => setState(p => ({ ...p, snapEnabled: !p.snapEnabled }))}
          className={`p-2 rounded-lg transition-all ${state.snapEnabled ? 'text-blue-400 bg-blue-400/10' : 'text-gray-500'}`}
          title="Toggle Snapping"
        >
          <Magnet size={16} />
        </button>
        <button 
          onClick={() => setState(p => ({ ...p, showSafeMargins: !p.showSafeMargins }))}
          className={`p-2 rounded-lg transition-all ${state.showSafeMargins ? 'text-blue-400 bg-blue-400/10' : 'text-gray-500'}`}
          title="Safe Margins"
        >
          <Grid3X3 size={16} />
        </button>
      </div>

      <div className="flex items-center gap-4 w-[400px] justify-end">
        <div className="flex items-center gap-2">
           {isRecording && <span className="text-[10px] font-mono text-red-500 font-black animate-pulse">{formatTime(recordTime)}</span>}
           <button 
            onClick={handleRecord}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 border ${isRecording ? 'bg-red-600/10 border-red-500/50 text-red-500 animate-pulse' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'}`}
          >
            {isRecording ? <div className="w-2 h-2 bg-red-600 rounded-full" /> : <Mic size={14} />}
            {isRecording ? 'RECORDING...' : 'REC AUDIO'}
          </button>
        </div>
        
        <div className="flex items-center gap-4 px-4 border-l border-white/5">
          <select 
            value={state.aspectRatio} 
            onChange={e => setState(p => ({ ...p, aspectRatio: e.target.value }))}
            className="bg-transparent text-[10px] font-bold text-blue-400 outline-none cursor-pointer"
          >
            <option value="16:9">16:9</option>
            <option value="9:16">9:16</option>
            <option value="1:1">1:1</option>
          </select>
        </div>

        <div className="flex gap-2">
            <button 
              onClick={onSave}
              title="Save Project (Cmd+S)"
              className="p-3 bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white rounded-xl transition-all border border-white/5 active:scale-95"
            >
              <Save size={16} />
            </button>
            <button 
              onClick={onExport}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-500 rounded-xl text-white text-[11px] font-black uppercase tracking-widest transition-all shadow-xl flex items-center gap-2 active:scale-95"
            >
              <Download size={14} /> EXPORT
            </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
