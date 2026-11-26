import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Content } from '../content/entities/content.entity';
import { Category } from '../categories/entities/category.entity';
import { Tops } from '../playlists/entities/tops.entity';
import { PlaylistSystem } from '../playlists/entities/playlist-system.entity';
import { StorageService } from './storage/storage.service';
import { FfmpegService } from './storage/ffmpeg.service';
import { AdminContentService } from './content/admin-content.service';
import { AdminContentController } from './content/admin-content.controller';
import { AdminTopsService } from './tops/admin-tops.service';
import { AdminTopsController } from './tops/admin-tops.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Content, Category, Tops, PlaylistSystem])],
  controllers: [AdminContentController, AdminTopsController],
  providers: [StorageService, FfmpegService, AdminContentService, AdminTopsService],
})
export class AdminModule {}
