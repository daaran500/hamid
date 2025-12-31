
import React, { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Blob } from '@google/genai';
import { X, Mic, MicOff, Volume2, Bot, Loader2, Sparkles } from 'lucide-react';
import { EditorState } from '../types';

interface LiveDirectorProps {
  onClose: () => void;
  state: EditorState;
}

const LiveDirector: React.FC<LiveDirectorProps> = ({ onClose, state }) => {
  const [isActive, setIsActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [transcription, setTranscription] = useState<string[]>([]);
  const [isModelSpeaking, setIsModelSpeaking] = useState(false);
  
  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // Decoding functions for raw PCM
  const decode = (base64: string) => {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  };

  const decodeAudioData = async (
    data: Uint8Array,
    ctx: AudioContext,
    sampleRate: number,
    numChannels: number,
  ): Promise<AudioBuffer> => {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

    for (let channel = 0; channel < numChannels; channel++) {
      const channelData = buffer.getChannelData(channel);
      for (let i = 0; i < frameCount; i++) {
        channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
      }
    }
    return buffer;
  };

  const encode = (bytes: Uint8Array) => {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  const createBlob = (data: Float32Array): Blob => {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
      int16[i] = data[i] * 32768;
    }
    return {
      data: encode(new Uint8Array(int16.buffer)),
      mimeType: 'audio/pcm;rate=16000',
    };
  };

  const startSession = async () => {
    setIsConnecting(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const inputContext = new AudioContext({ sampleRate: 16000 });
      const outputNode = audioContextRef.current.createGain();
      outputNode.connect(audioContextRef.current.destination);

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            setIsActive(true);
            setIsConnecting(false);
            const source = inputContext.createMediaStreamSource(stream);
            const scriptProcessor = inputContext.createScriptProcessor(4096, 1, 1);
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              sessionPromise.then(session => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputContext.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio && audioContextRef.current) {
              setIsModelSpeaking(true);
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, audioContextRef.current.currentTime);
              const audioBuffer = await decodeAudioData(decode(base64Audio), audioContextRef.current, 24000, 1);
              const source = audioContextRef.current.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(outputNode);
              source.onended = () => {
                sourcesRef.current.delete(source);
                if (sourcesRef.current.size === 0) setIsModelSpeaking(false);
              };
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              sourcesRef.current.add(source);
            }

            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => s.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              setIsModelSpeaking(false);
            }

            if (message.serverContent?.outputTranscription) {
               setTranscription(prev => [...prev.slice(-3), `Director: ${message.serverContent?.outputTranscription?.text}`]);
            }
          },
          onclose: () => setIsActive(false),
          onerror: (e) => {
            console.error("Live Assistant Error:", e);
            setIsActive(false);
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          outputAudioTranscription: {},
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
          systemInstruction: `You are Aether, a creative director for a high-end video editor. 
          The user is currently editing a project with ${state.clips.length} clips and ${state.tracks.length} tracks.
          Help them brainstorm scenes, write scripts, suggest LUTs, or explain how to use tools like Ripple Edit or the Graph Editor.
          Be professional, encouraging, and deeply technical about film theory.`
        }
      });

      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error("Failed to connect live assistant", err);
      setIsConnecting(false);
    }
  };

  useEffect(() => {
    return () => {
      if (sessionRef.current) sessionRef.current.close();
      if (audioContextRef.current) audioContextRef.current.close();
    };
  }, []);

  return (
    <div className="bg-[#0c0c14] border border-indigo-500/30 rounded-3xl shadow-3xl flex flex-col overflow-hidden animate-in slide-in-from-top-4">
      <div className="p-4 bg-indigo-600/10 border-b border-white/5 flex items-center justify-between">
         <div className="flex items-center gap-3">
            <div className="relative">
               <Bot size={18} className="text-indigo-400" />
               {isActive && <div className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-500 rounded-full animate-ping" />}
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400">Assistant Director</span>
         </div>
         <button onClick={onClose} className="text-zinc-500 hover:text-white"><X size={16}/></button>
      </div>

      <div className="p-6 flex flex-col items-center gap-6">
         {!isActive ? (
           <div className="text-center space-y-4">
              <div className="p-6 bg-white/5 rounded-full inline-block mb-2">
                 <Sparkles size={32} className="text-indigo-500/50" />
              </div>
              <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest leading-relaxed">
                 Open a real-time voice session to brainstorm your next cinematic masterpiece.
              </p>
              <button 
                onClick={startSession}
                disabled={isConnecting}
                className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] shadow-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isConnecting ? <Loader2 size={16} className="animate-spin" /> : <Mic size={16} />}
                {isConnecting ? 'ESTABLISHING...' : 'START SESSION'}
              </button>
           </div>
         ) : (
           <div className="w-full space-y-4">
              <div className="flex flex-col items-center gap-4 py-4">
                 <div className={`w-20 h-20 rounded-full bg-indigo-600/10 border-2 border-indigo-500/20 flex items-center justify-center relative ${isModelSpeaking ? 'scale-110 shadow-[0_0_30px_rgba(99,102,241,0.3)]' : ''} transition-all duration-500`}>
                    <Volume2 size={32} className={`${isModelSpeaking ? 'text-indigo-400 animate-pulse' : 'text-zinc-600'}`} />
                    {isModelSpeaking && (
                       <div className="absolute inset-0 rounded-full border-4 border-indigo-500 animate-ping opacity-20" />
                    )}
                 </div>
                 <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest animate-pulse">Director is listening...</span>
              </div>
              
              <div className="h-24 bg-black/40 border border-white/5 rounded-2xl p-4 overflow-y-auto custom-scrollbar">
                 {transcription.length === 0 ? (
                    <p className="text-[9px] text-zinc-700 italic text-center py-4">"Hey Aether, how should I color grade the drone shot?"</p>
                 ) : (
                    <div className="space-y-2">
                       {transcription.map((t, i) => (
                          <div key={i} className="text-[9px] font-medium text-zinc-300 border-l border-indigo-500/30 pl-2 py-1 leading-relaxed">{t}</div>
                       ))}
                    </div>
                 )}
              </div>

              <button 
                onClick={() => {
                   if (sessionRef.current) sessionRef.current.close();
                   setIsActive(false);
                }}
                className="w-full py-3 bg-red-600/10 hover:bg-red-600/20 text-red-500 border border-red-500/30 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all"
              >
                DISCONNECT DIRECTOR
              </button>
           </div>
         )}
      </div>
      
      <div className="px-6 py-3 bg-black/20 border-t border-white/5 flex items-center justify-center gap-2">
         <Mic size={10} className="text-zinc-600" />
         <span className="text-[8px] font-black text-zinc-600 uppercase tracking-widest">Powered by Gemini Live API v2.5</span>
      </div>
    </div>
  );
};

export default LiveDirector;
