export interface PhotoInput {
  id: string;
  originalPath: string;
  clipPath?: string;
  durationInSeconds: number;
}

export interface VideoConfig {
  title: string;
  dedication: string;
  photos: PhotoInput[];
  musicPath: string | null;
  fps: number;
  width: number;
  height: number;
}
