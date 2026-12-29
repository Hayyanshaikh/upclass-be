export const rolePermissions: Record<string, string[]> = {
  super_admin: [
    'dashboard.view',

    // Schools
    'schools.view',
    'schools.create',
    'schools.edit',
    'schools.delete',

    // Users
    'users.view',
    'users.create',
    'users.edit',
    'users.delete',

    // Roles
    'roles.view',
    'roles.create',
    'roles.edit',
    'roles.delete',

    // Plans
    'plans.view',
    'plans.create',
    'plans.edit',
    'plans.delete',

    // Subscriptions
    'subscriptions.view',
    'subscriptions.create',
    'subscriptions.edit',
    'subscriptions.delete',
  ],

  school_admin: [
    'dashboard.view',

    // Schools
    'schools.edit',

    // Students
    'students.view',
    'students.create',
    'students.edit',
    'students.delete',

    // Teachers
    'teachers.view',
    'teachers.create',
    'teachers.edit',
    'teachers.delete',

    // Parents
    // 'parents.view',
    // 'parents.create',
    // 'parents.edit',
    // 'parents.delete',

    // Subjects
    'subjects.view',
    'subjects.create',
    'subjects.edit',
    'subjects.delete',

    // Classes
    'classes.view',
    'classes.create',
    'classes.edit',
    'classes.delete',

    // Sections
    'sections.view',
    'sections.create',
    'sections.edit',
    'sections.delete',

    // Academic Years
    'academic_years.view',
    'academic_years.create',
    'academic_years.edit',
    'academic_years.delete',

    // Academic Terms
    'academic_terms.view',
    'academic_terms.create',
    'academic_terms.delete',

    // Academic Year Terms
    'academic_year_terms.view',
    'academic_year_terms.create',
    'academic_year_terms.delete',

    // Period Configuration
    'periods.view',
    'periods.create',
    'periods.edit',
    'periods.delete',

    // Student Attendance
    'student_attendance.view',
    'student_attendance.create',
    'student_attendance.edit',
    'student_attendance.delete',

    // Teacher Attendance
    'teacher_attendance.view',
    'teacher_attendance.create',
    'teacher_attendance.edit',
    'teacher_attendance.delete',

    // Mark Attendance
    // 'mark_attendance.view',
    // 'mark_attendance.create',
    // 'mark_attendance.edit',
    // 'mark_attendance.delete',

    // Timetable
    'timetable.view',
    'timetable.create',
    'timetable.edit',
    'timetable.delete',

    // Exams & Results
    'exams_results.view',
    'exams_results.create',
    'exams_results.edit',
    'exams_results.delete',

    // Work Management
    'work_management.view',
    'work_management.create',
    'work_management.edit',
    'work_management.delete',

    // Fees
    'fees.view',
    'fees.create',
    'fees.edit',
    'fees.delete',

    // Fee Structure
    'fee_structure.view',
    'fee_structure.create',
    'fee_structure.edit',
    'fee_structure.delete',

    // Notices
    'notices.view',
    'notices.create',
    'notices.edit',
    'notices.delete',

    // Leave Requests
    'leave_requests.view',
    'leave_requests.edit',

    // Teacher Leaves
    'teacher_leaves.view',
    'teacher_leaves.create',
    'teacher_leaves.edit',
    'teacher_leaves.delete',

    // Leave Policies
    'leave_policies.view',
    'leave_policies.create',
    'leave_policies.edit',
    'leave_policies.delete',
    'leave_policy_settings.view',
    'leave_policy_settings.edit',

    // Notification settings
    'notification_settings.view',
    'notification_settings.edit',

    // Users
    'users.view',
    'users.create',
    'users.edit',
    'users.delete',

    // Roles
    'roles.view',
    'roles.create',
    'roles.edit',
    'roles.delete',

    // Settings
    'settings.view',
    'settings.edit',

    // Subscription
    'subscriptions.view',
    'subscriptions.create',
  ],

  // admin: [
  //   'dashboard.view',

  //   'students.view',
  //   'students.create',
  //   'students.edit',
  //   'students.delete',

  //   'teachers.view',
  //   'teachers.create',
  //   'teachers.edit',
  //   'teachers.delete',

  //   'parents.view',
  //   'parents.create',
  //   'parents.edit',
  //   'parents.delete',

  //   'subjects.view',
  //   'subjects.create',
  //   'subjects.edit',
  //   'subjects.delete',

  //   'classes.view',
  //   'classes.create',
  //   'classes.edit',
  //   'classes.delete',

  //   'academic_years.view',
  //   'academic_years.create',
  //   'academic_years.edit',
  //   'academic_years.delete',

  //   'academic_terms.view',
  //   'academic_terms.create',
  //   'academic_terms.delete',

  //   'academic_year_terms.view',
  //   'academic_year_terms.create',
  //   'academic_year_terms.delete',

  //   'student_attendance.view',
  //   'student_attendance.create',
  //   'student_attendance.edit',

  //   'teacher_attendance.view',
  //   'teacher_attendance.create',
  //   'teacher_attendance.edit',

  //   'mark_attendance.view',
  //   'mark_attendance.create',

  //   'timetable.view',
  //   'timetable.create',
  //   'timetable.edit',

  //   'exams_results.view',
  //   'exams_results.create',
  //   'exams_results.edit',

  //   'fees.view',
  //   'fees.create',
  //   'fees.edit',

  //   'fee_structure.view',
  //   'fee_structure.create',
  //   'fee_structure.edit',

  //   'notices.view',
  //   'notices.create',
  //   'notices.edit',

  //   'leave_requests.view',
  //   'leave_requests.edit',

  //   'teacher_leaves.view',
  //   'teacher_leaves.edit',

  //   'leave_policies.view',
  //   'leave_policies.create',
  //   'leave_policies.edit',
  //   'leave_policies.delete',
  //   'leave_policy_settings.view',
  //   'leave_policy_settings.edit',

  //   'users.view',
  //   'users.create',
  //   'users.edit',
  //   'users.delete',

  //   'roles.view',
  //   'roles.create',
  //   'roles.edit',

  //   'settings.view',
  //   'settings.edit',
  // ],

  teacher: [
    'dashboard.view',

    'students.view',

    // 'parents.view',

    'periods.view',

    'student_attendance.view',
    'student_attendance.create',
    'student_attendance.edit',

    'mark_attendance.view',
    'mark_attendance.create',

    'timetable.view',

    // 'exams_results.view',
    // 'exams_results.create',
    // 'exams_results.edit',

    // 'notices.view',

    'teacher_leaves.view',
    'teacher_leaves.create',
    'teacher_leaves.edit',
    'teacher_leaves.delete',

    // Work Management
    'work_management.view',
    'work_management.create',
    'work_management.edit',
    'work_management.delete',
  ],

  // parent: [
  //   'dashboard.view',

  //   'students.view',

  //   'student_attendance.view',
  //   'timetable.view',
  //   'exams_results.view',
  //   'fees.view',
  //   'notices.view',
  //   'leave_requests.view',
  // ],

  // student: [
  //   'dashboard.view',

  //   'student_attendance.view',
  //   'timetable.view',
  //   'exams_results.view',
  //   'fees.view',
  //   'notices.view',
  // ],
};
