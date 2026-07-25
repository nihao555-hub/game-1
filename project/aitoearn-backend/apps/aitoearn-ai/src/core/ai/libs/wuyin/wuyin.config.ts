import { createZodDto } from '@yikart/common'
import { z } from 'zod'

export const wuyinConfigSchema = z.object({
  apiKey: z.string().describe('Wuyin API Key'),
  baseUrl: z.string().default('https://api.wuyinkeji.com').describe('Wuyin API Base URL'),
  timeout: z.number().default(30 * 60 * 1000).describe('Wuyin video generation timeout in milliseconds'),
  pollInterval: z.number().default(10 * 1000).describe('Wuyin video generation polling interval in milliseconds'),
  requestTimeout: z.number().default(30 * 1000).describe('Wuyin HTTP request timeout in milliseconds'),
})

export class WuyinConfig extends createZodDto(wuyinConfigSchema) {}
