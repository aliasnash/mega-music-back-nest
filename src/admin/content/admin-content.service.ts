import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Content } from '../../content/entities/content.entity';
import { Category } from '../../categories/entities/category.entity';
import { StorageService } from '../storage/storage.service';
import {
    AdminContentListQueryDto,
    AdminContentResponseDto,
    CreateAdminContentDto,
    CreateAdminContentFullDto,
    UpdateAdminContentDto,
} from './dto/admin-content.dto';

@Injectable()
export class AdminContentService {
    constructor(
        @InjectRepository(Content)
        private readonly contentRepository: Repository<Content>,
        @InjectRepository(Category)
        private readonly categoryRepository: Repository<Category>,
        private readonly storageService: StorageService,
    ) {}

    async create(dto: CreateAdminContentDto): Promise<AdminContentResponseDto> {
        const category = await this.resolveCategory(dto.idCategory);

        const content = this.contentRepository.create({
            songer: dto.songer,
            title: dto.title,
            authorW: dto.authorW ?? null,
            authorM: dto.authorM ?? null,
            album: dto.album ?? null,
            expiredDate: dto.expiredDate ? new Date(dto.expiredDate) : null,
            active: false,
            category,
            audioFilePath: null,
            coverFilePath: this.storageService.defaultTrackCoverPath,
        });

        const saved = await this.contentRepository.save(content);
        return this.toResponse(saved);
    }

    async createFull(dto: CreateAdminContentFullDto, audio?: Express.Multer.File, cover?: Express.Multer.File): Promise<AdminContentResponseDto> {
        this.assertFile(audio, 'audio');
        if (cover) {
            this.assertFile(cover, 'cover');
        }

        const category = await this.resolveCategory(dto.idCategory !== undefined ? Number(dto.idCategory) : undefined);

        let audioRelativePath: string | null = null;
        let coverRelativePath: string | null = this.storageService.defaultTrackCoverPath;
        let saved: Content | null = null;
        let uploadedCover = false;

        try {
            audioRelativePath = await this.storageService.saveArtistAudio(
                dto.songer,
                this.storageService.buildAudioFileName(audio!.originalname),
                audio!.buffer,
            );

            if (cover) {
                coverRelativePath = await this.storageService.saveArtistFile(
                    dto.songer,
                    this.storageService.buildCoverFileName(cover.originalname),
                    cover.buffer,
                );
                uploadedCover = true;
            }

            const content = this.contentRepository.create({
                songer: dto.songer,
                title: dto.title,
                authorW: dto.authorW ?? null,
                authorM: dto.authorM ?? null,
                album: dto.album ?? null,
                expiredDate: dto.expiredDate ? new Date(dto.expiredDate) : null,
                active: dto.publish === true,
                category,
                audioFilePath: audioRelativePath,
                coverFilePath: coverRelativePath,
            });

            saved = await this.contentRepository.save(content);
            return this.toResponse(saved);
        } catch (error) {
            await this.storageService.deleteByRelativePath(audioRelativePath);
            if (uploadedCover) {
                await this.storageService.deleteByRelativePath(coverRelativePath);
            }
            if (saved) {
                await this.contentRepository.remove(saved);
            }
            throw error;
        }
    }

    async findAll(query: AdminContentListQueryDto): Promise<{ items: AdminContentResponseDto[]; total: number }> {
        const qb = this.contentRepository
            .createQueryBuilder('c')
            .leftJoinAndSelect('c.category', 'category')
            .orderBy('c.id', 'DESC')
            .take(query.limit ?? 20)
            .skip(query.offset ?? 0);

        if (query.find) {
            qb.andWhere('(LOWER(c.title) LIKE :find OR LOWER(c.songer) LIKE :find)', { find: `%${query.find.toLowerCase()}%` });
        }

        if (query.active !== undefined) {
            qb.andWhere('c.active = :active', { active: query.active });
        }

        if (query.idCategory !== undefined) {
            qb.andWhere('category.id = :idCategory', {
                idCategory: query.idCategory,
            });
        }

        const [rows, total] = await qb.getManyAndCount();
        return {
            items: rows.map((row) => this.toResponse(row)),
            total,
        };
    }

    async findOne(id: number): Promise<AdminContentResponseDto> {
        const content = await this.getContentOrFail(id);
        return this.toResponse(content);
    }

    async update(id: number, dto: UpdateAdminContentDto): Promise<AdminContentResponseDto> {
        const content = await this.getContentOrFail(id);

        if (dto.songer !== undefined) content.songer = dto.songer;
        if (dto.title !== undefined) content.title = dto.title;
        if (dto.authorW !== undefined) content.authorW = dto.authorW;
        if (dto.authorM !== undefined) content.authorM = dto.authorM;
        if (dto.album !== undefined) content.album = dto.album;
        if (dto.expiredDate !== undefined) {
            content.expiredDate = dto.expiredDate ? new Date(dto.expiredDate) : null;
        }
        if (dto.active !== undefined) content.active = dto.active;
        if (dto.idCategory !== undefined) {
            content.category = await this.resolveCategory(dto.idCategory);
        }

        const saved = await this.contentRepository.save(content);
        return this.toResponse(saved);
    }

    async uploadAudio(id: number, file: Express.Multer.File): Promise<AdminContentResponseDto> {
        this.assertFile(file, 'audio');
        const content = await this.getContentOrFail(id);
        this.assertSonger(content);

        const fileName = this.storageService.buildAudioFileName(file.originalname);
        const relativePath = await this.storageService.saveArtistAudio(content.songer!, fileName, file.buffer);

        if (content.audioFilePath && content.audioFilePath !== relativePath) {
            await this.storageService.deleteByRelativePath(content.audioFilePath);
        }

        content.audioFilePath = relativePath;
        const saved = await this.contentRepository.save(content);
        return this.toResponse(saved);
    }

    async uploadCover(id: number, file: Express.Multer.File): Promise<AdminContentResponseDto> {
        this.assertFile(file, 'cover');
        const content = await this.getContentOrFail(id);
        this.assertSonger(content);

        const fileName = this.storageService.buildCoverFileName(file.originalname);
        const relativePath = await this.storageService.saveArtistFile(content.songer!, fileName, file.buffer);

        if (content.coverFilePath && content.coverFilePath !== relativePath) {
            await this.storageService.deleteByRelativePath(content.coverFilePath);
        }

        content.coverFilePath = relativePath;
        const saved = await this.contentRepository.save(content);
        return this.toResponse(saved);
    }

    async publish(id: number): Promise<AdminContentResponseDto> {
        const content = await this.getContentOrFail(id);

        if (!content.songer?.trim() || !content.title?.trim()) {
            throw new BadRequestException('Для публикации нужны songer и title');
        }
        if (!content.audioFilePath) {
            throw new BadRequestException('Для публикации нужен аудиофайл');
        }

        content.active = true;
        const saved = await this.contentRepository.save(content);
        return this.toResponse(saved);
    }

    async unpublish(id: number): Promise<AdminContentResponseDto> {
        const content = await this.getContentOrFail(id);
        content.active = false;
        const saved = await this.contentRepository.save(content);
        return this.toResponse(saved);
    }

    async remove(id: number): Promise<{ status: string }> {
        const content = await this.getContentOrFail(id);

        await this.storageService.deleteByRelativePath(content.audioFilePath);
        await this.storageService.deleteByRelativePath(content.coverFilePath);
        await this.contentRepository.remove(content);

        return { status: 'ok' };
    }

    private async getContentOrFail(id: number): Promise<Content> {
        const content = await this.contentRepository.findOne({
            where: { id },
            relations: ['category'],
        });

        if (!content) {
            throw new NotFoundException(`Контент #${id} не найден`);
        }

        return content;
    }

    private async resolveCategory(idCategory?: number): Promise<Category | null> {
        if (idCategory === undefined) {
            return null;
        }

        const category = await this.categoryRepository.findOne({
            where: { id: idCategory },
        });

        if (!category) {
            throw new BadRequestException(`Категория #${idCategory} не найдена`);
        }

        return category;
    }

    private assertSonger(content: Content): void {
        if (!content.songer?.trim()) {
            throw new BadRequestException('У контента должен быть указан songer перед загрузкой файлов');
        }
    }

    private assertFile(file: Express.Multer.File | undefined, kind: 'audio' | 'cover'): void {
        if (!file) {
            throw new BadRequestException('Файл не передан');
        }

        if (kind === 'audio') {
            const ext = file.originalname.split('.').pop()?.toLowerCase();
            const allowedMime = ['audio/mpeg', 'audio/mp3', 'application/octet-stream'];

            if (ext !== 'mp3') {
                throw new BadRequestException('Допускаются только MP3-файлы (.mp3)');
            }

            if (file.mimetype && !allowedMime.includes(file.mimetype)) {
                throw new BadRequestException('Допускаются только MP3-файлы');
            }
        }

        if (kind === 'cover') {
            const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
            if (file.mimetype && !allowed.includes(file.mimetype)) {
                throw new BadRequestException(`Недопустимый тип изображения: ${file.mimetype}`);
            }
        }
    }

    private toResponse(content: Content): AdminContentResponseDto {
        return {
            id: content.id,
            songer: content.songer,
            title: content.title,
            authorW: content.authorW,
            authorM: content.authorM,
            album: content.album,
            audioFilePath: content.audioFilePath,
            coverFilePath: content.coverFilePath,
            expiredDate: content.expiredDate,
            active: content.active,
            idCategory: content.category?.id ?? null,
        };
    }
}
