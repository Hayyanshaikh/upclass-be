import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, SubscriptionStatus } from '../../generated/prisma/client.ts';
import { PrismaService } from '../../database/prisma.service.ts';
import {
  GRACE_PERIOD_DAYS,
  sellableModuleKeys,
} from '../../common/constants/subscription.ts';
import {
  addDays,
  toSubscriptionSummary,
} from '../subscriptions/subscription.util.ts';
import { CreateSchoolDto } from './dto/create-school.dto.ts';
import { UpdateSchoolDto } from './dto/update-school.dto.ts';
import { FindSchoolsQueryDto } from './dto/find-schools-query.dto.ts';
import {
  SchoolFindOneResponseDto,
  SchoolsResponseDto,
} from './dto/schools-response.dto.ts';
import * as bcrypt from 'bcrypt';
import { SchoolDefaultsService } from './school-defaults.service.ts';
import { CloudinaryService } from '../cloudinary/cloudinary.service.ts';
import { NotificationsService } from '../notifications/notifications.service.ts';

const latestSubscriptionInclude = {
  where: { status: { not: SubscriptionStatus.CANCELLED } },
  orderBy: { createdAt: 'desc' },
  take: 1,
  include: { plan: { include: { modules: { include: { module: true } } } } },
} as const;

@Injectable()
export class SchoolsService {
  private readonly logger = new Logger(SchoolsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly schoolDefaultsService: SchoolDefaultsService,
    private readonly cloudinary: CloudinaryService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(dto: CreateSchoolDto): Promise<SchoolFindOneResponseDto> {
    const {
      name,
      email,
      phone,
      address,
      isActive,
      adminPassword,
    } = dto;

    try {
      if (!name?.trim()) {
        throw new BadRequestException('School name is required.');
      }

      if (!adminPassword) {
        throw new BadRequestException('Admin password is required.');
      }

      const schoolEmail = email?.trim() ?? '';

      if (!schoolEmail) {
        throw new BadRequestException('Email is required.');
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(schoolEmail)) {
        throw new BadRequestException('Please enter a valid email address.');
      }

      const schoolPhone = phone?.trim() ?? '';

      if (!schoolPhone) {
        throw new BadRequestException('Phone number is required.');
      }

      if (!/^\+?[\d\s\-()]{7,20}$/.test(schoolPhone)) {
        throw new BadRequestException(
          'Please enter a valid phone number.',
        );
      }

      const hashedPassword = await bcrypt.hash(adminPassword, 12);

      // School defaults seeding is long; runInTransaction allows the shared
      // 15s window instead of Prisma's 5s interactive-transaction default.
      const result = await this.prisma.runInTransaction(async (tx) => {
        const school = await tx.school.create({
          data: {
            name: name.trim(),
            email: schoolEmail,
            phone: schoolPhone,
            address: address?.trim() ?? null,
            isActive: isActive ?? true,
          },
        });

        // New schools start on a trial of the complete plan so they can
        // use the system immediately while Super Admin assigns a real plan.
        const defaultPlan = await tx.plan.findUnique({
          where: { slug: 'complete_school_system' },
          select: {
            id: true,
            trialDays: true,
            modules: {
              select: { module: { select: { key: true, isActive: true } } },
            },
          },
        });

        const planModuleKeys = defaultPlan
          ? defaultPlan.modules
              .filter(({ module }) => module.isActive)
              .map(({ module }) => module.key)
          : sellableModuleKeys;

        await this.schoolDefaultsService.createDefaults(
          tx,
          school.id,
          school.name,
          planModuleKeys,
          dto.setup,
        );

        if (defaultPlan) {
          const startDate = new Date();
          const trialEndsAt = addDays(
            startDate,
            defaultPlan.trialDays || 14,
          );

          await tx.schoolSubscription.create({
            data: {
              schoolId: school.id,
              planId: defaultPlan.id,
              status: SubscriptionStatus.TRIAL,
              startDate,
              endDate: trialEndsAt,
              trialEndsAt,
              graceEndsAt: addDays(trialEndsAt, GRACE_PERIOD_DAYS),
            },
          });
        }

        // School Admin role retrieve karein
        const adminRole = await tx.role.findFirstOrThrow({
          where: {
            schoolId: school.id,
            slug: 'school_admin',
          },
        });

        const existingEmail = await tx.user.findUnique({
          where: { email: schoolEmail },
          select: { id: true },
        });

        if (existingEmail) {
          throw new ConflictException('Email already exists.');
        }

        const existingPhone = await tx.user.findUnique({
          where: { phone: schoolPhone },
          select: { id: true },
        });

        if (existingPhone) {
          throw new ConflictException('Phone number already exists.');
        }

        await tx.user.create({
          data: {
            name: name.trim(),
            email: schoolEmail,
            phone: schoolPhone,
            password: hashedPassword,
            roleId: adminRole.id,
            schoolId: school.id,
            isActive: true,
            isSystem: false,
          },
        });

        return school;
      });

      try {
        const superAdmins = await this.notificationsService.superAdminUserIds();

        await this.notificationsService.notify('school.created', superAdmins, {
          schoolId: null,
          type: 'school.created',
          title: 'New school registered',
          message: `${result.name} has been registered on Upclass.`,
          linkUrl: '/schools',
        });
      } catch {
        // Ignored intentionally.
      }

      return {
        statusCode: HttpStatus.CREATED,
        message: 'School and School Admin created successfully.',
        data: result,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        if (
          Array.isArray(error.meta?.target) &&
          error.meta.target.includes('phone')
        ) {
          throw new ConflictException('Phone number already exists.');
        }

        throw new ConflictException('Email already exists.');
      }

      this.handlePrismaError(error);
    }
  }

  async findAll(query: FindSchoolsQueryDto): Promise<SchoolsResponseDto> {
    const { limit = 10, offset = 0, searchKey, status, planId } = query;

    const where: Prisma.SchoolWhereInput = {
      ...(searchKey && {
        OR: [
          { name: { contains: searchKey, mode: 'insensitive' } },
          { email: { contains: searchKey, mode: 'insensitive' } },
          { address: { contains: searchKey, mode: 'insensitive' } },
        ],
      }),
      ...(status && { isActive: status === 'active' }),
      ...(planId && {
        subscriptions: {
          some: {
            planId,
            status: { not: SubscriptionStatus.CANCELLED },
          },
        },
      }),
    };

    try {
      const [data, total] = await Promise.all([
        this.prisma.school.findMany({
          where,
          take: limit,
          skip: offset,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          include: {
            _count: {
              select: {
                users: true,
              },
            },
            subscriptions: latestSubscriptionInclude,
          },
        }),
        this.prisma.school.count({ where }),
      ]);

      return {
        data: data.map((school) => this.toSchoolData(school)),
        total,
        message: 'Schools retrieved successfully.',
        statusCode: HttpStatus.OK,
      };
    } catch {
      throw new InternalServerErrorException('Failed to retrieve schools.');
    }
  }

  async findOne(id: string): Promise<SchoolFindOneResponseDto> {
    try {
      const school = await this.prisma.school.findUnique({
        where: { id },
        include: {
          _count: {
            select: {
              users: true,
            },
          },
          subscriptions: latestSubscriptionInclude,
        },
      });

      if (!school) {
        throw new NotFoundException(`School with ID "${id}" was not found.`);
      }

      return {
        statusCode: HttpStatus.OK,
        message: 'School retrieved successfully.',
        data: this.toSchoolData(school),
      };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new InternalServerErrorException('Failed to retrieve school.');
    }
  }

  async update(
    id: string,
    dto: UpdateSchoolDto,
  ): Promise<SchoolFindOneResponseDto> {
    const {
      name,
      email,
      phone,
      address,
      isActive,

      // School Profile
      logo,
      shortCode,
      schoolType,
      educationSystem,
      establishedYear,
      description,

      // Administration Details
      principalName,
      vicePrincipalName,
      adminContact,
      ownerName,

      // School Settings
      dateFormat,
      feeDueDate,
      workingDays,

      // School Timings
      openingTime,
      closingTime,
    } = dto;

    try {
      const school = await this.prisma.school.findUnique({
        where: { id },
      });

      if (!school) {
        throw new NotFoundException(`School with ID "${id}" was not found.`);
      }

      // Get existing Cloudinary logo public ID
      const currentLogoPublicId = this.cloudinary.extractPublicIdFromImageUrl(
        school.logo,
      );

      if (name !== undefined && !name?.trim()) {
        throw new BadRequestException('School name cannot be empty.');
      }

      if (email !== undefined && !email?.trim()) {
        throw new BadRequestException('Email is required.');
      }

      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new BadRequestException('Please enter a valid email address.');
      }

      const updateData: Prisma.SchoolUpdateInput = {};

      // Existing Fields
      if (name !== undefined) updateData.name = name.trim();
      if (email !== undefined) updateData.email = email.trim();
      if (phone !== undefined) updateData.phone = phone?.trim() ?? null;
      if (address !== undefined) updateData.address = address?.trim() ?? null;

      if (isActive !== undefined && isActive !== null) {
        updateData.isActive = isActive;
      }

      // School Profile
      if (logo !== undefined) updateData.logo = logo;
      if (shortCode !== undefined) updateData.shortCode = shortCode;
      if (schoolType !== undefined) updateData.schoolType = schoolType;

      if (educationSystem !== undefined) {
        updateData.educationSystem = educationSystem;
      }

      if (establishedYear !== undefined) {
        updateData.establishedYear = establishedYear;
      }

      if (description !== undefined) {
        updateData.description = description;
      }

      // Administration Details
      if (principalName !== undefined) {
        updateData.principalName = principalName;
      }

      if (vicePrincipalName !== undefined) {
        updateData.vicePrincipalName = vicePrincipalName;
      }

      if (adminContact !== undefined) {
        updateData.adminContact = adminContact;
      }

      if (ownerName !== undefined) {
        updateData.ownerName = ownerName;
      }

      // School Settings
      if (dateFormat !== undefined) {
        updateData.dateFormat = dateFormat;
      }

      if (feeDueDate !== undefined) {
        updateData.feeDueDate = feeDueDate;
      }

      if (workingDays !== undefined) {
        updateData.workingDays = workingDays;
      }

      // School Timings
      if (openingTime !== undefined) {
        updateData.openingTime = openingTime;
      }

      if (closingTime !== undefined) {
        updateData.closingTime = closingTime;
      }

      // Update School
      const updated = await this.prisma.school.update({
        where: { id },
        data: updateData,
        include: {
          _count: {
            select: {
              users: true,
            },
          },
        },
      });

      // Delete old Cloudinary logo after successful database update
      if (logo !== undefined && currentLogoPublicId) {
        const newLogoPublicId =
          this.cloudinary.extractPublicIdFromImageUrl(logo);

        if (currentLogoPublicId !== newLogoPublicId) {
          await this.cloudinary.deleteImageSafely(currentLogoPublicId);
        }
      }

      console.log('Old Logo URL:', school.logo);
      console.log('Old Public ID:', currentLogoPublicId);
      console.log('New Logo URL:', logo);
      console.log(
        'New Public ID:',
        this.cloudinary.extractPublicIdFromImageUrl(logo),
      );

      return {
        statusCode: HttpStatus.OK,
        message: 'School updated successfully.',
        data: {
          ...updated,
          usersCount: updated._count.users,
        },
      };
    } catch (error) {
      if (error instanceof HttpException) throw error;

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('School with this email already exists.');
      }

      this.handlePrismaError(error, id);
    }
  }

  async remove(id: string): Promise<SchoolFindOneResponseDto> {
    try {
      const school = await this.prisma.school.findUnique({
        where: { id },
        include: {
          users: { select: { id: true } },
        },
      });

      if (!school) {
        throw new NotFoundException(`School with ID "${id}" was not found.`);
      }

      // Check if school has associated users
      if (school.users.length > 0) {
        throw new ConflictException(
          'School has associated users. Please remove or reassign users before deleting the school.',
        );
      }

      await this.prisma.school.delete({
        where: { id },
      });

      return {
        statusCode: HttpStatus.OK,
        message: 'School deleted successfully.',
        data: school,
      };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2003' || error.code === 'P2014')
      ) {
        throw new ConflictException(
          'School is connected to other records. Cannot delete.',
        );
      }
      this.handlePrismaError(error, id);
    }
  }

  // Hard-deletes the school and everything attached to it. Restrict relations
  // are cleared child-first so the final school.delete() never hits a foreign
  // key; users are removed with their teachers so User.role / Teacher.user
  // restrictions are satisfied before roles are deleted. Cloudinary image URLs
  // are collected before the rows disappear and purged best-effort afterwards.
  async forceRemove(id: string): Promise<SchoolFindOneResponseDto> {
    const school = await this.prisma.school.findUnique({ where: { id } });

    if (!school) {
      throw new NotFoundException(`School with ID "${id}" was not found.`);
    }

    const assetPublicIds = new Set<string>();
    const collectAsset = (url: string | null | undefined) => {
      const publicId = this.cloudinary.extractPublicIdFromImageUrl(url);

      if (publicId) assetPublicIds.add(publicId);
    };

    collectAsset(school.logo);

    try {
      await this.prisma.runInTransaction(async (tx) => {
        const users = await tx.user.findMany({
          where: { schoolId: id },
          select: { id: true, imageUrl: true },
        });
        const userIds = users.map((user) => user.id);

        users.forEach((user) => collectAsset(user.imageUrl));

        const teachers = await tx.teacher.findMany({
          where: {
            OR: [
              { schoolId: id },
              ...(userIds.length > 0 ? [{ userId: { in: userIds } }] : []),
            ],
          },
          select: { id: true, image: true, imagePublicId: true },
        });
        const teacherIds = teachers.map((teacher) => teacher.id);

        teachers.forEach((teacher) => {
          if (teacher.imagePublicId) assetPublicIds.add(teacher.imagePublicId);

          collectAsset(teacher.image);
        });

        const studentPhotos = await tx.student.findMany({
          where: { schoolId: id, photo: { not: null } },
          select: { photo: true },
        });

        studentPhotos.forEach((student) => collectAsset(student.photo));

        const attachmentFiles = await tx.leaveRequestAttachment.findMany({
          where: { leaveRequest: { schoolId: id } },
          select: { url: true },
        });

        attachmentFiles.forEach((attachment) => collectAsset(attachment.url));

        if (teacherIds.length > 0) {
          const teacherDocuments = await tx.documents.findMany({
            where: { teacherId: { in: teacherIds } },
            select: { documentUrl: true },
          });

          teacherDocuments.forEach((document) =>
            collectAsset(document.documentUrl),
          );

          await tx.documents.deleteMany({
            where: { teacherId: { in: teacherIds } },
          });
          await tx.teacher.deleteMany({ where: { id: { in: teacherIds } } });
        }

        await tx.leaveRequestAttachment.deleteMany({
          where: { leaveRequest: { schoolId: id } },
        });
        await tx.leaveRequest.deleteMany({ where: { schoolId: id } });
        await tx.studentAttendance.deleteMany({ where: { schoolId: id } });
        await tx.feePaymentLine.deleteMany({
          where: { payment: { schoolId: id } },
        });
        await tx.feePayment.deleteMany({ where: { schoolId: id } });
        await tx.studentFee.deleteMany({ where: { schoolId: id } });
        await tx.feeHead.deleteMany({
          where: { feeStructure: { schoolId: id } },
        });
        await tx.feeStructure.deleteMany({ where: { schoolId: id } });
        await tx.timetableEntry.deleteMany({ where: { schoolId: id } });
        await tx.classSection.deleteMany({
          where: { class: { schoolId: id } },
        });
        await tx.student.deleteMany({ where: { schoolId: id } });
        await tx.teacherAttendance.deleteMany({ where: { schoolId: id } });
        await tx.class.deleteMany({ where: { schoolId: id } });
        await tx.academicYearTerm.deleteMany({
          where: { academicYear: { schoolId: id } },
        });
        await tx.academicTerm.deleteMany({ where: { schoolId: id } });
        await tx.academicYear.deleteMany({ where: { schoolId: id } });
        await tx.period.deleteMany({ where: { schoolId: id } });
        await tx.section.deleteMany({ where: { schoolId: id } });
        await tx.subject.deleteMany({ where: { schoolId: id } });
        await tx.leavePolicy.deleteMany({ where: { schoolId: id } });
        await tx.leavePolicySetting.deleteMany({ where: { schoolId: id } });
        await tx.notificationSetting.deleteMany({ where: { schoolId: id } });
        await tx.notification.deleteMany({ where: { schoolId: id } });

        if (userIds.length > 0) {
          await tx.user.deleteMany({ where: { id: { in: userIds } } });
        }

        await tx.role.deleteMany({ where: { schoolId: id } });

        await tx.school.delete({ where: { id } });
      });

      await Promise.allSettled(
        [...assetPublicIds].map((publicId) =>
          this.cloudinary.deleteImageSafely(publicId),
        ),
      );

      return {
        statusCode: HttpStatus.OK,
        message: 'School and all linked records deleted successfully.',
        data: school,
      };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2003' || error.code === 'P2014')
      ) {
        throw new ConflictException(
          'Some linked records could not be deleted. Nothing was removed.',
        );
      }
      this.handlePrismaError(error, id);
    }
  }

  private toSchoolData(
    school: Prisma.SchoolGetPayload<{
      include: {
        _count: { select: { users: true } };
        subscriptions: typeof latestSubscriptionInclude;
      };
    }>,
  ) {
    const { subscriptions, _count, ...rest } = school;

    return {
      ...rest,
      usersCount: _count.users,
      subscription: subscriptions[0]
        ? toSubscriptionSummary(subscriptions[0])
        : null,
    };
  }

  private handlePrismaError(error: unknown, id?: string): never {
    if (error instanceof HttpException) throw error;
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException('School with this email already exists.');
      }
      if (error.code === 'P2025') {
        throw new NotFoundException(`School with ID "${id}" was not found.`);
      }
      this.logger.error(
        `School operation failed with Prisma error ${error.code}: ${error.message}`,
        error.meta ? JSON.stringify(error.meta) : undefined,
      );
    } else {
      this.logger.error(
        'School operation failed with an unexpected error',
        error instanceof Error ? error.stack : String(error),
      );
    }
    throw new InternalServerErrorException('School operation failed.');
  }
}
