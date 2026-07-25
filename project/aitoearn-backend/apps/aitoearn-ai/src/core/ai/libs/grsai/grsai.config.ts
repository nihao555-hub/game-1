import { createZodDto } from '@yikart/common'
import { z } from 'zod'

export const grsaiConfigSchema = z.object({
  apiKey: z.string().describe('Grsai API Key'),
  baseUrl: z.string().default('https://grsai.dakka.com.cn').describe('Grsai Base URL'),
  timeout: z.number().default(10 * 60 * 1000).describe('Grsai image generation timeout in milliseconds'),
  pollInterval: z.number().default(5000).describe('Grsai image generation polling interval in milliseconds'),
  requestTimeout: z.number().default(30 * 1000).describe('Grsai HTTP request timeout in milliseconds'),
})

export class GrsaiConfig extends createZodDto(grsaiConfigSchema) {}
