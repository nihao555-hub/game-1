import { Injectable, Logger } from '@nestjs/common'
import { AppException, ResponseCode } from '@yikart/common'
import OpenAI from 'openai'
import { AiAvailabilityService } from '../../../ai-availability'
import { GrsaiConfig } from './grsai.config'
import {
  GrsaiImageGenerationRequest,
  GrsaiImageResultResponse,
  GrsaiImageSubmitResponse,
} from './grsai.interface'

@Injectable()
export class GrsaiService {
  private readonly logger = new Logger(GrsaiService.name)

  constructor(
    private readonly config: GrsaiConfig,
    private readonly aiAvailability: AiAvailabilityService,
  ) {}

  async createImageGeneration(request: GrsaiImageGenerationRequest): Promise<OpenAI.Images.ImagesResponse> {
    return this.aiAvailability.execute(
      { provider: 'grsai', operation: 'createImageGeneration', model: request.model },
      async () => {
        const taskId = await this.submit(request)
        const result = await this.poll(taskId)
        const images = result.data?.results?.filter(item => item.url).map(item => ({
          url: item.url!,
        })) ?? []

        if (images.length === 0) {
          throw new AppException(ResponseCode.AiCallFailed, 'Grsai returned no image result')
        }

        return {
          created: Math.floor(Date.now() / 1000),
          data: images,
        }
      },
    )
  }

  private async submit(request: GrsaiImageGenerationRequest): Promise<string> {
    const providerOptions = request.providerOptions
    const body: Record<string, unknown> = {
      model: request.model,
      prompt: request.prompt,
      aspectRatio: request.aspectRatio,
      webHook: '-1',
      shutProgress: true,
    }
    if (providerOptions?.supportsQuality !== false && request.quality) {
      body['quality'] = request.quality
    }
    if (providerOptions?.supportsReferenceImages !== false && request.urls?.length) {
      body['urls'] = request.urls
    }

    const response = await this.request<GrsaiImageSubmitResponse>(
      providerOptions?.endpoint ?? '/v1/draw/completions',
      body,
    )

    const taskId = response.data?.id
    if (response.code !== 0 || !taskId) {
      throw new AppException(
        ResponseCode.AiCallFailed,
        response.msg || 'Grsai image generation submission failed',
      )
    }
    return taskId
  }

  private async poll(taskId: string): Promise<GrsaiImageResultResponse> {
    const deadline = Date.now() + this.config.timeout

    while (Date.now() < deadline) {
      const response = await this.request<GrsaiImageResultResponse>('/v1/draw/result', { id: taskId })
      const status = response.data?.status

      if (response.code !== 0) {
        throw new AppException(ResponseCode.AiCallFailed, response.msg || 'Grsai image generation failed')
      }
      if (status === 'succeeded') {
        return response
      }
      if (status === 'failed') {
        const reason = response.data?.error || response.data?.failure_reason || response.msg || 'Grsai image generation failed'
        if (reason.includes('input_moderation') || reason.includes('output_moderation')) {
          throw new AppException(ResponseCode.ImageModerationFailed)
        }
        throw new AppException(ResponseCode.AiCallFailed, reason)
      }

      this.logger.debug({ taskId, status, progress: response.data?.progress }, 'Grsai image generation is still running')
      await new Promise(resolve => setTimeout(resolve, this.config.pollInterval))
    }

    throw new AppException(ResponseCode.AiCallFailed, 'Grsai image generation timed out')
  }

  private async request<T>(path: string, body: unknown): Promise<T> {
    let response: Response
    try {
      response = await fetch(new URL(path, `${this.config.baseUrl.replace(/\/+$/, '')}/`), {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.config.requestTimeout),
      })
    }
    catch (error) {
      throw new AppException(ResponseCode.AiCallFailed, error instanceof Error ? error.message : 'Grsai request failed')
    }

    const text = await response.text()
    let payload: unknown
    try {
      payload = JSON.parse(text)
    }
    catch {
      throw new AppException(ResponseCode.AiCallFailed, `Grsai returned invalid JSON (${response.status})`)
    }

    if (!response.ok) {
      const message = typeof payload === 'object' && payload !== null && 'msg' in payload
        ? String(payload.msg)
        : `Grsai request failed with HTTP ${response.status}`
      throw new AppException(ResponseCode.AiCallFailed, message)
    }

    return payload as T
  }
}
