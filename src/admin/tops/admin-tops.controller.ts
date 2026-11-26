import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Put, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { AdminTopsService } from './admin-tops.service';
import {
    AddPlaylistTrackDto,
    AdminTopResponseDto,
    AdminTopsListQueryDto,
    CreateAdminTopDto,
    ReplacePlaylistTracksDto,
    UpdateAdminTopDto,
    UpdatePlaylistTrackDto,
} from './dto/admin-tops.dto';
import { StatusResponseDto } from '../../common/dto/response.dto';

@ApiTags('Admin / Tops')
@Controller('admin/tops')
export class AdminTopsController {
    constructor(private readonly adminTopsService: AdminTopsService) {}

    @Post()
    @ApiOperation({ summary: 'Создать топ/плейлист', description: 'Создаёт запись в public.tops. Состав треков добавляется отдельно.' })
    @ApiBody({ type: CreateAdminTopDto })
    @ApiOkResponse({ type: AdminTopResponseDto })
    create(@Body() dto: CreateAdminTopDto): Promise<AdminTopResponseDto> {
        return this.adminTopsService.create(dto);
    }

    @Get()
    @ApiOperation({ summary: 'Список топов', description: 'Просмотр всех топов с количеством треков.' })
    @ApiOkResponse({
        description: 'Список топов',
        schema: {
            type: 'object',
            properties: {
                items: {
                    type: 'array',
                    items: { $ref: '#/components/schemas/AdminTopResponseDto' },
                },
                total: { type: 'number' },
            },
        },
    })
    findAll(@Query() query: AdminTopsListQueryDto) {
        return this.adminTopsService.findAll(query);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Топ с треками', description: 'Детальный просмотр топа и состава playlist_system.' })
    @ApiParam({ name: 'id', type: Number })
    @ApiOkResponse({ type: AdminTopResponseDto })
    findOne(@Param('id', ParseIntPipe) id: number): Promise<AdminTopResponseDto> {
        return this.adminTopsService.findOne(id);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Обновить топ' })
    @ApiParam({ name: 'id', type: Number })
    @ApiBody({ type: UpdateAdminTopDto })
    @ApiOkResponse({ type: AdminTopResponseDto })
    update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateAdminTopDto): Promise<AdminTopResponseDto> {
        return this.adminTopsService.update(id, dto);
    }

    @Post(':id/cover')
    @ApiOperation({ summary: 'Загрузить обложку топа', description: 'Сохраняет в /var/www/megamusic/covers/{fileName}. В БД: covers/{fileName}.' })
    @ApiParam({ name: 'id', type: Number })
    @ApiConsumes('multipart/form-data')
    @ApiBody({
        schema: {
            type: 'object',
            required: ['file'],
            properties: {
                file: { type: 'string', format: 'binary', description: 'jpg/png/webp' },
            },
        },
    })
    @ApiOkResponse({ type: AdminTopResponseDto })
    @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }))
    uploadCover(@Param('id', ParseIntPipe) id: number, @UploadedFile() file: Express.Multer.File): Promise<AdminTopResponseDto> {
        return this.adminTopsService.uploadCover(id, file);
    }

    @Patch(':id/publish')
    @ApiOperation({ summary: 'Опубликовать топ', description: 'Ставит web_available=true.' })
    @ApiParam({ name: 'id', type: Number })
    @ApiOkResponse({ type: AdminTopResponseDto })
    publish(@Param('id', ParseIntPipe) id: number): Promise<AdminTopResponseDto> {
        return this.adminTopsService.setWebAvailable(id, true);
    }

    @Patch(':id/unpublish')
    @ApiOperation({ summary: 'Снять топ с публикации', description: 'Ставит web_available=false.' })
    @ApiParam({ name: 'id', type: Number })
    @ApiOkResponse({ type: AdminTopResponseDto })
    unpublish(@Param('id', ParseIntPipe) id: number): Promise<AdminTopResponseDto> {
        return this.adminTopsService.setWebAvailable(id, false);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Удалить топ', description: 'Удаляет tops и связанные playlist_system (CASCADE), плюс файл обложки.' })
    @ApiParam({ name: 'id', type: Number })
    @ApiOkResponse({ type: StatusResponseDto })
    remove(@Param('id', ParseIntPipe) id: number): Promise<StatusResponseDto> {
        return this.adminTopsService.remove(id);
    }

    @Post(':id/tracks')
    @ApiOperation({ summary: 'Добавить трек в плейлист', description: 'Создаёт запись в playlist_system.' })
    @ApiParam({ name: 'id', type: Number, description: 'ID топа' })
    @ApiBody({ type: AddPlaylistTrackDto })
    @ApiOkResponse({ type: AdminTopResponseDto })
    addTrack(@Param('id', ParseIntPipe) id: number, @Body() dto: AddPlaylistTrackDto): Promise<AdminTopResponseDto> {
        return this.adminTopsService.addTrack(id, dto);
    }

    @Put(':id/tracks')
    @ApiOperation({
        summary: 'Заменить состав плейлиста',
        description: 'Полностью пересобирает playlist_system для топа: удаляет старые связи и создаёт новые.',
    })
    @ApiParam({ name: 'id', type: Number })
    @ApiBody({ type: ReplacePlaylistTracksDto })
    @ApiOkResponse({ type: AdminTopResponseDto })
    replaceTracks(@Param('id', ParseIntPipe) id: number, @Body() dto: ReplacePlaylistTracksDto): Promise<AdminTopResponseDto> {
        return this.adminTopsService.replaceTracks(id, dto);
    }

    @Patch(':id/tracks/:itemId')
    @ApiOperation({ summary: 'Изменить позицию трека', description: 'Обновляет position в playlist_system.' })
    @ApiParam({ name: 'id', type: Number, description: 'ID топа' })
    @ApiParam({ name: 'itemId', type: Number, description: 'ID записи playlist_system' })
    @ApiBody({ type: UpdatePlaylistTrackDto })
    @ApiOkResponse({ type: AdminTopResponseDto })
    updateTrack(
        @Param('id', ParseIntPipe) id: number,
        @Param('itemId', ParseIntPipe) itemId: number,
        @Body() dto: UpdatePlaylistTrackDto,
    ): Promise<AdminTopResponseDto> {
        return this.adminTopsService.updateTrack(id, itemId, dto);
    }

    @Delete(':id/tracks/:itemId')
    @ApiOperation({ summary: 'Удалить трек из плейлиста', description: 'Удаляет запись из playlist_system.' })
    @ApiParam({ name: 'id', type: Number })
    @ApiParam({ name: 'itemId', type: Number })
    @ApiOkResponse({ type: AdminTopResponseDto })
    removeTrack(@Param('id', ParseIntPipe) id: number, @Param('itemId', ParseIntPipe) itemId: number): Promise<AdminTopResponseDto> {
        return this.adminTopsService.removeTrack(id, itemId);
    }
}
