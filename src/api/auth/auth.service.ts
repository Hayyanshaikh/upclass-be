import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

import { PrismaService } from '../../database/prisma.service.ts';
import { LoginDto } from './dto/login.dto.ts';
import {
  LoginResponseDto,
  LoginResponseUserDto,
} from '../user/dto/user-response.dto.ts';
import { toSubscriptionSummary } from '../subscriptions/subscription.util.ts';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async login(loginDto: LoginDto): Promise<LoginResponseDto> {
    try {
      const { identifier, password } = loginDto;
      const errors: string[] = [];

      // Validate input
      if (!identifier?.trim()) {
        errors.push('Email or phone number is required.');
      }

      if (!password?.trim()) {
        errors.push('Password is required.');
      }

      // Return all validation errors together
      if (errors.length > 0) {
        throw new HttpException({ errors }, HttpStatus.BAD_REQUEST);
      }

      const loginIdentifier = identifier.trim();

      // Find user
      const user = await this.prisma.user.findFirst({
        where: {
          OR: [
            { email: { equals: loginIdentifier, mode: 'insensitive' } },
            { phone: loginIdentifier },
          ],
        },
        select: {
          password: true,
          name: true,
          isActive: true,
          id: true,
          email: true,
          phone: true,
          imageUrl: true,
          roleId: true,
          isSystem: true,
          school: {
            select: {
              id: true,
              name: true,
              isActive: true,
              subscriptions: {
                where: { status: { not: 'CANCELLED' } },
                orderBy: { createdAt: 'desc' },
                take: 1,
                include: {
                  plan: {
                    include: {
                      modules: { include: { module: true } },
                    },
                  },
                },
              },
            },
          },
          role: {
            select: {
              id: true,
              name: true,
              slug: true,
              permissions: {
                select: {
                  permission: {
                    select: {
                      key: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!user) {
        throw new HttpException(
          'Invalid email or phone number.',
          HttpStatus.UNAUTHORIZED,
        );
      }

      // Verify password
      const isPasswordValid = await bcrypt.compare(password, user.password);

      if (!isPasswordValid) {
        throw new HttpException('Invalid password.', HttpStatus.UNAUTHORIZED);
      }

      // Check account status
      if (!user.isActive) {
        throw new HttpException(
          'Your account is inactive.',
          HttpStatus.UNAUTHORIZED,
        );
      }

      // Check account status
      if (user.school && !user.school.isActive) {
        throw new HttpException(
          'Your school account is inactive.',
          HttpStatus.UNAUTHORIZED,
        );
      }

      // Generate JWT
      const payload = {
        sub: user.id,
        email: user.email,
        role: user.roleId,
        schoolId: user.school?.id ?? '',
      };

      const accessToken = await this.jwtService.signAsync(payload);
      const subscription = user.school?.subscriptions?.[0] ?? null;

      const userReturn: LoginResponseUserDto = {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        imageUrl: user.imageUrl,
        roleId: user.roleId,
        school: {
          id: user?.school?.id || '',
          name: user?.school?.name || '',
          subscription: subscription
            ? toSubscriptionSummary(subscription)
            : null,
        },
        role: {
          id: user.role.id,
          name: user.role.name,
          slug: user.role.slug,
          permissions: user.role.permissions.map((permission) => ({
            key: permission.permission.key,
          })),
        },
        isActive: user.isActive,
        isSystem: user.isSystem,
      };

      return {
        accessToken,
        user: userReturn,
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      console.error('LOGIN ERROR:', error);

      throw new HttpException(
        { errors: ['An unexpected error occurred.'] },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
