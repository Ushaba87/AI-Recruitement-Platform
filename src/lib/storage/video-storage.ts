import fs from 'fs';
import path from 'path';

export type InterviewMediaType = 'video' | 'audio';

const mediaExtensions: Record<InterviewMediaType, Record<string, string>> = {
  video: {
    'video/webm': 'webm',
    'video/mp4': 'mp4',
  },
  audio: {
    'audio/webm': 'webm',
    'audio/ogg': 'ogg',
    'audio/mp4': 'mp4',
    'audio/mpeg': 'mp3',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
  },
};

/** Pick a safe file extension from the actual media type, with the uploaded name as fallback. */
export function getInterviewMediaExtension(
  fileName: string,
  mimeType: string,
  mediaType: InterviewMediaType
): string {
  const normalizedMimeType = mimeType.split(';', 1)[0].trim().toLowerCase();
  const fromMimeType = mediaExtensions[mediaType][normalizedMimeType];
  if (fromMimeType) return fromMimeType;

  const fromFileName = path.extname(fileName).slice(1).toLowerCase();
  const allowedExtensions = mediaType === 'audio'
    ? new Set(['webm', 'ogg', 'mp4', 'm4a', 'mp3', 'wav'])
    : new Set(['webm', 'mp4']);
  return allowedExtensions.has(fromFileName) ? fromFileName : 'webm';
}

/** Return the correct browser playback type for a stored interview recording. */
export function getInterviewMediaContentType(fileName: string): string {
  const extension = path.extname(fileName).slice(1).toLowerCase();
  const isAudio = /_audio\./i.test(fileName);
  if (isAudio) {
    if (extension === 'mp4' || extension === 'm4a') return 'audio/mp4';
    if (extension === 'ogg') return 'audio/ogg';
    if (extension === 'mp3') return 'audio/mpeg';
    if (extension === 'wav') return 'audio/wav';
    return 'audio/webm';
  }
  return extension === 'mp4' ? 'video/mp4' : 'video/webm';
}

/**
 * Video & Audio Recording Storage Service
 * Persists candidate interview audio/video recordings securely in protected non-public storage.
 */
export class VideoStorageService {
  /**
   * Save recorded audio/video buffer to protected storage directory
   */
  async uploadVideo(
    candidateId: string,
    interviewId: string,
    questionId: string,
    buffer?: Buffer,
    mediaType: InterviewMediaType = 'video',
    fileExtension = 'webm'
  ): Promise<string | null> {
    if (!buffer || buffer.length === 0) {
      return null;
    }

    const filename = `rec_${interviewId}_${questionId}_${mediaType}.${fileExtension}`;
    const secureRefPath = `/api/recordings/${filename}`;

    try {
      // Save to non-public private uploads directory to prevent unauthenticated direct access
      const uploadDir = path.join(process.cwd(), 'private', 'uploads', 'recordings');
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      const fullPath = path.join(uploadDir, filename);
      fs.writeFileSync(fullPath, buffer);
      return secureRefPath;
    } catch (err) {
      console.warn(`Could not write ${mediaType} recording buffer to disk:`, err);
      return null;
    }
  }

  async getVideoUrl(videoRef: string): Promise<string> {
    if (!videoRef) return '';
    return videoRef;
  }

  async deleteVideo(videoRef: string): Promise<boolean> {
    if (!videoRef) return false;
    try {
      const filename = path.basename(videoRef);
      const privatePath = path.join(process.cwd(), 'private', 'uploads', 'recordings', filename);
      const publicPath = path.join(process.cwd(), 'public', 'uploads', 'recordings', filename);

      if (fs.existsSync(privatePath)) {
        fs.unlinkSync(privatePath);
      }
      if (fs.existsSync(publicPath)) {
        fs.unlinkSync(publicPath);
      }
      return true;
    } catch (e) {
      return false;
    }
  }
}

export const videoStorage = new VideoStorageService();
