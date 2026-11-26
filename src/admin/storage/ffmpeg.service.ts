import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

@Injectable()
export class FfmpegService {
    private readonly logger = new Logger(FfmpegService.name);

    /**
     * ffmpeg -y -i "$f" -ar 8000 -ac 1 -f s16le -acodec pcm_s16le "$filename.sln"
     */
    async convertToSln(inputPath: string, outputPath: string): Promise<void> {
        try {
            await execFileAsync('ffmpeg', ['-y', '-i', inputPath, '-ar', '8000', '-ac', '1', '-f', 's16le', '-acodec', 'pcm_s16le', outputPath]);
            this.logger.log(`Converted to sln: ${inputPath} -> ${outputPath}`);
        } catch (error) {
            const err = error as { stderr?: string; message?: string };
            this.logger.error(`ffmpeg failed: ${err.stderr || err.message || String(error)}`);
            throw new InternalServerErrorException('Не удалось конвертировать аудио в SLN (проверьте, что ffmpeg установлен)');
        }
    }
}
