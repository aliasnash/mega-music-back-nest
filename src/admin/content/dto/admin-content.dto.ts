import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { toBoolean } from '../../../common/transformers';

export class CreateAdminContentDto {
    @ApiProperty({ description: 'Исполнитель', example: 'Artist Name' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(128)
    songer: string;

    @ApiProperty({ description: 'Название трека', example: 'Song Title' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(128)
    title: string;

    @ApiPropertyOptional({ description: 'Автор слов', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(128)
    authorW?: string | null;

    @ApiPropertyOptional({ description: 'Автор музыки', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(128)
    authorM?: string | null;

    @ApiPropertyOptional({ description: 'Альбом', nullable: true })
    @IsOptional()
    @IsString()
    @MaxLength(128)
    album?: string | null;

    @ApiPropertyOptional({ description: 'ID категории', example: 1 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    idCategory?: number;

    @ApiPropertyOptional({ description: 'Дата окончания (ISO)', example: '2027-01-01' })
    @IsOptional()
    @IsDateString()
    expiredDate?: string;
}

export class UpdateAdminContentDto extends PartialType(CreateAdminContentDto) {
    @ApiPropertyOptional({ description: 'Активен ли трек', example: false })
    @IsOptional()
    @IsBoolean()
    active?: boolean;
}

export class CreateAdminContentFullDto extends CreateAdminContentDto {
    @ApiPropertyOptional({
        description: 'Сразу опубликовать после загрузки (active=true)',
        example: true,
        default: false,
    })
    @IsOptional()
    @Transform(toBoolean)
    @IsBoolean()
    publish?: boolean;
}

export class AdminContentListQueryDto {
    @ApiPropertyOptional({ description: 'Поиск по title/songer', example: 'love' })
    @IsOptional()
    @IsString()
    find?: string;

    @ApiPropertyOptional({ description: 'Фильтр по active', example: false })
    @IsOptional()
    @Transform(toBoolean)
    @IsBoolean()
    active?: boolean;

    @ApiPropertyOptional({ description: 'Фильтр по категории', example: 1 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    idCategory?: number;

    @ApiPropertyOptional({ description: 'Лимит', example: 20, default: 20 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    limit?: number;

    @ApiPropertyOptional({ description: 'Смещение', example: 0, default: 0 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    offset?: number;
}

export class AdminContentResponseDto {
    @ApiProperty({ example: 1 })
    id: number;

    @ApiPropertyOptional({ nullable: true })
    songer: string | null;

    @ApiPropertyOptional({ nullable: true })
    title: string | null;

    @ApiPropertyOptional({ nullable: true })
    authorW: string | null;

    @ApiPropertyOptional({ nullable: true })
    authorM: string | null;

    @ApiPropertyOptional({ nullable: true })
    album: string | null;

    @ApiPropertyOptional({
        description: 'Относительный путь аудио без расширения',
        example: 'content/music/Artist Name/Song Title',
        nullable: true,
    })
    audioFilePath: string | null;

    @ApiPropertyOptional({
        description: 'Относительный путь обложки с расширением',
        example: 'content/music/Artist Name/Song Title.jpg',
        nullable: true,
    })
    coverFilePath: string | null;

    @ApiPropertyOptional({ nullable: true })
    expiredDate: Date | null;

    @ApiProperty({ example: false })
    active: boolean;

    @ApiPropertyOptional({ nullable: true, example: 1 })
    idCategory: number | null;
}
