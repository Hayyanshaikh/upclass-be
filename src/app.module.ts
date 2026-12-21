import { ConfigModule } from '@nestjs/config';
import { Module } from '@nestjs/common';
import { AppController } from './app.controller.ts';
import { AppService } from './app.service.ts';
import { AuthModule } from './api/auth/auth.module.ts';
import { UserModule } from './api/user/user.module.ts';
import { PrismaModule } from './database/prisma.module.ts';
import { RolesModule } from './api/roles/roles.module.ts';
import { PermissionsModule } from './api/permissions/permissions.module.ts';
import { TeachersModule } from './api/teachers/teachers.module.ts';
import { StudentsModule } from './api/students/students.module.ts';
import { SubjectsModule } from './api/subjects/subjects.module.ts';
import { ClassesModule } from './api/classes/classes.module.ts';
import { SectionsModule } from './api/sections/sections.module.ts';
import { PeriodsModule } from './api/periods/periods.module.ts';
import { TimetableModule } from './api/timetable/timetable.module.ts';
import { TeacherAttendanceModule } from './api/teacher-attendance/teacher-attendance.module.ts';
import { StudentAttendanceModule } from './api/student-attendance/student-attendance.module.ts';
import { AcademicYearsModule } from './api/academic-years/academic-years.module.ts';
import { AcademicTermsModule } from './api/academic-terms/academic-terms.module.ts';
import { AcademicYearTermsModule } from './api/academic-year-terms/academic-year-terms.module.ts';
import { LeavePoliciesModule } from './api/leave-policies/leave-policies.module.ts';
import { LeaveRequestsModule } from './api/leave-requests/leave-requests.module.ts';
import { CloudinaryModule } from './api/cloudinary/cloudinary.module.js';
import { SchoolsModule } from './api/schools/schools.module.js';
import { PlansModule } from './api/plans/plans.module.ts';
import { SubscriptionsModule } from './api/subscriptions/subscriptions.module.ts';
import { DashboardModule } from './api/dashboard/dashboard.module.ts';
import { NotificationsModule } from './api/notifications/notifications.module.ts';
import { FeesModule } from './api/fees/fees.module.ts';
import { ExamsModule } from './api/exams/exams.module.ts';
import { WorkManagementModule } from './api/work-management/work-management.module.ts';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    AuthModule,
    UserModule,
    RolesModule,
    PermissionsModule,
    TeachersModule,
    StudentsModule,
    SubjectsModule,
    ClassesModule,
    SectionsModule,
    PeriodsModule,
    TimetableModule,
    TeacherAttendanceModule,
    StudentAttendanceModule,
    AcademicYearsModule,
    AcademicTermsModule,
    AcademicYearTermsModule,
    LeavePoliciesModule,
    LeaveRequestsModule,
    CloudinaryModule,
    SchoolsModule,
    PlansModule,
    SubscriptionsModule,
    DashboardModule,
    NotificationsModule,
    FeesModule,
    ExamsModule,
    WorkManagementModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
