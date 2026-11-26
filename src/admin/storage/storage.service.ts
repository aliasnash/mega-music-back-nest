import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { promises as fs } from 'fs';
import * as path from 'path';
import { FfmpegService } from './ffmpeg.service';

@Injectable()
export class StorageService {
    private readonly logger = new Logger(StorageService.name);
    private readonly storageRoot: string;
    private readonly publicPrefix: string;
    private readonly topsCoverPrefix: string;
    readonly defaultTrackCoverPath: string;

    constructor(
        private readonly configService: ConfigService,
        private readonly ffmpegService: FfmpegService,
    ) {
        this.storageRoot = this.configService.get<string>('STORAGE_ROOT', '/var/www/megamusic');
        this.publicPrefix = this.configService.get<string>('STORAGE_PUBLIC_PREFIX', 'content/music');
        this.topsCoverPrefix = this.configService.get<string>('STORAGE_TOPS_COVER_PREFIX', 'covers');
        this.defaultTrackCoverPath = this.configService.get<string>('STORAGE_DEFAULT_TRACK_COVER_PATH', 'content/covers/stub.jpg');
    }

    /**
     * Физический путь: {STORAGE_ROOT}/{songerName}/{fileName}
     * Относительный путь в БД: {publicPrefix}/{songerName}/{fileName}
     */
    async saveArtistFile(songerName: string, fileName: string, buffer: Buffer): Promise<string> {
        const safeSonger = this.sanitizeSegment(songerName);
        const safeFileName = this.sanitizeFileName(fileName);
        const artistDir = path.join(this.storageRoot, safeSonger);

        await fs.mkdir(artistDir, { recursive: true });

        const absolutePath = path.join(artistDir, safeFileName);
        await fs.writeFile(absolutePath, buffer);

        const relativePath = `${this.publicPrefix}/${safeSonger}/${safeFileName}`;
        this.logger.log(`Saved file: ${absolutePath} -> ${relativePath}`);
        return relativePath;
    }

    /**
     * Сохраняет MP3 и конвертирует в SLN (одинаковое имя):
     * {STORAGE_ROOT}/{songerName}/{fileName}.mp3
     * {STORAGE_ROOT}/{songerName}/{fileName}.sln
     * В БД: {publicPrefix}/{songerName}/{fileName} (без расширения)
     */
    async saveArtistAudio(songerName: string, baseFileName: string, buffer: Buffer): Promise<string> {
        const safeSonger = this.sanitizeSegment(songerName);
        const safeBaseName = this.sanitizeSegment(baseFileName);
        const artistDir = path.join(this.storageRoot, safeSonger);

        await fs.mkdir(artistDir, { recursive: true });

        const absoluteMp3Path = path.join(artistDir, `${safeBaseName}.mp3`);
        const absoluteSlnPath = path.join(artistDir, `${safeBaseName}.sln`);

        await fs.writeFile(absoluteMp3Path, buffer);
        await this.ffmpegService.convertToSln(absoluteMp3Path, absoluteSlnPath);

        const relativePath = `${this.publicPrefix}/${safeSonger}/${safeBaseName}`;
        this.logger.log(`Saved audio pair: ${absoluteMp3Path}, ${absoluteSlnPath} -> ${relativePath}`);
        return relativePath;
    }

    /**
     * Обложка топа/плейлиста:
     * физический путь: {STORAGE_ROOT}/{topsCoverPrefix}/{fileName}
     * относительный путь в БД: {topsCoverPrefix}/{fileName}
     */
    async saveTopCover(fileName: string, buffer: Buffer): Promise<string> {
        const safeFileName = this.sanitizeFileName(fileName);
        const coversDir = path.join(this.storageRoot, this.topsCoverPrefix);

        await fs.mkdir(coversDir, { recursive: true });

        const absolutePath = path.join(coversDir, safeFileName);
        await fs.writeFile(absolutePath, buffer);

        const relativePath = `${this.topsCoverPrefix}/${safeFileName}`;
        this.logger.log(`Saved top cover: ${absolutePath} -> ${relativePath}`);
        return relativePath;
    }

    async deleteByRelativePath(relativePath: string | null | undefined): Promise<void> {
        if (!relativePath) {
            return;
        }

        // Общий stub не удаляем с диска
        if (relativePath === this.defaultTrackCoverPath) {
            return;
        }

        const normalized = relativePath.replace(/^\/+/, '');

        // Аудио без расширения → удаляем оба файла .mp3 и .sln
        if (normalized.startsWith(`${this.publicPrefix}/`) && !path.extname(normalized.slice(this.publicPrefix.length + 1))) {
            const rest = normalized.slice(this.publicPrefix.length + 1);
            const baseAbsolute = path.join(this.storageRoot, rest);
            await this.unlinkQuiet(`${baseAbsolute}.mp3`);
            await this.unlinkQuiet(`${baseAbsolute}.sln`);
            return;
        }

        const absolutePath = this.toAbsolutePath(relativePath);
        if (!absolutePath) {
            return;
        }

        await this.unlinkQuiet(absolutePath);
    }

    private async unlinkQuiet(absolutePath: string): Promise<void> {
        try {
            await fs.unlink(absolutePath);
            this.logger.log(`Deleted file: ${absolutePath}`);
        } catch (error) {
            const err = error as NodeJS.ErrnoException;
            if (err.code !== 'ENOENT') {
                throw error;
            }
        }
    }

    buildAudioFileName(originalName: string): string {
        const base = path.parse(originalName).name;
        return this.sanitizeSegment(base);
    }

    buildCoverFileName(originalName: string): string {
        const parsed = path.parse(originalName);
        const base = this.sanitizeSegment(parsed.name);
        const ext = parsed.ext.toLowerCase() || '.jpg';
        return `${base}${ext}`;
    }

    private toAbsolutePath(relativePath: string): string | null {
        const normalized = relativePath.replace(/^\/+/, '');

        if (normalized.startsWith(`${this.publicPrefix}/`)) {
            const rest = normalized.slice(this.publicPrefix.length + 1);
            // Аудио в БД без расширения → на диске .sln
            if (!path.extname(rest)) {
                return path.join(this.storageRoot, `${rest}.sln`);
            }
            return path.join(this.storageRoot, rest);
        }

        if (normalized.startsWith(`${this.topsCoverPrefix}/`)) {
            return path.join(this.storageRoot, normalized);
        }

        this.logger.warn(`Unexpected relative path: ${relativePath}`);
        return null;
    }

    private sanitizeSegment(value: string): string {
        return value
            .trim()
            .replace(/[\/\\?%*:|"<>]/g, '')
            .replace(/\s+/g, ' ')
            .slice(0, 64);
    }

    private sanitizeFileName(value: string): string {
        const parsed = path.parse(value);
        const base = this.sanitizeSegment(parsed.name);
        const ext = parsed.ext ? parsed.ext.toLowerCase().replace(/[^a-z0-9.]/g, '') : '';
        return `${base}${ext}`;
    }
}
