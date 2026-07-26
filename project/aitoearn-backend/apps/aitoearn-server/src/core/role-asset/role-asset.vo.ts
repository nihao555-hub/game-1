import { createZodDto } from '@yikart/common'
import { z } from 'zod'

const RoleAssetVoSchema = z.object({
  id: z.string().describe('角色资产 ID'),
  key: z.string().describe('角色资产编号'),
  category: z.string().describe('角色资产类别'),
  gender: z.string().describe('角色性别'),
  tags: z.array(z.string()).describe('风格标签'),
  attributes: z.record(z.string(), z.string()).describe('角色属性'),
  coverUrl: z.url().describe('封面图 URL'),
  imageUrl: z.url().describe('角色图或首帧 URL'),
  sourceUrl: z.url().optional().describe('源图 URL'),
  assetPath: z.string().optional().describe('对象存储路径'),
  createdAt: z.coerce.date().describe('创建时间'),
  updatedAt: z.coerce.date().describe('更新时间'),
})

export class RoleAssetVo extends createZodDto(RoleAssetVoSchema, 'RoleAssetVo') {}

export const RoleAssetListVoSchema = z.object({
  list: z.array(RoleAssetVoSchema).describe('角色资产列表'),
  total: z.number().describe('角色资产数量'),
})

export class RoleAssetListVo extends createZodDto(RoleAssetListVoSchema, 'RoleAssetListVo') {}
