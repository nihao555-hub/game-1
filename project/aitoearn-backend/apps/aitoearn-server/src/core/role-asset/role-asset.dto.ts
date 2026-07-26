import { createZodDto } from '@yikart/common'
import { RoleAssetCategory, RoleAssetGender } from '@yikart/mongodb'
import { z } from 'zod'

const RoleAssetFilterSchema = z.object({
  category: z.enum(RoleAssetCategory).optional().describe('角色资产类别'),
  gender: z.enum(RoleAssetGender).optional().describe('角色性别'),
  tags: z.array(z.string()).optional().describe('风格标签'),
})

export class RoleAssetFilterDto extends createZodDto(RoleAssetFilterSchema, 'RoleAssetFilterDto') {}
