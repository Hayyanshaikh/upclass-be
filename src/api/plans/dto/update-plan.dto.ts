import { PartialType } from '@nestjs/swagger';
import { CreatePlanDto } from './create-plan.dto.ts';

export class UpdatePlanDto extends PartialType(CreatePlanDto) {}