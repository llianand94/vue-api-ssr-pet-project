import {
  BadRequestException,
  Controller,
  HttpCode,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { ImportResultDto } from '../dto/import-result.dto.js';
import { decodeUtf8, MAX_IMPORT_BYTES } from './parse-import-csv.js';
import { PartsImportService } from './parts-import.service.js';

// the only part of multer's file that is used (memory storage keeps the bytes)
interface UploadedCsv {
  buffer: Buffer;
}

@ApiTags('admin/import')
@ApiCookieAuth()
@ApiUnauthorizedResponse({ description: 'Not logged in' })
@ApiForbiddenResponse({ description: 'Not an admin' })
@Controller('admin/import')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(['ADMIN'])
export class AdminImportController {
  constructor(private readonly importService: PartsImportService) {}

  @Post()
  @HttpCode(200)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMPORT_BYTES } }),
  )
  @ApiOperation({
    summary: 'Import parts from a CSV file',
    description:
      'Columns: slug, name, brand, description, category (slug), price, partNumbers and vehicles (items joined with |; a vehicle is makeSlug:modelSlug:generation:engine). A part is found by slug: created or rewritten. Bad rows are reported and skipped, the other rows are imported.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @ApiOkResponse({ type: ImportResultDto })
  @ApiBadRequestResponse({
    description: 'No file, a broken file, or a wrong header',
  })
  async importParts(
    @UploadedFile() file?: UploadedCsv,
  ): Promise<ImportResultDto> {
    if (!file) {
      throw new BadRequestException('Attach a CSV file in the "file" field');
    }
    return this.importService.importCsv(decodeUtf8(file.buffer));
  }
}
