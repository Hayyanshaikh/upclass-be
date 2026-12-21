export type ModuleAction = 'View' | 'Create' | 'Edit' | 'Delete';

export interface ModuleDefinition {
  key: string;
  name: string;
  icon?: string;
  basePath?: string;
  actions?: ModuleAction[];
  isCore?: boolean;
}

export interface PermissionGroupDefinition {
  name: string;
  modules: ModuleDefinition[];
}

export const defaultModuleActions: ModuleAction[] = [
  'View',
  'Create',
  'Edit',
  'Delete',
];

// Core modules are always available to every school and are never part of a plan.
export const permissionGroups: PermissionGroupDefinition[] = [
  {
    name: 'Dashboard',
    modules: [
      {
        key: 'dashboard',
        name: 'Dashboard',
        icon: 'LuLayoutDashboard',
        basePath: '/',
        actions: ['View'],
        isCore: true,
      },
    ],
  },
  {
    name: 'People',
    modules: [
      {
        key: 'students',
        name: 'Students',
        icon: 'LuUsers',
        basePath: '/students',
        isCore: true,
      },
      {
        key: 'teachers',
        name: 'Teachers',
        icon: 'LuUserRound',
        basePath: '/teachers',
        isCore: true,
      },
      { key: 'parents', name: 'Parents' },
      {
        key: 'subjects',
        name: 'Subjects',
        icon: 'LuBookOpen',
        basePath: '/subjects',
        isCore: true,
      },
      {
        key: 'classes',
        name: 'Classes',
        icon: 'LuBookOpen',
        basePath: '/classes',
        isCore: true,
      },
      {
        key: 'sections',
        name: 'Sections',
        icon: 'LuLayoutGrid',
        basePath: '/sections',
        isCore: true,
      },
    ],
  },
  {
    name: 'Attendance',
    modules: [
      {
        key: 'student_attendance',
        name: 'Student attendance',
        icon: 'LuClipboardCheck',
        basePath: '/attendance/students',
      },
      {
        key: 'teacher_attendance',
        name: 'Teacher attendance',
        icon: 'LuUsersRound',
        basePath: '/attendance/teachers',
      },
      {
        key: 'mark_attendance',
        name: 'Mark attendance',
        icon: 'LuClock',
        basePath: '/mark-attendance',
      },
    ],
  },
  {
    name: 'Academics',
    modules: [
      {
        key: 'timetable',
        name: 'Timetable',
        icon: 'LuCalendarDays',
        basePath: '/timetable',
      },
      {
        key: 'exams_results',
        name: 'Exams & Results',
        icon: 'LuFileText',
        basePath: '/exams',
      },
      {
        key: 'work_management',
        name: 'Work Management',
        icon: 'LuClipboardList',
        basePath: '/work-management',
      },
      {
        key: 'academic_years',
        name: 'Academic Years',
        actions: ['View', 'Create', 'Edit', 'Delete'],
        isCore: true,
      },
      {
        key: 'academic_terms',
        name: 'Academic Terms',
        actions: ['View', 'Create', 'Delete'],
        isCore: true,
      },
      {
        key: 'academic_year_terms',
        name: 'Academic Year Terms',
        actions: ['View', 'Create', 'Delete'],
        isCore: true,
      },
      {
        key: 'periods',
        name: 'Period Configuration',
        actions: ['View', 'Create', 'Edit', 'Delete'],
        isCore: true,
      },
    ],
  },
  {
    name: 'Finance',
    modules: [
      { key: 'fees', name: 'Fees', icon: 'LuCreditCard', basePath: '/fees' },
      {
        key: 'fee_structure',
        name: 'Fee Structure',
        icon: 'LuReceiptText',
        basePath: '/fee-structure',
      },
    ],
  },
  {
    name: 'Communication',
    modules: [
      {
        key: 'notices',
        name: 'Notices',
        icon: 'LuBell',
        basePath: '/notices',
      },
    ],
  },
  {
    name: 'System',
    modules: [
      {
        key: 'leave_policies',
        name: 'Leave Policies',
        actions: ['View', 'Create', 'Edit', 'Delete'],
        isCore: true,
      },
      {
        key: 'leave_policy_settings',
        name: 'Leave Policy Settings',
        actions: ['View', 'Edit'],
        isCore: true,
      },
      {
        key: 'notification_settings',
        name: 'Notification Settings',
        actions: ['View', 'Edit'],
        isCore: true,
      },
      {
        key: 'leave_requests',
        name: 'Leave Requests',
        icon: 'LuCalendarDays',
        basePath: '/leave-requests',
      },
      {
        key: 'teacher_leaves',
        name: 'Teacher Leaves',
        icon: 'LuCalendarDays',
        basePath: '/teacher-leaves',
      },
      {
        key: 'users',
        name: 'Users',
        icon: 'LuUserCog',
        basePath: '/users',
        isCore: true,
      },
      {
        key: 'roles',
        name: 'Roles',
        icon: 'LuStar',
        basePath: '/roles',
        isCore: true,
      },
      {
        key: 'settings',
        name: 'Settings',
        icon: 'LuSettings',
        basePath: '/settings',
        isCore: true,
      },
    ],
  },
  {
    name: 'Platform',
    modules: [
      {
        key: 'schools',
        name: 'Schools',
        icon: 'LuSchool',
        basePath: '/schools',
      },
      { key: 'plans', name: 'Plans', icon: 'LuLayers', basePath: '/plans' },
      {
        key: 'subscriptions',
        name: 'Subscriptions',
        icon: 'LuClipboardList',
      },
    ],
  },
];

export const systemModules = permissionGroups.flatMap((group) =>
  group.modules.map((module) => ({
    ...module,
    group: group.name,
  })),
);

export const moduleByKey = new Map(
  systemModules.map((module) => [module.key, module]),
);