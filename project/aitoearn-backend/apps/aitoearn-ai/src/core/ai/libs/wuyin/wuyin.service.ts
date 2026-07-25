import { Injectable, Logger } from '@nestjs/common'
import { AppException, ResponseCode } from '@yikart/common'
import { AiAvailabilityService } from '../../../ai-availability'
import { WuyinConfig } from './wuyin.config'
import {
  WuyinVideoGenerationRequest,
  WuyinVideoResultResponse,
  WuyinVideoSubmitResponse,
} from './wuyin.interface'

@Injectable()
export class WuyinService {
  private readonly logger = new Logger(WuyinService.name)

  constructor(
    private readonly config: WuyinConfig,
    private readonly aiAvailability: AiAvailabilityService,
  ) {}

  async createVideoTask(request: WuyinVideoGenerationRequest): Promise<WuyinVideoSubmitResponse> {
    return this.aiAvailability.execute(
      { provider: 'wuyin', operation: 'createVideoTask', model: 'google-omni' },
      () => this.request<WuyinVideoSubmitResponse>('/api/async/video_google_omni', {
        method: 'POST',
        body: request,
      }),
    )
  }

  async createVideoPackageTask(video: string, templateId?: number): Promise<WuyinVideoSubmitResponse> {
    return this.aiAvailability.execute(
      { provider: 'wuyin', operation: 'createVideoPackageTask', model: 'video-package' },
      () => this.request<WuyinVideoSubmitResponse>('/api/async/video_package', {
        method: 'POST',
        body: {
          video,
          template_id: templateId,
        },
      }),
    )
  }

  async getVideoTask(taskId: string): Promise<WuyinVideoResultResponse> {
    return this.aiAvailability.execute(
      { provider: 'wuyin', operation: 'getVideoTask' },
      () => this.request<WuyinVideoResultResponse>(`/api/async/detail?id=${encodeURIComponent(taskId)}`, {
        method: 'GET',
      }),
    )
  }

  private async request<T>(path: string, options: { method: 'GET' | 'POST', body?: unknown }): Promise<T> {
    let response: Response
    try {
      response = await fetch(new URL(path, `${this.config.baseUrl.replace(/\/+$/, '')}/`), {
        method: options.method,
        headers: {
          Authorization: this.config.apiKey,
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(options.body ? { body: JSON.stringify(options.body) } : {}),
        signal: AbortSignal.timeout(this.config.requestTimeout),
      })
    }
    catch (error) {
      throw new AppException(ResponseCode.AiCallFailed, error instanceof Error ? error.message : 'Wuyin request failed')
    }

    const text = await response.text()
    let payload: unknown
    try {
      payload = JSON.parse(text)
    }
    catch {
      throw new AppException(ResponseCode.AiCallFailed, `Wuyin returned invalid JSON (${response.status})`)
    }

    if (!response.ok) {
      const message = typeof payload === 'object' && payload !== null && 'msg' in payload
        ? String(payload.msg)
        : `Wuyin request failed with HTTP ${response.status}`
      throw new AppException(ResponseCode.AiCallFailed, message)
    }

    return payload as T
  }

  async pollVideoTask(taskId: string): Promise<WuyinVideoResultResponse> {
    const deadline = Date.now() + this.config.timeout

    while (Date.now() < deadline) {
      const response = await this.getVideoTask(taskId)
      const status = response.data?.status

      if (response.code !== 200) {
        throw new AppException(ResponseCode.AiCallFailed, response.msg || 'Wuyin video generation failed')
      }
      if (status === 2 || status === 3) {
        return response
      }

      this.logger.debug({ taskId, status }, 'Wuyin video generation is still running')
      await new Promise(resolve => setTimeout(resolve, this.config.pollInterval))
    }

    throw new AppException(ResponseCode.AiCallFailed, 'Wuyin video generation timed out')
  }
}
