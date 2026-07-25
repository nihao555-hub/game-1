import { createZodDto } from '@yikart/common'
import { z } from 'zod'

export {
  ListVideoTasksQueryDto,
  UserListVideoTasksQueryDto,
  UserVideoGenerationRequestDto,
  UserVideoTaskQueryDto,
  VideoGenerationModelsQueryDto,
  VideoGenerationRequestDto,
  VideoTaskQueryDto,
} from '@yikart/aitoearn-ai-shared'

const videoPackageRequestSchema = z.object({
  video: z.string().url().describe('Reference video URL'),
  templateId: z.number().int().min(1).max(30).optional().describe('Wuyin template ID'),
})

export class VideoPackageRequestDto extends createZodDto(videoPackageRequestSchema) {}
