
export type MediaType = 'video' | 'audio' | 'image' | 'ai-generated' | 'subtitle' | 'shape' | 'chart' | '3d' | 'sticker' | 'gif' | 'effect';

export type EditorTool = 'select' | 'razor' | 'ripple' | 'slip' | 'slide' | 'pen' | 'hand' | 'text' | 'shape';

export interface Keyframe {
  id: string;
  time: number;
  value: number;
  easing: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'bezier';
  handleIn?: { x: number, y: number };
  handleOut?: { x: number, y: number };
}

export interface DesignElement {
  id: string;
  type: 'text' | 'shape' | 'image' | 'chart' | '3d-model';
  name: string;
  content: string;
  properties: ClipProperties;
  keyframes?: Record<string, Keyframe[]>;
  zIndex: number;
  isVisible: boolean;
  isLocked: boolean;
  blendMode?: 'normal' | 'multiply' | 'screen' | 'overlay' | 'additive';
}

export interface AIArtifact {
  id: string;
  type: 'vfx' | 'image' | 'speech' | 'sfx' | 'chart' | 'particles' | 'mask' | 'effect';
  prompt: string;
  result: string; // Base64 or code string
  timestamp: number;
  name: string;
}

export interface MediaItem {
  id: string;
  name: string;
  type: MediaType;
  url: string; 
  code?: string; 
  duration: number;
  thumbnail?: string;
  tags?: string[];
  smartObjectId?: string;
}

export interface ColorWheel {
  hue: number;
  saturation: number;
  luminance: number;
}

export interface ClipProperties {
  positionX: number;
  positionY: number;
  scale: number;
  rotation: number;
  opacity: number;
  volume: number;
  pan: number;
  speed: number;
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;
  blur: number;
  vibrance: number;
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  fontSize?: number;
  fontWeight?: string;
  bgRemoved?: boolean;
  bgMask?: string; 
  shadows?: ColorWheel;
  midtones?: ColorWheel;
  highlights?: ColorWheel;
  lut?: string;
}

export interface Clip {
  id: string;
  mediaId?: string;
  trackId: string;
  startTime: number;
  duration: number;
  name: string;
  type: 'media' | 'slide' | 'design' | 'vfx' | 'subtitle' | 'transition' | 'sound';
  properties: ClipProperties;
  keyframes?: Record<string, Keyframe[]>;
  designElements?: DesignElement[];
  aiEffectScript?: string;
}

export interface Track {
  id: string;
  name: string;
  type: 'video' | 'audio' | 'subtitle';
  isMuted: boolean;
  isLocked: boolean;
  isVisible: boolean;
  isSolo: boolean;
}

export type WorkspaceMode = 'video' | 'presentation' | 'design' | 'mobile' | 'storyboard';

export interface ExportPreset {
  id: string;
  name: string;
  format: string;
  videoCodec: string;
  audioCodec: string;
  resolution: string;
  frameRate: number;
  bitrate: string;
}

export interface ExportJob {
  id: string;
  status: 'idle' | 'exporting' | 'completed' | 'error';
  progress: number;
  logs: string[];
  startTime?: number;
  endTime?: number;
}

export interface EditorState {
  clips: Clip[];
  tracks: Track[];
  mediaPool: MediaItem[];
  aiArtifacts: AIArtifact[];
  currentTime: number;
  selectedClipId: string | null;
  selectedElementId: string | null;
  activeTool: EditorTool;
  activeMode: WorkspaceMode;
  isPlaying: boolean;
  isProcessing: boolean;
  zoom: number;
  aspectRatio: string;
  resolution: string;
  frameRate: number;
  colorSpace: string;
  editingProperty: keyof ClipProperties | null;
  showSafeMargins: boolean;
  snapEnabled: boolean;
  exportStatus: 'idle' | 'configuring' | 'exporting' | 'completed' | 'error';
  exportProgress: number;
}

export interface Snapshot {
  id: string;
  projectId: string;
  timestamp: number;
  data: ProjectData;
  author: string;
  message: string;
}

export interface ProjectData {
  id?: string;
  name?: string;
  version: string;
  state: Partial<EditorState>;
  mediaPool: MediaItem[];
  created?: number;
  modified?: number;
}

export interface GDBEvent {
  type: string;
  payload?: any;
}
