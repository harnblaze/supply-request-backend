import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ApplicationStatus,
  DeliveryStatus,
  Prisma,
} from '../../../generated/prisma/client';
import type { CreateMaterialDto } from './dto/create-material.dto';
import type { ListMaterialsQueryDto } from './dto/list-materials.query.dto';
import type { UpdateMaterialDto } from './dto/update-material.dto';

function computeDeliveryStatus(
  ordered: number,
  delivered: number,
): DeliveryStatus {
  if (delivered >= ordered) return DeliveryStatus.DELIVERED;
  if (delivered > 0) return DeliveryStatus.PARTIALLY;
  return DeliveryStatus.NOT_DELIVERED;
}

async function recomputeApplicationDeliveryStatus(
  tx: Prisma.TransactionClient,
  applicationId: string,
): Promise<void> {
  const materialsCount = await tx.material.count({ where: { applicationId } });
  if (materialsCount === 0) return;

  const deliveredCount = await tx.material.count({
    where: { applicationId, deliveryStatus: DeliveryStatus.DELIVERED },
  });

  const nextStatus =
    deliveredCount === materialsCount
      ? ApplicationStatus.FULLY_DELIVERED
      : ApplicationStatus.PARTIALLY_DELIVERED;

  await tx.application.update({
    where: { id: applicationId },
    data: { status: nextStatus },
  });
}

@Injectable()
export class MaterialsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateMaterialDto) {
    const deliveredQuantity = dto.deliveredQuantity ?? 0;
    const deliveryStatus = computeDeliveryStatus(
      dto.orderedQuantity,
      deliveredQuantity,
    );

    const created = await this.prisma.$transaction(async (tx) => {
      const app = await tx.application.findUnique({
        where: { id: dto.applicationId },
        select: { id: true },
      });
      if (!app) throw new NotFoundException('Application not found');

      const material = await tx.material.create({
        data: {
          applicationId: dto.applicationId,
          name: dto.name,
          orderedQuantity: dto.orderedQuantity,
          deliveredQuantity,
          deliveryStatus,
          ...(deliveryStatus === DeliveryStatus.DELIVERED
            ? { deliveredAt: new Date() }
            : {}),
        },
      });

      await recomputeApplicationDeliveryStatus(tx, dto.applicationId);

      return material;
    });

    return {
      ...created,
      deliveredAt: created.deliveredAt
        ? created.deliveredAt.toISOString()
        : null,
    };
  }

  async update(id: string, dto: UpdateMaterialDto) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.material.findUnique({
        where: { id },
        select: {
          id: true,
          applicationId: true,
          orderedQuantity: true,
          deliveredQuantity: true,
          deliveredAt: true,
        },
      });
      if (!existing) throw new NotFoundException('Material not found');

      if (dto.deliveredQuantity === undefined) return existing;

      const deliveredQuantity = dto.deliveredQuantity;
      const deliveryStatus = computeDeliveryStatus(
        existing.orderedQuantity,
        deliveredQuantity,
      );
      const nextDeliveredAt =
        deliveryStatus === DeliveryStatus.DELIVERED
          ? (existing.deliveredAt ?? new Date())
          : null;

      const material = await tx.material.update({
        where: { id },
        data: {
          deliveredQuantity,
          deliveryStatus,
          deliveredAt: nextDeliveredAt,
        },
      });

      await recomputeApplicationDeliveryStatus(tx, existing.applicationId);

      return material;
    });

    return {
      ...updated,
      deliveredAt: updated.deliveredAt
        ? updated.deliveredAt.toISOString()
        : null,
    };
  }

  async list(query: ListMaterialsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where = {
      ...(query.name
        ? { name: { contains: query.name, mode: 'insensitive' as const } }
        : {}),
      ...(query.applicationNumber
        ? {
            application: {
              applicationNumber: {
                contains: query.applicationNumber,
                mode: 'insensitive' as const,
              },
            },
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.material.findMany({
        where,
        include: {
          application: { select: { id: true, applicationNumber: true } },
        },
        orderBy: { id: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.material.count({ where }),
    ]);

    return {
      items: items.map((m) => ({
        ...m,
        deliveredAt: m.deliveredAt ? m.deliveredAt.toISOString() : null,
      })),
      meta: { page, limit, total },
    };
  }
}
