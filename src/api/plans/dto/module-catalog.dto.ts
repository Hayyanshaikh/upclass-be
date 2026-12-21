import { ApiProperty } from '@nestjs/swagger';

export class ModuleCatalogItemDto {
  @ApiProperty({ example: 'fees' })
  key!: string;

  @ApiProperty({ example: 'Fees' })
  name!: string;

  @ApiProperty({ example: 'Finance' })
  group!: string;

  @ApiProperty({ example: false })
  isCore!: boolean;
}

export class ModuleCatalogResponseDto {
  @ApiProperty({ type: [ModuleCatalogItemDto] })
  data!: ModuleCatalogItemDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  message!: string;

  @ApiProperty()
  statusCode!: number;
}