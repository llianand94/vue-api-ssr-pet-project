import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CategoryDto } from './dto/category.dto.js';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  public async findAll(): Promise<CategoryDto[]> {
    return this.prisma.category.findMany({
      orderBy: { id: 'asc' },
      select: { slug: true, name: true },
    });
  }
}
