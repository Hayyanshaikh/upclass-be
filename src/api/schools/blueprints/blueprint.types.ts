import {
  PeriodType,
  SubjectType,
  WeekDay,
} from '../../../generated/prisma/enums.ts';

export interface BlueprintPeriod {
  name: string;
  startTime: string;
  endTime: string;
  type?: PeriodType;
  sortOrder?: number;
}

export interface BlueprintSubject {
  name: string;
  code: string;
  type: SubjectType;
  hasPractical?: boolean;
  defaultTotalMarks?: number;
  defaultPassingMarks?: number;
}

export interface BlueprintClass {
  name: string;
  sections?: string[];
}

export interface Blueprint {
  name: string;
  description?: string;
  classes: BlueprintClass[];
  sections: string[];
  periods: BlueprintPeriod[];
  subjects: BlueprintSubject[];
  timings?: {
    openingTime?: string;
    closingTime?: string;
    workingDays?: WeekDay[];
  };
}
