
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  EditorState, Clip, Track, ClipProperties, MediaItem, 
  ProjectData, ExportPreset, WorkspaceMode
} from './types';
import { INITIAL_TRACKS, SAMPLE_MEDIA, DEFAULT_CLIP_PROPERTIES } from './constants';
import Header from './components/Header';
import LeftPanel from './components/LeftPanel';
import CenterArea from './components/CenterArea';
import RightPanel from './components/RightPanel';
import Notification from './components/Notification';
import ExportModal from './components/ExportModal';
import { TimelineEngine } from './services/timelineEngine';
import { projectManager } from './services/projectManager';
import { ExportEngine } from './services/exportEngine';
import { assembleStoryboardFromScript, browseWebAssets, generateAIImage } from './services/geminiService';

const App: React.FC = () => {
  const [state, setState] = useState<EditorState>({
    clips: [],
    tracks: INITIAL_TRACKS,
    mediaPool: SAMPLE_MEDIA,
    aiArtifacts: [],
    currentTime: 0,
    selectedClipId: null,
    selectedElementId: null,
    activeTool: 'select',
    activeMode: 'video',
    isPlaying: false,
    isProcessing: false,
    zoom: 100,
    aspectRatio: '16:9',
    resolution: '1920x1080',
    frameRate: 24,
    colorSpace: 'rec709',
    editingProperty: null,
    showSafeMargins: false,
    snapEnabled: true,
    exportStatus: 'idle',
    exportProgress: 0
  });

  const [notification, setNotification] = useState<{message: string, type: 'success'|'error'|'info'|'warning'} | null>(null);
  const [exportUrl, setExportUrl] = useState<string | null>(null);
  const stateRef = useRef(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const showNotification = useCallback((message: string, type: 'success'|'error'|'info'|'warning' = 'info') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  }, []);

  const handleUpdateClipProperty = (clipId: string, prop: keyof ClipProperties, val: any) => {
    setState(prev => ({
      ...prev,
      clips: prev.clips.map(c => c.id === clipId ? { ...c, properties: { ...c.properties, [prop]: val } } : c)
    }));
  };

  const handleDelete = useCallback(() => {
    setState(prev => {
      if (!prev.selectedClipId) return prev;
      const remainingClips = prev.clips.filter(c => c.id !== prev.selectedClipId);
      const mainTrackId = prev.tracks.find(t => t.type === 'video' || t.name.includes('Video 1'))?.id;
      const finalClips = prev.activeTool === 'ripple' 
        ? TimelineEngine.closeGaps(remainingClips, mainTrackId || '') 
        : remainingClips;

      return { ...prev, clips: finalClips, selectedClipId: null };
    });
    showNotification("Asset Removed", "info");
  }, [showNotification]);

  const handleSplitClip = useCallback((clipId: string, time: number) => {
    setState(prev => {
      const clip = prev.clips.find(c => c.id === clipId);
      if (!clip) return prev;
      const relTime = time - clip.startTime;
      if (relTime <= 0.05 || relTime >= clip.duration - 0.05) return prev;

      const first = { ...clip, duration: relTime };
      const second = { ...clip, id: `c_${Date.now()}`, startTime: time, duration: clip.duration - relTime };
      return { ...prev, clips: [...prev.clips.filter(c => c.id !== clipId), first, second], selectedClipId: second.id };
    });
  }, []);

  const handleMoveTrack = (fromIndex: number, toIndex: number) => {
    setState(prev => ({
      ...prev,
      tracks: TimelineEngine.reorderTracks(prev.tracks, fromIndex, toIndex)
    }));
    showNotification("Track Layer Reordered", "success");
  };

  const handleAddMediaToTimeline = (mediaId: string, trackId?: string, start?: number) => {
    const media = state.mediaPool.find(m => m.id === mediaId);
    if (!media) return;
    const newClip: Clip = {
      id: `c_${Date.now()}`,
      mediaId,
      trackId: trackId || (media.type === 'audio' ? 'A1' : 'V1'),
      startTime: start ?? state.currentTime,
      duration: media.duration,
      name: media.name,
      type: 'media',
      properties: { ...DEFAULT_CLIP_PROPERTIES },
      aiEffectScript: media.code || undefined
    };
    setState(prev => ({ ...prev, clips: [...prev.clips, newClip], selectedClipId: newClip.id }));
    showNotification(`Added ${media.name}`, 'success');
  };

  const handleAddMediaToPool = (item: MediaItem) => {
    setState(p => ({ ...p, mediaPool: [item, ...p.mediaPool] }));
  };

  const handleMagicAssemble = async (
    script: string, 
    enhanced: boolean, 
    aspectRatio: "1:1" | "3:4" | "4:3" | "9:16" | "16:9",
    style: string
  ) => {
    try {
      const scenes = await assembleStoryboardFromScript(script, enhanced);
      if (scenes.length === 0) {
        showNotification("Failed to parse storyboard scenes", "error");
        return;
      }

      let currentTime = 0;
      const newClips: Clip[] = [];
      const newMediaItems: MediaItem[] = [];

      showNotification(`Generating ${scenes.length} AI Scenes (${style || 'Natural'})...`, 'info');

      for (const scene of scenes) {
        let mediaId = `placeholder_${Date.now()}_${Math.random()}`;
        
        if (enhanced) {
           const imageUrl = await generateAIImage(scene.description, aspectRatio, style);
           if (imageUrl) {
              const item: MediaItem = {
                id: `ai_scene_${Date.now()}_${Math.random()}`,
                name: scene.title,
                type: 'ai-generated',
                url: imageUrl,
                thumbnail: imageUrl,
                duration: scene.duration
              };
              newMediaItems.push(item);
              mediaId = item.id;
           }
        } else {
           const assets = await browseWebAssets(scene.searchQuery);
           const asset = assets[0];
           if (asset) {
             newMediaItems.push(asset);
             mediaId = asset.id;
           }
        }

        newClips.push({
          id: `c_magic_${Date.now()}_${Math.random()}`,
          mediaId: mediaId,
          trackId: 'V1', 
          startTime: currentTime,
          duration: scene.duration,
          name: scene.title,
          type: 'media',
          properties: { ...DEFAULT_CLIP_PROPERTIES }
        });

        currentTime += scene.duration;
      }

      setState(prev => ({
        ...prev,
        clips: [...prev.clips, ...newClips],
        mediaPool: [...newMediaItems, ...prev.mediaPool]
      }));
    } catch (error) {
      console.error(error);
      showNotification("Assembly encountered a neural error", "error");
    }
  };

  const manualSave = useCallback(async () => {
    const s = stateRef.current;
    let proj = projectManager.currentProject;
    if (!proj) {
      const name = prompt("Project Name:", "Untitled Sequence") || "Untitled Sequence";
      proj = await projectManager.createProject(name, s);
    } else {
      proj.state = s;
      proj.mediaPool = s.mediaPool;
    }
    await projectManager.saveProject(proj);
    showNotification(`Project Saved (v${proj.version})`, 'success');
  }, [showNotification]);

  const handleLoadProject = useCallback((project: ProjectData) => {
    if (project.state) {
      setState(prev => ({
        ...prev,
        ...project.state,
        mediaPool: project.mediaPool || prev.mediaPool,
        isPlaying: false, 
        currentTime: project.state.currentTime || 0
      }));
      projectManager.currentProject = project;
      showNotification(`Project "${project.name}" Loaded`, 'success');
    }
  }, [showNotification]);

  const handleStartExport = (settings: ExportPreset) => {
    const previewCanvas = document.querySelector('canvas');
    if (!previewCanvas) {
      showNotification("Preview engine not detected for export", "error");
      return;
    }

    const totalDuration = state.clips.reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0) || 5;

    setState(prev => ({ ...prev, exportStatus: 'exporting', exportProgress: 0, isPlaying: true, currentTime: 0 }));
    
    ExportEngine.performRealExport(
      previewCanvas,
      totalDuration,
      (progress, log) => {
        setState(prev => ({ ...prev, exportProgress: progress }));
      },
      (url) => {
        setExportUrl(url);
        setState(prev => ({ ...prev, exportStatus: 'completed', exportProgress: 100, isPlaying: false }));
        showNotification("Master Render Complete", "success");
      }
    );
  };

  const handleDownloadMaster = () => {
    if (exportUrl) {
      const a = document.createElement('a');
      a.href = exportUrl;
      a.download = `Master_Export_${Date.now()}.webm`;
      a.click();
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
        const s = stateRef.current;
        let proj = projectManager.currentProject;
        if (proj) {
            proj.state = s;
            proj.mediaPool = s.mediaPool;
            projectManager.saveProject(proj);
            showNotification(`Auto-Saved (v${proj.version})`, 'info');
        }
    }, 60000); 
    return () => clearInterval(interval);
  }, [showNotification]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.metaKey || e.ctrlKey) && e.key === 'b') {
        e.preventDefault();
        if (state.selectedClipId) handleSplitClip(state.selectedClipId, state.currentTime);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        manualSave();
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setState(p => ({ ...p, isPlaying: !p.isPlaying }));
      } else if (e.code === 'Delete' || e.code === 'Backspace') {
        handleDelete();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleDelete, handleSplitClip, manualSave, state.selectedClipId, state.currentTime]);

  useEffect(() => {
    let af: number;
    let last = performance.now();
    const loop = () => {
      if (state.isPlaying) {
        const now = performance.now();
        const delta = (now - last) / 1000;
        last = now;
        setState(p => {
          if (p.currentTime >= 3600) return { ...p, isPlaying: false, currentTime: 0 };
          return { ...p, currentTime: p.currentTime + delta };
        });
      } else {
        last = performance.now();
      }
      af = requestAnimationFrame(loop);
    };
    af = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(af);
  }, [state.isPlaying]);

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#050508] text-[#f0f0f0] font-sans">
      <Header 
        state={state} 
        setState={setState} 
        onExport={() => setState(p => ({ ...p, exportStatus: 'configuring' }))} 
        onSave={manualSave} 
        onAddMediaToPool={handleAddMediaToPool}
      />
      <div className="flex flex-1 overflow-hidden relative">
        <LeftPanel 
          state={state}
          onAddMedia={handleAddMediaToTimeline} 
          onShowNotification={showNotification} 
          mediaPool={state.mediaPool} 
          setMediaPool={(p) => setState(prev => ({ ...prev, mediaPool: p }))}
          onImport={(d) => setState(p => ({ ...p, ...d.state }))}
          onLoadSavedProject={handleLoadProject}
          onMagicAssemble={handleMagicAssemble}
          onSetMode={(m) => setState(p => ({ ...p, activeMode: m }))}
          onExportProject={async () => {
            const proj = projectManager.currentProject;
            if (proj) {
              const data = await projectManager.exportProject(proj);
              const blob = new Blob([data], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${proj.name}_export.json`;
              a.click();
              showNotification("Project JSON Exported", "success");
            } else {
              showNotification("No project loaded to export", "warning");
            }
          }}
        />
        <CenterArea 
          state={state} 
          setState={setState} 
          onDeleteClip={handleDelete}
          onSplitClip={handleSplitClip}
          onAddTrack={() => {}}
          onDeleteTrack={(tid) => setState(p => ({ ...p, tracks: p.tracks.filter(t => t.id !== tid) }))}
          onPushHistory={() => {}} 
          onAddMediaAtPosition={handleAddMediaToTimeline}
          onMoveTrack={handleMoveTrack}
          onShowNotification={showNotification}
        />
        <RightPanel 
          state={state} 
          setState={setState} 
          onDeleteClip={handleDelete}
          onUpdateClipProperty={handleUpdateClipProperty} 
          onShowNotification={showNotification} 
          onAddMediaToPool={handleAddMediaToPool}
          onAddAIArtifact={(a) => setState(p => ({ ...p, aiArtifacts: [a, ...p.aiArtifacts] }))}
        />
      </div>
      {state.exportStatus !== 'idle' && (
        <ExportModal 
          progress={state.exportProgress} 
          status={state.exportStatus} 
          onClose={() => { setState(p => ({ ...p, exportStatus: 'idle', exportProgress: 0 })); setExportUrl(null); }} 
          onStartExport={handleStartExport}
          onDownload={handleDownloadMaster}
        />
      )}
      {notification && <Notification message={notification.message} type={notification.type} />}
    </div>
  );
};

export default App;
