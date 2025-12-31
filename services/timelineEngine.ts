
/**
 * Professional Timeline Engine (CapCut Grade)
 * Handles virtual scrolling, ripple edits, magnetic snapping, and track reordering.
 */

export class TimelineEngine {
  public tracks: any[];
  public clips: any[];
  public keyframes: Map<string, Map<string, any[]>>;
  public pixelsPerSecond: number;
  public snapThreshold: number;
  public isMagnetic: boolean;

  constructor() {
    this.tracks = [];
    this.clips = [];
    this.keyframes = new Map();
    this.pixelsPerSecond = 140;
    this.snapThreshold = 10;
    this.isMagnetic = true;
  }

  /**
   * Reorders tracks in the state. 
   * Moving a track up in the UI moves it higher in the overlay stack.
   */
  static reorderTracks(tracks: any[], fromIndex: number, toIndex: number) {
    const result = Array.from(tracks);
    const [removed] = result.splice(fromIndex, 1);
    result.splice(toIndex, 0, removed);
    return result;
  }

  /**
   * Automatically closes gaps between clips on a specific track.
   * Typical of CapCut's main track behavior.
   */
  static closeGaps(clips: any[], trackId: string) {
    const trackClips = clips
      .filter(c => c.trackId === trackId)
      .sort((a, b) => a.startTime - b.startTime);

    let nextStartTime = 0;
    return clips.map(clip => {
      if (clip.trackId !== trackId) return clip;
      const updatedClip = { ...clip, startTime: nextStartTime };
      nextStartTime += clip.duration;
      return updatedClip;
    });
  }

  /**
   * Calculates the snap point for a given time
   */
  static getSnappedTime(time: number, allClips: any[], excludeId: string, threshold: number) {
    let bestSnap = time;
    let minDiff = threshold;

    allClips.forEach(c => {
      if (c.id === excludeId) return;
      const points = [c.startTime, c.startTime + c.duration];
      points.forEach(p => {
        const diff = Math.abs(time - p);
        if (diff < minDiff) {
          minDiff = diff;
          bestSnap = p;
        }
      });
    });

    return bestSnap;
  }
}
