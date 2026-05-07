import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { InvoiceStatus } from '../../../generated/prisma/client';
import { UploadsService } from '../../common/uploads/uploads.service';
import type { CreateApplicationDto } from './dto/create-application.dto';
import type { ListApplicationsQueryDto } from './dto/list-applications.query.dto';
import type { UpdateApplicationDto } from './dto/update-application.dto';

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploads: UploadsService,
  ) {}

  async list(query: ListApplicationsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.applicationNumber
        ? {
            applicationNumber: {
              contains: query.applicationNumber,
              mode: 'insensitive' as const,
            },
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.application.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          applicationNumber: true,
          createdAt: true,
          status: true,
          wordFile: true,
          comment: true,
          _count: { select: { invoices: true, materials: true } },
          invoices: {
            where: { status: InvoiceStatus.PAID },
            select: { id: true },
            take: 1,
          },
        },
      }),
      this.prisma.application.count({ where }),
    ]);

    return {
      items: items.map((a) => ({
        id: a.id,
        applicationNumber: a.applicationNumber,
        createdAt: a.createdAt.toISOString(),
        status: a.status,
        wordFile: this.uploads.toPublicUrl(a.wordFile),
        comment: a.comment,
        invoicesCount: a._count.invoices,
        materialsCount: a._count.materials,
        hasWordFile: a.wordFile !== null,
        hasPaidInvoice: a.invoices.length > 0,
      })),
      meta: { page, limit, total },
    };
  }

  async create(dto: CreateApplicationDto) {
    const created = await this.prisma.application.create({
      data: {
        applicationNumber: dto.applicationNumber,
        comment: dto.comment,
      },
    });

    return {
      ...created,
      createdAt: created.createdAt.toISOString(),
      wordFile: this.uploads.toPublicUrl(created.wordFile),
    };
  }

  async getById(id: string) {
    const app = await this.prisma.application.findUnique({
      where: { id },
      include: {
        invoices: { orderBy: { id: 'desc' } },
        materials: { orderBy: { id: 'desc' } },
      },
    });
    if (!app) throw new NotFoundException('Application not found');

    return {
      ...app,
      createdAt: app.createdAt.toISOString(),
      wordFile: this.uploads.toPublicUrl(app.wordFile),
      invoices: app.invoices.map((i) => ({
        ...i,
        amount: i.amount.toString(),
        paidAt: i.paidAt ? i.paidAt.toISOString() : null,
        pdfFile: this.uploads.toPublicUrl(i.pdfFile),
      })),
      materials: app.materials.map((m) => ({
        ...m,
        deliveredAt: m.deliveredAt ? m.deliveredAt.toISOString() : null,
      })),
    };
  }

  async update(id: string, dto: UpdateApplicationDto) {
    try {
      const updated = await this.prisma.application.update({
        where: { id },
        data: {
          ...(dto.applicationNumber !== undefined
            ? { applicationNumber: dto.applicationNumber }
            : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.comment !== undefined ? { comment: dto.comment } : {}),
        },
      });
      return {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
        wordFile: this.uploads.toPublicUrl(updated.wordFile),
      };
    } catch {
      throw new NotFoundException('Application not found');
    }
  }

  async listInvoices(applicationId: string) {
    const app = await this.prisma.application.findUnique({
      where: { id: applicationId },
      select: { id: true },
    });
    if (!app) throw new NotFoundException('Application not found');

    const invoices = await this.prisma.invoice.findMany({
      where: { applicationId },
      orderBy: { id: 'desc' },
    });

    return invoices.map((i) => ({
      ...i,
      amount: i.amount.toString(),
      paidAt: i.paidAt ? i.paidAt.toISOString() : null,
      pdfFile: this.uploads.toPublicUrl(i.pdfFile),
    }));
  }

  async listMaterials(applicationId: string) {
    const app = await this.prisma.application.findUnique({
      where: { id: applicationId },
      select: { id: true },
    });
    if (!app) throw new NotFoundException('Application not found');

    const materials = await this.prisma.material.findMany({
      where: { applicationId },
      orderBy: { id: 'desc' },
    });

    return materials.map((m) => ({
      ...m,
      deliveredAt: m.deliveredAt ? m.deliveredAt.toISOString() : null,
    }));
  }
}
