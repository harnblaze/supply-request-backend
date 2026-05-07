import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ApplicationStatus,
  InvoiceStatus,
} from '../../../generated/prisma/client';
import { UploadsService } from '../../common/uploads/uploads.service';
import type { CreateInvoiceDto } from './dto/create-invoice.dto';
import type { UpdateInvoiceDto } from './dto/update-invoice.dto';

function parsePositiveAmount(raw: string): string {
  const normalized = raw.trim().replace(',', '.');
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) {
    throw new BadRequestException('amount must be a positive number');
  }
  return normalized;
}

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploads: UploadsService,
  ) {}

  async create(dto: CreateInvoiceDto) {
    const amount = parsePositiveAmount(dto.amount);

    const app = await this.prisma.application.findUnique({
      where: { id: dto.applicationId },
      select: { id: true },
    });
    if (!app) throw new NotFoundException('Application not found');

    const created = await this.prisma.invoice.create({
      data: {
        applicationId: dto.applicationId,
        supplier: dto.supplier,
        amount,
      },
    });

    return {
      ...created,
      amount: created.amount.toString(),
      paidAt: created.paidAt ? created.paidAt.toISOString() : null,
      pdfFile: this.uploads.toPublicUrl(created.pdfFile),
    };
  }

  async selectForPayment(id: string) {
    try {
      const updated = await this.prisma.invoice.update({
        where: { id },
        data: { status: InvoiceStatus.SELECTED_FOR_PAYMENT },
      });
      return {
        ...updated,
        amount: updated.amount.toString(),
        paidAt: updated.paidAt ? updated.paidAt.toISOString() : null,
        pdfFile: this.uploads.toPublicUrl(updated.pdfFile),
      };
    } catch {
      throw new NotFoundException('Invoice not found');
    }
  }

  async markPaid(id: string) {
    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const invoice = await tx.invoice.update({
          where: { id },
          data: { status: InvoiceStatus.PAID, paidAt: new Date() },
        });

        const app = await tx.application.findUnique({
          where: { id: invoice.applicationId },
          select: { id: true, status: true },
        });
        if (!app) throw new NotFoundException('Application not found');

        if (app.status !== ApplicationStatus.FULLY_DELIVERED) {
          await tx.application.update({
            where: { id: app.id },
            data: { status: ApplicationStatus.PAID },
          });
        }

        return invoice;
      });

      return {
        ...updated,
        amount: updated.amount.toString(),
        paidAt: updated.paidAt ? updated.paidAt.toISOString() : null,
        pdfFile: this.uploads.toPublicUrl(updated.pdfFile),
      };
    } catch (e) {
      if (e instanceof NotFoundException) throw e;
      throw new NotFoundException('Invoice not found');
    }
  }

  async update(id: string, dto: UpdateInvoiceDto) {
    const amount =
      dto.amount !== undefined ? parsePositiveAmount(dto.amount) : undefined;

    try {
      const updated = await this.prisma.invoice.update({
        where: { id },
        data: {
          ...(dto.supplier !== undefined ? { supplier: dto.supplier } : {}),
          ...(amount !== undefined ? { amount } : {}),
        },
      });
      return {
        ...updated,
        amount: updated.amount.toString(),
        paidAt: updated.paidAt ? updated.paidAt.toISOString() : null,
        pdfFile: this.uploads.toPublicUrl(updated.pdfFile),
      };
    } catch {
      throw new NotFoundException('Invoice not found');
    }
  }
}
