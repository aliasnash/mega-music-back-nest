import { registerAs } from '@nestjs/config';

export default registerAs('storage', () => ({
  root: process.env.STORAGE_ROOT ?? '/var/www/megamusic',
  publicPrefix: process.env.STORAGE_PUBLIC_PREFIX ?? 'content/music',
  topsCoverPrefix: process.env.STORAGE_TOPS_COVER_PREFIX ?? 'covers',
  defaultTrackCoverPath:
    process.env.STORAGE_DEFAULT_TRACK_COVER_PATH ?? 'content/covers/stub.jpg',
}));
