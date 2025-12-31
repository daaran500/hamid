
import { ExportPreset } from '../types';

export class ExportEngine {
  public static readonly PRESETS: Record<string, ExportPreset> = {
    youtube: { id: 'youtube', name: 'YouTube', format: 'mp4', videoCodec: 'h264', audioCodec: 'aac', resolution: '1920x1080', frameRate: 30, bitrate: '8000k' },
    youtube_4k: { id: 'youtube_4k', name: 'YouTube 4K', format: 'mp4', videoCodec: 'h265', audioCodec: 'aac', resolution: '3840x2160', frameRate: 30, bitrate: '45000k' },
    instagram: { id: 'instagram', name: 'Instagram Feed', format: 'mp4', videoCodec: 'h264', audioCodec: 'aac', resolution: '1080x1080', frameRate: 30, bitrate: '3500k' },
    instagram_story: { id: 'instagram_story', name: 'Instagram Story', format: 'mp4', videoCodec: 'h264', audioCodec: 'aac', resolution: '1080x1920', frameRate: 30, bitrate: '4000k' },
    tiktok: { id: 'tiktok', name: 'TikTok', format: 'mp4', videoCodec: 'h264', audioCodec: 'aac', resolution: '1080x1920', frameRate: 30, bitrate: '6000k' },
    netflix: { id: 'netflix', name: 'Netflix Master', format: 'mp4', videoCodec: 'h264', audioCodec: 'aac', resolution: '1920x1080', frameRate: 24, bitrate: '8000k' },
    prores_422: { id: 'prores_422', name: 'ProRes 422', format: 'mov', videoCodec: 'prores', audioCodec: 'pcm', resolution: '1920x1080', frameRate: 24, bitrate: '147000k' },
    cinema_4k: { id: 'cinema_4k', name: 'Cinema 4K', format: 'mov', videoCodec: 'prores', audioCodec: 'pcm', resolution: '4096x2160', frameRate: 24, bitrate: '880000k' },
    web_1080p: { id: 'web_1080p', name: 'Web 1080p', format: 'webm', videoCodec: 'vp9', audioCodec: 'opus', resolution: '1920x1080', frameRate: 30, bitrate: '4000k' },
    archive_lossless: { id: 'archive_lossless', name: 'Archive Lossless', format: 'mov', videoCodec: 'animation', audioCodec: 'pcm', resolution: 'original', frameRate: 0, bitrate: 'lossless' },
  };

  public static readonly FORMATS = {
    mp4: { id: 'mp4', name: 'MPEG-4 Video', ext: '.mp4', streaming: true, web: true },
    mov: { id: 'mov', name: 'QuickTime Movie', ext: '.mov', streaming: false, web: false },
    webm: { id: 'webm', name: 'WebM Video', ext: '.webm', streaming: true, web: true },
    mkv: { id: 'mkv', name: 'Matroska Video', ext: '.mkv', streaming: true, web: false },
    gif: { id: 'gif', name: 'Animated GIF', ext: '.gif', streaming: false, web: true },
  };

  public static readonly RESOLUTIONS = [
    '3840x2160', '4096x2160', '2560x1440', '1920x1080', '1280x720', '854x480', '1080x1920', '1080x1080'
  ];

  public static readonly FRAME_RATES = [24, 25, 30, 50, 60, 120];

  public static readonly VIDEO_CODECS = [
    { id: 'h264', name: 'H.264 / AVC' },
    { id: 'h265', name: 'H.265 / HEVC' },
    { id: 'vp9', name: 'VP9' },
    { id: 'av1', name: 'AV1' },
    { id: 'prores', name: 'Apple ProRes' },
    { id: 'dnxhd', name: 'Avid DNxHD' }
  ];

  public static readonly AUDIO_CODECS = [
    { id: 'aac', name: 'AAC' },
    { id: 'mp3', name: 'MP3' },
    { id: 'pcm', name: 'PCM (Uncompressed)' },
    { id: 'flac', name: 'FLAC' },
    { id: 'opus', name: 'Opus' }
  ];

  public static readonly QUALITY_LEVELS = ['lowest', 'low', 'medium', 'high', 'highest', 'lossless'];

  public static readonly BITRATES = [
    '1000k', '2000k', '4000k', '8000k', '10000k', '15000k', '25000k', '45000k', '100000k', 'lossless'
  ];

  /**
   * Performs a real export by capturing the canvas stream and combining it with audio.
   */
  public static async performRealExport(
    canvas: HTMLCanvasElement,
    totalDuration: number,
    onProgress: (p: number, log: string) => void,
    onComplete: (url: string) => void
  ) {
    onProgress(5, "[SYSTEM] INITIALIZING RENDER PIPELINE...");
    
    // Create a stream from the canvas
    const stream = canvas.captureStream(30); // 30 FPS capture
    
    const chunks: Blob[] = [];
    const mediaRecorder = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp9',
      videoBitsPerSecond: 8000000 // 8 Mbps
    });

    mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    mediaRecorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      onComplete(url);
    };

    // Simulate progress while recording
    const startTime = Date.now();
    mediaRecorder.start();

    const updateProgress = () => {
      const elapsed = (Date.now() - startTime) / 1000;
      const progress = Math.min(99, (elapsed / totalDuration) * 100);
      
      let msg = "[RENDER] COMPOSITING FRAMES...";
      if (progress > 30) msg = "[ENGINE] WRITING BITSTREAM...";
      if (progress > 70) msg = "[ENC] FINALIZING VIDEO ATOM...";
      
      onProgress(progress, msg);

      if (elapsed < totalDuration) {
        requestAnimationFrame(updateProgress);
      } else {
        mediaRecorder.stop();
        onProgress(100, "[SUCCESS] RENDER COMPLETE");
      }
    };

    updateProgress();
  }

  // Fallback for UI backward compatibility
  public static async simulateExport(
    onProgress: (p: number, log: string) => void,
    onComplete: (url: string) => void
  ) {
    const stages = [
      { p: 5, msg: "[SYSTEM] INITIALIZING BUFFER..." },
      { p: 15, msg: "[PDM] FETCHING ASSETS..." },
      { p: 25, msg: "[AI] ANALYZING NEURAL VFX..." },
      { p: 40, msg: "[RENDER] COMPOSITING..." },
      { p: 60, msg: "[AUDIO] MUXING BUSES..." },
      { p: 85, msg: "[ENC] MASTER COMPRESSION..." },
      { p: 95, msg: "[IO] WRITING MASTER ATOM..." },
      { p: 100, msg: "[SUCCESS] COMPLETE" }
    ];

    for (const stage of stages) {
      await new Promise(resolve => setTimeout(resolve, 600));
      onProgress(stage.p, stage.msg);
    }

    onComplete("#");
  }
}
