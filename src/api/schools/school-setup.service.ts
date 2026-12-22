import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.ts';
import { Blueprint, BlueprintClass } from './blueprints/blueprint.types.ts';
import {
  ClassStatus,
  PeriodStatus,
  PeriodType,
  SectionStatus,
} from '../../generated/prisma/enums.ts';
import { defaultBlueprint } from './blueprints/default.blueprint.ts';

export type BlueprintPayload = Blueprint & {
  blueprintName?: string;
};

@Injectable()
export class SchoolSetupService {
  private blueprints: Map<string, Blueprint> = new Map();

  constructor(private readonly prisma: PrismaService) {
    this.registerBlueprint('default', defaultBlueprint);
  }

  registerBlueprint(key: string, blueprint: Blueprint): void {
    this.blueprints.set(key, blueprint);
  }

  getBlueprint(key: string): Blueprint {
    const blueprint = this.blueprints.get(key);
    if (!blueprint) {
      throw new NotFoundException(`Blueprint "${key}" not found.`);
    }
    return blueprint;
  }

  getBlueprints(): { key: string; name: string; description?: string }[] {
    return Array.from(this.blueprints.entries()).map(([key, bp]) => ({
      key,
      name: bp.name,
      description: bp.description,
    }));
  }

  async applyBlueprint(
    schoolId: string,
    blueprintKey: string,
    overrides?: {
      classes?: string[];
      sections?: string[];
      openingTime?: string;
      closingTime?: string;
      workingDays?: string[];
    },
  ): Promise<{
    classesCreated: number;
    sectionsCreated: number;
    periodsCreated: number;
  }> {
    const blueprint = this.getBlueprint(blueprintKey);

    const effectiveClasses: string[] =
      overrides?.classes ?? blueprint.classes.map((c: BlueprintClass) => c.name);

    const effectiveSections: string[] =
      overrides?.sections ?? blueprint.sections;

    return this.prisma.runInTransaction(async (tx) => {
      // 1. Ensure section names exist
      for (const sectionName of effectiveSections) {
        await tx.section.upsert({
          where: {
            schoolId_name: { schoolId, name: sectionName },
          },
          update: {},
          create: {
            schoolId,
            name: sectionName,
            status: SectionStatus.ACTIVE,
          },
        });
      }

      // Fetch section IDs
      const sections = await tx.section.findMany({
        where: {
          schoolId,
          name: { in: effectiveSections },
        },
        select: { id: true, name: true },
      });

      const sectionIds = sections.map((s) => s.id);
      const sectionIdByName = new Map(sections.map((s) => [s.name, s.id]));

      // 2. Ensure classes exist
      let classesCreated = 0;
      for (const className of effectiveClasses) {
        const existingClass = await tx.class.findFirst({
          where: {
            schoolId,
            name: className,
            academicYear: { status: 'ACTIVE' },
          },
          select: { id: true, academicYearId: true, sections: true },
        });

        if (!existingClass) {
          const activeYear = await tx.academicYear.findFirst({
            where: { schoolId, status: 'ACTIVE' },
          });
          if (!activeYear) {
            throw new Error('No active academic year found for school.');
          }

          const classSections = effectiveSections
            .map((secName) => {
              const sectionId = sectionIdByName.get(secName);
              if (!sectionId) throw new Error(`Section "${secName}" not found.`);
              return {
                sectionId,
                teacherId: null,
              };
            });

          await tx.class.create({
            data: {
              schoolId,
              name: className,
              academicYearId: activeYear.id,
              status: ClassStatus.ACTIVE,
              sections: {
                create: classSections,
              },
            },
          });
          classesCreated++;
        }
      }

      // 3. Periods
      let periodsCreated = 0;
      for (const period of blueprint.periods) {
        const existing = await tx.period.findFirst({
          where: {
            schoolId,
            name: period.name,
          },
          select: { id: true },
        });

        if (!existing) {
          await tx.period.create({
            data: {
              schoolId,
              name: period.name,
              startTime: period.startTime,
              endTime: period.endTime,
              type: (period.type ?? 'PERIOD') as PeriodType,
              sortOrder: period.sortOrder ?? 0,
              status: PeriodStatus.ACTIVE,
            },
          });
          periodsCreated++;
        }
      }

      // 4. Timings overrides on school row
      if (
        overrides?.openingTime ||
        overrides?.closingTime ||
        overrides?.workingDays
      ) {
        await tx.school.update({
          where: { id: schoolId },
          data: {
            ...(overrides?.openingTime && { openingTime: overrides.openingTime }),
            ...(overrides?.closingTime && {
              closingTime: overrides.closingTime,
            }),
            ...(overrides?.workingDays && {
              workingDays: overrides.workingDays,
            }),
          },
        });
      }

      return {
        classesCreated,
        sectionsCreated: sectionIds.length,
        periodsCreated,
      };
    });
  }
}
