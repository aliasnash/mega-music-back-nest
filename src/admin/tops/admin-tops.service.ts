import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Tops } from '../../playlists/entities/tops.entity';
import { PlaylistSystem } from '../../playlists/entities/playlist-system.entity';
import { Content } from '../../content/entities/content.entity';
import { StorageService } from '../storage/storage.service';
import {
    AddPlaylistTrackDto,
    AdminPlaylistTrackDto,
    AdminTopResponseDto,
    AdminTopsListQueryDto,
    CreateAdminTopDto,
    ReplacePlaylistTracksDto,
    UpdateAdminTopDto,
    UpdatePlaylistTrackDto,
} from './dto/admin-tops.dto';

@Injectable()
export class AdminTopsService {
    constructor(
        @InjectRepository(Tops)
        private readonly topsRepository: Repository<Tops>,
        @InjectRepository(PlaylistSystem)
        private readonly playlistSystemRepository: Repository<PlaylistSystem>,
        @InjectRepository(Content)
        private readonly contentRepository: Repository<Content>,
        private readonly storageService: StorageService,
    ) {}

    async create(dto: CreateAdminTopDto): Promise<AdminTopResponseDto> {
        const top = this.topsRepository.create({
            title: dto.title,
            description: dto.description ?? null,
            coverPath: dto.coverPath ?? null,
            webAvailable: dto.webAvailable ?? false,
        });

        const saved = await this.topsRepository.save(top);
        return this.toTopResponse(saved, 0);
    }

    async findAll(query: AdminTopsListQueryDto): Promise<{ items: AdminTopResponseDto[]; total: number }> {
        const qb = this.topsRepository
            .createQueryBuilder('t')
            .loadRelationCountAndMap('t.tracksCount', 't.playlistItems')
            .orderBy('t.id', 'DESC')
            .take(query.limit ?? 20)
            .skip(query.offset ?? 0);

        if (query.find) {
            qb.andWhere('(LOWER(t.title) LIKE :find OR LOWER(t.description) LIKE :find)', { find: `%${query.find.toLowerCase()}%` });
        }

        if (query.webAvailable !== undefined) {
            qb.andWhere('t.webAvailable = :webAvailable', {
                webAvailable: query.webAvailable,
            });
        }

        const [rows, total] = await qb.getManyAndCount();

        return {
            items: rows.map((row) => this.toTopResponse(row, (row as Tops & { tracksCount?: number }).tracksCount ?? 0)),
            total,
        };
    }

    async findOne(id: number): Promise<AdminTopResponseDto> {
        const top = await this.getTopOrFail(id);
        const tracks = await this.getTracks(id);
        return this.toTopResponse(top, tracks.length, tracks);
    }

    async update(id: number, dto: UpdateAdminTopDto): Promise<AdminTopResponseDto> {
        const top = await this.getTopOrFail(id);

        if (dto.title !== undefined) top.title = dto.title;
        if (dto.description !== undefined) top.description = dto.description;
        if (dto.coverPath !== undefined) top.coverPath = dto.coverPath;
        if (dto.webAvailable !== undefined) top.webAvailable = dto.webAvailable;

        const saved = await this.topsRepository.save(top);
        const tracksCount = await this.playlistSystemRepository.count({
            where: { top: { id } },
        });
        return this.toTopResponse(saved, tracksCount);
    }

    async uploadCover(id: number, file: Express.Multer.File): Promise<AdminTopResponseDto> {
        if (!file) {
            throw new BadRequestException('Файл не передан');
        }

        const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
        if (file.mimetype && !allowed.includes(file.mimetype)) {
            throw new BadRequestException(`Недопустимый тип изображения: ${file.mimetype}`);
        }

        const top = await this.getTopOrFail(id);
        const fileName = this.storageService.buildCoverFileName(file.originalname);
        const relativePath = await this.storageService.saveTopCover(fileName, file.buffer);

        if (top.coverPath && top.coverPath !== relativePath) {
            await this.storageService.deleteByRelativePath(top.coverPath);
        }

        top.coverPath = relativePath;
        const saved = await this.topsRepository.save(top);
        const tracksCount = await this.playlistSystemRepository.count({
            where: { top: { id } },
        });
        return this.toTopResponse(saved, tracksCount);
    }

    async setWebAvailable(id: number, webAvailable: boolean): Promise<AdminTopResponseDto> {
        const top = await this.getTopOrFail(id);
        top.webAvailable = webAvailable;
        const saved = await this.topsRepository.save(top);
        const tracksCount = await this.playlistSystemRepository.count({
            where: { top: { id } },
        });
        return this.toTopResponse(saved, tracksCount);
    }

    async remove(id: number): Promise<{ status: string }> {
        const top = await this.getTopOrFail(id);
        await this.storageService.deleteByRelativePath(top.coverPath);
        await this.topsRepository.remove(top);
        return { status: 'ok' };
    }

    async addTrack(topId: number, dto: AddPlaylistTrackDto): Promise<AdminTopResponseDto> {
        await this.getTopOrFail(topId);
        const content = await this.getContentOrFail(dto.contentId);

        const existing = await this.playlistSystemRepository.findOne({
            where: {
                top: { id: topId },
                content: { id: dto.contentId },
            },
        });
        if (existing) {
            throw new BadRequestException('Трек уже есть в этом плейлисте');
        }

        let position = dto.position;
        if (position === undefined) {
            const result = await this.playlistSystemRepository
                .createQueryBuilder('p')
                .select('COALESCE(MAX(p.position), -1)', 'max')
                .innerJoin('p.top', 't')
                .where('t.id = :topId', { topId })
                .getRawOne<{ max: string }>();
            position = Number(result?.max ?? -1) + 1;
        }

        await this.playlistSystemRepository.save(
            this.playlistSystemRepository.create({
                top: { id: topId },
                content,
                position,
            }),
        );

        return this.findOne(topId);
    }

    async updateTrack(topId: number, itemId: number, dto: UpdatePlaylistTrackDto): Promise<AdminTopResponseDto> {
        await this.getTopOrFail(topId);
        const item = await this.playlistSystemRepository.findOne({
            where: { id: itemId, top: { id: topId } },
        });

        if (!item) {
            throw new NotFoundException(`Элемент плейлиста #${itemId} не найден`);
        }

        item.position = dto.position;
        await this.playlistSystemRepository.save(item);
        return this.findOne(topId);
    }

    async removeTrack(topId: number, itemId: number): Promise<AdminTopResponseDto> {
        await this.getTopOrFail(topId);
        const item = await this.playlistSystemRepository.findOne({
            where: { id: itemId, top: { id: topId } },
        });

        if (!item) {
            throw new NotFoundException(`Элемент плейлиста #${itemId} не найден`);
        }

        await this.playlistSystemRepository.remove(item);
        return this.findOne(topId);
    }

    async replaceTracks(topId: number, dto: ReplacePlaylistTracksDto): Promise<AdminTopResponseDto> {
        await this.getTopOrFail(topId);

        const contentIds = dto.tracks.map((t) => t.contentId);
        const uniqueIds = new Set(contentIds);
        if (uniqueIds.size !== contentIds.length) {
            throw new BadRequestException('В списке есть дублирующиеся contentId');
        }

        if (contentIds.length > 0) {
            const contents = await this.contentRepository.find({
                where: { id: In(contentIds) },
            });
            if (contents.length !== contentIds.length) {
                throw new BadRequestException('Один или несколько треков не найдены');
            }
        }

        await this.playlistSystemRepository.manager.transaction(async (manager) => {
            await manager.createQueryBuilder().delete().from(PlaylistSystem).where('idtop = :topId', { topId }).execute();

            if (dto.tracks.length === 0) {
                return;
            }

            const items = dto.tracks.map((track) =>
                manager.create(PlaylistSystem, {
                    top: { id: topId },
                    content: { id: track.contentId },
                    position: track.position,
                }),
            );
            await manager.save(items);
        });

        return this.findOne(topId);
    }

    private async getTracks(topId: number): Promise<AdminPlaylistTrackDto[]> {
        const rows = await this.playlistSystemRepository
            .createQueryBuilder('p')
            .leftJoinAndSelect('p.content', 'c')
            .innerJoin('p.top', 't')
            .where('t.id = :topId', { topId })
            .orderBy('p.position', 'ASC')
            .addOrderBy('p.id', 'ASC')
            .getMany();

        return rows.map((row) => ({
            id: row.id,
            contentId: row.content?.id ?? 0,
            position: row.position,
            title: row.content?.title ?? null,
            songer: row.content?.songer ?? null,
            audioFilePath: row.content?.audioFilePath ?? null,
            coverFilePath: row.content?.coverFilePath ?? null,
            active: row.content?.active ?? null,
        }));
    }

    private async getTopOrFail(id: number): Promise<Tops> {
        const top = await this.topsRepository.findOne({ where: { id } });
        if (!top) {
            throw new NotFoundException(`Топ #${id} не найден`);
        }
        return top;
    }

    private async getContentOrFail(id: number): Promise<Content> {
        const content = await this.contentRepository.findOne({ where: { id } });
        if (!content) {
            throw new NotFoundException(`Контент #${id} не найден`);
        }
        return content;
    }

    private toTopResponse(top: Tops, tracksCount: number, tracks?: AdminPlaylistTrackDto[]): AdminTopResponseDto {
        return {
            id: top.id,
            title: top.title,
            description: top.description,
            coverPath: top.coverPath,
            webAvailable: top.webAvailable,
            tracksCount,
            ...(tracks ? { tracks } : {}),
        };
    }
}
