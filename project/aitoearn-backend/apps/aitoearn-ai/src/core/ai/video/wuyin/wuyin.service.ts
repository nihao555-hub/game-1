import type { WuyinVideoAiLog, WuyinVideoCallbackDto } from '../video-ai-log.interface'
import type { UserVideoGenerationRequestDto } from '../video.dto'
import { Injectable, Logger } from '@nestjs/common'
import { AssetsService, StorageProvider } from '@yikart/assets'
import { AppException, FileUtil, ResponseCode } from '@yikart/common'
import { AiLogChannel, AiLogRepository, AiLogStatus, AiLogType, AssetType } from '@yikart/mongodb'
import { TaskStatus } from '../../../../common'
import { AiAvailabilityService } from '../../../ai-availability/ai-availability.service'
import { WuyinService } from '../../libs/wuyin'

@Injectable()
export class WuyinVideoService {
  private readonly logger = new Logger(WuyinVideoService.name)

  constructor(
    private readonly wuyinService: WuyinService,
    private readonly aiLogRepo: AiLogRepository,
    private readonly assetsService: AssetsService,
    private readonly storageProvider: StorageProvider,
    private readonly aiAvailability: AiAvailabilityService,
  ) {}

  async toAccessibleVideoUrl(url: string): Promise<string> {
    const parsed = this.storageProvider.parsePathFromUrl(url)
    if (parsed.startsWith('http')) {
      return url
    }
    return this.storageProvider.toPresignedUrl(url)
  }

  async createPackageFromRequest(request: {
    userId: string
    userType: import('@yikart/common').UserType
    video: string
    templateId?: number
  }): Promise<{ id: string }> {
    const startedAt = new Date()
    const result = await this.aiAvailability.executeAsync(
      { provider: 'wuyin', operation: 'videoPackage', model: 'video-package' },
      () => this.wuyinService.createVideoPackageTask(request.video, request.templateId),
      response => response.data?.id ?? '',
    )
    const taskId = result.data?.id
    if (!taskId) {
      throw new AppException(ResponseCode.AiCallFailed, result.msg || 'Wuyin package task id is missing')
    }
    const aiLog = await this.aiLogRepo.create({
      userId: request.userId,
      userType: request.userType,
      taskId,
      model: 'video-package',
      channel: AiLogChannel.Wuyin,
      startedAt,
      type: AiLogType.Video,
      request: {
        model: 'video-package',
        videoUrl: request.video,
        templateId: request.templateId,
      },
      response: {
        id: taskId,
        status: 0,
      },
      status: AiLogStatus.Generating,
    })
    return { id: aiLog.id }
  }

  private collectImages(request: UserVideoGenerationRequestDto): string[] {
    return [
      ...(Array.isArray(request.image) ? request.image : request.image ? [request.image] : []),
      ...(request.images ?? []),
    ]
  }

  async createFromRequest(request: UserVideoGenerationRequestDto): Promise<{ id: string }> {
    const imageUrls = this.collectImages(request)
    if (imageUrls.length > 7 || (request.videos?.length ?? 0) > 1) {
      throw new AppException(ResponseCode.InvalidModel)
    }

    const videoUrl = request.video_url ?? request.videos?.[0]
    const size = request.size ?? request.resolution
    const startedAt = new Date()
    const result = await this.aiAvailability.executeAsync(
      { provider: 'wuyin', operation: 'videoGeneration', model: request.model },
      async () => this.wuyinService.createVideoTask({
        prompt: request.prompt,
        size,
        images: imageUrls.length
          ? imageUrls.join(',')
          : undefined,
        duration: request.duration,
        video: videoUrl ? await this.toAccessibleVideoUrl(videoUrl) : undefined,
      }),
      response => response.data?.id ?? '',
    )
    const taskId = result.data?.id
    if (!taskId) {
      throw new AppException(ResponseCode.AiCallFailed, result.msg || 'Wuyin task id is missing')
    }

    const aiLog = await this.aiLogRepo.create({
      userId: request.userId,
      userType: request.userType,
      taskId,
      model: request.model,
      channel: AiLogChannel.Wuyin,
      startedAt,
      type: AiLogType.Video,
      request: {
        model: request.model,
        prompt: request.prompt,
        size,
        images: imageUrls,
        videoUrl,
        duration: request.duration,
        groupId: request.groupId,
      },
      response: {
        id: taskId,
        status: 0,
      },
      status: AiLogStatus.Generating,
    })

    return { id: aiLog.id }
  }

  async callback(result: { data?: { task_id?: string, status?: 0 | 1 | 2 | 3, result?: string[], message?: string } }): Promise<WuyinVideoCallbackDto> {
    const taskId = result.data?.task_id
    if (!taskId) {
      throw new AppException(ResponseCode.InvalidAiTaskId)
    }
    const aiLog = await this.aiLogRepo.getByTaskId(taskId)
    if (!aiLog || aiLog.channel !== AiLogChannel.Wuyin) {
      throw new AppException(ResponseCode.InvalidAiTaskId)
    }
    const wuyinAiLog = aiLog as WuyinVideoAiLog
    if (wuyinAiLog.status !== AiLogStatus.Generating) {
      return wuyinAiLog.response!
    }

    const status = result.data?.status ?? 0
    if (status === 0 || status === 1) {
      return { id: taskId, status }
    }

    const elapsedMs = Date.now() - wuyinAiLog.startedAt.getTime()
    const videoUrls = result.data?.result ?? []
    if (status === 2 && videoUrls.length > 0) {
      const uploaded = await Promise.all(videoUrls.map(videoUrl => this.assetsService.uploadFromUrl(wuyinAiLog.userId, {
        url: videoUrl,
        type: AssetType.AiVideo,
      }, wuyinAiLog.model)))
      const callbackData: WuyinVideoCallbackDto = {
        id: taskId,
        status,
        videoUrl: uploaded[0].asset.path,
        videoUrls: uploaded.map(item => item.asset.path),
      }
      const updated = await this.aiLogRepo.updateByIdAndStatus(wuyinAiLog.id, AiLogStatus.Generating, {
        $set: {
          status: AiLogStatus.Success,
          response: callbackData,
          duration: elapsedMs,
        },
      })
      if (!updated) {
        return wuyinAiLog.response!
      }
      await this.aiAvailability.recordAsyncComplete(
        taskId,
        { provider: 'wuyin', operation: 'videoGeneration', model: wuyinAiLog.model },
        { success: true, latencyMs: elapsedMs },
      )
      return callbackData
    }

    const errorMessage = result.data?.message || (status === 2 ? 'Wuyin task completed but no video URL returned' : 'Wuyin video generation failed')
    const moderation = /审核|敏感|moderation|sensitive/i.test(errorMessage)
    const callbackData: WuyinVideoCallbackDto = { id: taskId, status: 3, error: errorMessage }
    await this.aiLogRepo.updateByIdAndStatus(wuyinAiLog.id, AiLogStatus.Generating, {
      $set: {
        status: AiLogStatus.Failed,
        response: callbackData,
        duration: elapsedMs,
        errorMessage,
      },
    })
    await this.aiAvailability.recordAsyncComplete(
      taskId,
      { provider: 'wuyin', operation: 'videoGeneration', model: wuyinAiLog.model },
      { success: false, latencyMs: elapsedMs, errorMessage },
    )
    if (moderation) {
      this.logger.warn({ taskId, errorMessage }, 'Wuyin video generation rejected by moderation')
    }
    return callbackData
  }

  getTaskResult(result: WuyinVideoCallbackDto) {
    return {
      status: result.status === 2 ? TaskStatus.Success : result.status === 3 ? TaskStatus.Failure : TaskStatus.InProgress,
      videoUrl: result.videoUrl ? FileUtil.buildUrl(result.videoUrl) : undefined,
      error: result.error ? { message: result.error } : undefined,
    }
  }

  extractInput(request: WuyinVideoAiLog['request']) {
    return {
      prompt: request.prompt ?? '',
      images: request.images,
      videoUrl: request.videoUrl,
      duration: request.duration,
      resolution: request.size,
      groupId: request.groupId,
    }
  }
}
