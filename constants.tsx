
import { Track, MediaItem, ClipProperties } from './types';

export const INITIAL_TRACKS: Track[] = [
  // Fixed: Added missing isSolo property to meet Track type requirements
  { id: 'V3', name: 'Video 3', type: 'video', isMuted: false, isLocked: false, isVisible: true, isSolo: false },
  { id: 'V2', name: 'Video 2', type: 'video', isMuted: false, isLocked: false, isVisible: true, isSolo: false },
  { id: 'V1', name: 'Video 1', type: 'video', isMuted: false, isLocked: false, isVisible: true, isSolo: false },
  { id: 'A1', name: 'Audio 1', type: 'audio', isMuted: false, isLocked: false, isVisible: true, isSolo: false },
  { id: 'A2', name: 'Audio 2', type: 'audio', isMuted: false, isLocked: false, isVisible: true, isSolo: false },
  { id: 'A3', name: 'Audio 3', type: 'audio', isMuted: false, isLocked: false, isVisible: true, isSolo: false },
  { id: 'S1', name: 'Subtitle 1', type: 'subtitle', isMuted: false, isLocked: false, isVisible: true, isSolo: false },
];

export const DEFAULT_CLIP_PROPERTIES: ClipProperties = {
  positionX: 0,
  positionY: 0,
  scale: 1,
  rotation: 0,
  opacity: 1,
  volume: 1,
  pan: 0,
  speed: 1,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  hue: 0,
  blur: 0,
  vibrance: 100
};

export const SAMPLE_MEDIA: MediaItem[] = [
  { id: 'm1', name: 'cinematic_drone.mp4', type: 'video', duration: 15.5, url: 'https://picsum.photos/seed/drone/1280/720', thumbnail: 'https://picsum.photos/seed/drone/400/225' },
  { id: 'm2', name: 'landscape_view.mp4', type: 'video', duration: 12.0, url: 'https://picsum.photos/seed/landscape/1280/720', thumbnail: 'https://picsum.photos/seed/landscape/400/225' },
  { id: 'm3', name: 'forest_walk.mp4', type: 'video', duration: 24.5, url: 'https://picsum.photos/seed/forest/1280/720', thumbnail: 'https://picsum.photos/seed/forest/400/225' },
  { id: 'm4', name: 'jazz_bgm.mp3', type: 'audio', duration: 180, url: '', thumbnail: 'https://picsum.photos/seed/jazz/400/225' },
  { id: 'm5', name: 'branding_logo.png', type: 'image', duration: 5, url: 'https://picsum.photos/seed/logo/200/200', thumbnail: 'https://picsum.photos/seed/logo/400/225' },
];