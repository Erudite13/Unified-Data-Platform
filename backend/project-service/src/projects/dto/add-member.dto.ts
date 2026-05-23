import { IsString, IsUUID, IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AddMemberDto {
  @ApiProperty()
  @IsUUID()
  userId: string;

  @ApiProperty({ enum: ['owner', 'analyst', 'viewer'] })
  @IsIn(['owner', 'analyst', 'viewer'])
  role: string;
}
