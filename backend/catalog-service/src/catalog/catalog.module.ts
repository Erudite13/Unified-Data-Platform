import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { CatalogController } from './catalog.controller';
import { SearchService } from '../search/search.service';
import { TagsService } from '../tags/tags.service';
import { JwtStrategy } from '../jwt/jwt.strategy';

@Module({
  imports: [PassportModule],
  controllers: [CatalogController],
  providers: [SearchService, TagsService, JwtStrategy],
})
export class CatalogModule {}
