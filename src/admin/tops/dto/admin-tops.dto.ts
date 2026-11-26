import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { toBoolean } from '../../../common/transformers';

export class CreateAdminTopDto {
    @ApiProperty({ description: 'Название топа/плейлиста', example: 'Новинки' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(128)
    title: string;

    @ApiPropertyOptional({ description: 'Описание', example: 'Свежие треки' })
    @IsOptional()
    @IsString()
    @MaxLength(128)
    description?: string | null;

    @ApiPropertyOptional({ description: 'Относительный путь обложки', example: 'covers/cover.jpg' })
    @IsOptional()
    @IsString()
    @MaxLength(128)
    coverPath?: string | null;

    @ApiPropertyOptional({ description: 'Доступен на вебе', example: false, default: false })
    @IsOptional()
    @Transform(toBoolean)
    @IsBoolean()
    webAvailable?: boolean;
}

export class UpdateAdminTopDto extends PartialType(CreateAdminTopDto) {}

export class AdminTopsListQueryDto {
    @ApiPropertyOptional({ description: 'Поиск по title/description' })
    @IsOptional()
    @IsString()
    find?: string;

    @ApiPropertyOptional({ description: 'Фильтр webAvailable' })
    @IsOptional()
    @Transform(toBoolean)
    @IsBoolean()
    webAvailable?: boolean;

    @ApiPropertyOptional({ example: 20, default: 20 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    limit?: number;

    @ApiPropertyOptional({ example: 0, default: 0 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    offset?: number;
}

export class AddPlaylistTrackDto {
    @ApiProperty({ description: 'ID трека из content', example: 123 })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    contentId: number;

    @ApiPropertyOptional({ description: 'Позиция в плейлисте (если не указана — в конец)', example: 1 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    position?: number;
}

export class UpdatePlaylistTrackDto {
    @ApiProperty({ description: 'Новая позиция', example: 2 })
    @Type(() => Number)
    @IsInt()
    @Min(0)
    position: number;
}

export class ReplacePlaylistTrackItemDto {
    @ApiProperty({ description: 'ID трека из content', example: 123 })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    contentId: number;

    @ApiProperty({ description: 'Позиция', example: 1 })
    @Type(() => Number)
    @IsInt()
    @Min(0)
    position: number;
}

export class ReplacePlaylistTracksDto {
    @ApiProperty({ description: 'Полный состав плейлиста', type: [ReplacePlaylistTrackItemDto] })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ReplacePlaylistTrackItemDto)
    tracks: ReplacePlaylistTrackItemDto[];
}

export class AdminPlaylistTrackDto {
    @ApiProperty({ example: 10 })
    id: number;

    @ApiProperty({ example: 123 })
    contentId: number;

    @ApiProperty({ example: 1 })
    position: number;

    @ApiPropertyOptional({ nullable: true })
    title: string | null;

    @ApiPropertyOptional({ nullable: true })
    songer: string | null;

    @ApiPropertyOptional({ nullable: true })
    audioFilePath: string | null;

    @ApiPropertyOptional({ nullable: true })
    coverFilePath: string | null;

    @ApiPropertyOptional({ example: true })
    active: boolean | null;
}

export class AdminTopResponseDto {
    @ApiProperty({ example: 1 })
    id: number;

    @ApiPropertyOptional({ nullable: true })
    title: string | null;

    @ApiPropertyOptional({ nullable: true })
    description: string | null;

    @ApiPropertyOptional({ nullable: true })
    coverPath: string | null;

    @ApiProperty({ example: false })
    webAvailable: boolean;

    @ApiPropertyOptional({ description: 'Количество треков в плейлисте', example: 12 })
    tracksCount?: number;

    @ApiPropertyOptional({ description: 'Треки плейлиста (в детальном просмотре)', type: [AdminPlaylistTrackDto] })
    tracks?: AdminPlaylistTrackDto[];
}
