
import React from 'react';
import { EditorState } from '../types';
import Preview from './Preview';
import Timeline from './Timeline';
import GraphEditor from './GraphEditor';
import StoryboardGrid from './StoryboardGrid';

interface CenterAreaProps {
  state: EditorState;
  setState: React.Dispatch<React.SetStateAction<EditorState>>;
  onDeleteClip: (ripple?: boolean) => void;
  onSplitClip: (clipId: string, time: number) => void;
  onAddTrack: (type: 'video' | 'audio' | 'subtitle') => void;
  onDeleteTrack: (trackId: string) => void;
  onPushHistory: () => void;
  onAddMediaAtPosition: (mediaId: string, trackId: string, startTime: number) => void;
  onMoveTrack: (from: number, to: number) => void;
  onShowNotification: (msg: string, type?: any) => void;
}

const CenterArea: React.FC<CenterAreaProps> = ({ 
  state, 
  setState, 
  onDeleteClip, 
  onSplitClip, 
  onAddTrack, 
  onDeleteTrack,
  onPushHistory,
  onAddMediaAtPosition,
  onMoveTrack,
  onShowNotification
}) => {
  return (
    <div className="flex-1 flex flex-col bg-[#050505] relative overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col">
        {state.activeMode === 'storyboard' ? (
          <StoryboardGrid 
            state={state} 
            setState={setState} 
            onShowNotification={onShowNotification} 
          />
        ) : (
          <>
            <Preview 
              state={state} 
              setState={setState} 
              onPushHistory={onPushHistory}
            />
            
            {state.editingProperty && state.selectedClipId ? (
              <GraphEditor 
                state={state}
                setState={setState}
                clipId={state.selectedClipId}
                property={state.editingProperty}
              />
            ) : (
              <Timeline 
                state={state} 
                setState={setState} 
                onDeleteClip={onDeleteClip}
                onSplitClip={onSplitClip}
                onAddTrack={onAddTrack}
                onDeleteTrack={onDeleteTrack}
                onAddMediaAtPosition={onAddMediaAtPosition}
                onMoveTrack={onMoveTrack}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default CenterArea;
