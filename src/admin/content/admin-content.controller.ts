import { Controller, Get, Post, Patch, Delete, Body, Param, Query, ParseIntPipe, UploadedFile, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { AdminContentService } from './admin-content.service';
import {
    AdminContentListQueryDto,
    AdminContentResponseDto,
    CreateAdminContentDto,
    CreateAdminContentFullDto,
    UpdateAdminContentDto,
} from './dto/admin-content.dto';
import { StatusResponseDto } from '../../common/dto/response.dto';

@ApiTags('Admin / Content')
@Controller('admin/content')
export class AdminContentController {
    constructor(private readonly adminContentService: AdminContentService) {}

    @Post('full')
    @ApiOperation({
        summary: 'Создать контент со всеми файлами',
        description:
            'Один multipart-запрос: метаданные + audio (только MP3, конвертация в SLN) + опциональный cover. Без cover в БД будет content/covers/stub.jpg. Опционально сразу публикует (publish=true).',
    })
    @ApiConsumes('multipart/form-data')
    @ApiBody({
        schema: {
            type: 'object',
            required: ['songer', 'title', 'audio'],
            properties: {
                songer: { type: 'string', example: 'Artist Name' },
                title: { type: 'string', example: 'Song Title' },
                authorW: { type: 'string', nullable: true },
                authorM: { type: 'string', nullable: true },
                album: { type: 'string', nullable: true },
                idCategory: { type: 'integer', example: 1 },
                expiredDate: { type: 'string', example: '2027-01-01' },
                publish: { type: 'boolean', example: true, description: 'Сразу опубликовать' },
                audio: { type: 'string', format: 'binary', description: 'Аудиофайл (только MP3, конвертируется в SLN)' },
                cover: {
                    type: 'string',
                    format: 'binary',
                    description: 'Обложка (опционально; иначе content/covers/stub.jpg)',
                },
            },
        },
    })
    @ApiOkResponse({ type: AdminContentResponseDto })
    @UseInterceptors(
        FileFieldsInterceptor(
            [
                { name: 'audio', maxCount: 1 },
                { name: 'cover', maxCount: 1 },
            ],
            {
                storage: memoryStorage(),
                limits: { fileSize: 100 * 1024 * 1024 },
            },
        ),
    )
    createFull(
        @Body() dto: CreateAdminContentFullDto,
        @UploadedFiles()
        files: {
            audio?: Express.Multer.File[];
            cover?: Express.Multer.File[];
        },
    ): Promise<AdminContentResponseDto> {
        return this.adminContentService.createFull(dto, files?.audio?.[0], files?.cover?.[0]);
    }

    @Post()
    @ApiOperation({ summary: 'Создать карточку контента', description: 'Создаёт запись в content с active=false. Файлы загружаются отдельными методами.' })
    @ApiBody({ type: CreateAdminContentDto })
    @ApiOkResponse({ type: AdminContentResponseDto })
    create(@Body() dto: CreateAdminContentDto): Promise<AdminContentResponseDto> {
        return this.adminContentService.create(dto);
    }

    @Get()
    @ApiOperation({ summary: 'Список контента', description: 'Список для админки с фильтрами и пагинацией.' })
    @ApiOkResponse({
        description: 'Список и общее количество',
        schema: {
            type: 'object',
            properties: {
                items: {
                    type: 'array',
                    items: { $ref: '#/components/schemas/AdminContentResponseDto' },
                },
                total: { type: 'number', example: 100 },
            },
        },
    })
    findAll(@Query() query: AdminContentListQueryDto) {
        return this.adminContentService.findAll(query);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Получить контент по ID' })
    @ApiParam({ name: 'id', type: Number })
    @ApiOkResponse({ type: AdminContentResponseDto })
    findOne(@Param('id', ParseIntPipe) id: number): Promise<AdminContentResponseDto> {
        return this.adminContentService.findOne(id);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Обновить метаданные контента' })
    @ApiParam({ name: 'id', type: Number })
    @ApiBody({ type: UpdateAdminContentDto })
    @ApiOkResponse({ type: AdminContentResponseDto })
    update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateAdminContentDto): Promise<AdminContentResponseDto> {
        return this.adminContentService.update(id, dto);
    }

    @Post(':id/audio')
    @ApiOperation({
        summary: 'Загрузить аудиофайл',
        description:
            'Только MP3. Сохраняет {fileName}.mp3 и конвертирует в {fileName}.sln (ffmpeg 8000 Hz mono pcm_s16le). В БД: content/music/{songer}/{fileName} (без расширения).',
    })
    @ApiParam({ name: 'id', type: Number })
    @ApiConsumes('multipart/form-data')
    @ApiBody({
        schema: {
            type: 'object',
            required: ['file'],
            properties: {
                file: {
                    type: 'string',
                    format: 'binary',
                    description: 'Аудиофайл (только MP3, конвертируется в SLN)',
                },
            },
        },
    })
    @ApiOkResponse({ type: AdminContentResponseDto })
    @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } }))
    uploadAudio(@Param('id', ParseIntPipe) id: number, @UploadedFile() file: Express.Multer.File): Promise<AdminContentResponseDto> {
        return this.adminContentService.uploadAudio(id, file);
    }

    @Post(':id/cover')
    @ApiOperation({
        summary: 'Загрузить обложку',
        description: 'Сохраняет картинку в /var/www/megamusic/{songer}/{fileName.ext}. В БД: content/music/{songer}/{fileName.ext}.',
    })
    @ApiParam({ name: 'id', type: Number })
    @ApiConsumes('multipart/form-data')
    @ApiBody({
        schema: {
            type: 'object',
            required: ['file'],
            properties: {
                file: {
                    type: 'string',
                    format: 'binary',
                    description: 'Изображение (jpg/png/webp)',
                },
            },
        },
    })
    @ApiOkResponse({ type: AdminContentResponseDto })
    @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }))
    uploadCover(@Param('id', ParseIntPipe) id: number, @UploadedFile() file: Express.Multer.File): Promise<AdminContentResponseDto> {
        return this.adminContentService.uploadCover(id, file);
    }

    @Patch(':id/publish')
    @ApiOperation({ summary: 'Опубликовать контент', description: 'Ставит active=true. Требуются songer, title и audioFilePath.' })
    @ApiParam({ name: 'id', type: Number })
    @ApiOkResponse({ type: AdminContentResponseDto })
    publish(@Param('id', ParseIntPipe) id: number): Promise<AdminContentResponseDto> {
        return this.adminContentService.publish(id);
    }

    @Patch(':id/unpublish')
    @ApiOperation({ summary: 'Снять с публикации', description: 'Ставит active=false.' })
    @ApiParam({ name: 'id', type: Number })
    @ApiOkResponse({ type: AdminContentResponseDto })
    unpublish(@Param('id', ParseIntPipe) id: number): Promise<AdminContentResponseDto> {
        return this.adminContentService.unpublish(id);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Удалить контент', description: 'Удаляет запись и связанные файлы с диска.' })
    @ApiParam({ name: 'id', type: Number })
    @ApiOkResponse({ type: StatusResponseDto })
    remove(@Param('id', ParseIntPipe) id: number): Promise<StatusResponseDto> {
        return this.adminContentService.remove(id);
    }
}
