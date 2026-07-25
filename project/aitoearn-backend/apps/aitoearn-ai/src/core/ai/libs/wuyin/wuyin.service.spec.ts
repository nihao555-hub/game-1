import type { AiAvailabilityService } from '../../../ai-availability'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { WuyinConfig } from './wuyin.config'
import { WuyinService } from './wuyin.service'

describe('wuyinService', () => {
  let service: WuyinService
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    service = new WuyinService(
      {
        apiKey: 'test-key',
        baseUrl: 'https://wuyin.example.com',
        timeout: 1000,
        pollInterval: 0,
        requestTimeout: 1000,
      } as WuyinConfig,
      { execute: vi.fn((_context, fn) => fn()) } as unknown as AiAvailabilityService,
    )
  })

  it('submits with the provider authorization header and polls until video success', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({
        code: 200,
        data: { id: 'video-task-1' },
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        code: 200,
        data: { task_id: 'video-task-1', status: 1, result: null },
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        code: 200,
        data: {
          task_id: 'video-task-1',
          status: 2,
          result: ['https://example.com/video.mp4'],
        },
      }), { status: 200 }))

    await expect(service.createVideoTask({
      prompt: 'a blue sphere',
      size: '1280x720',
      images: 'https://example.com/reference.png',
      duration: 5,
    })).resolves.toMatchObject({
      data: { id: 'video-task-1' },
    })

    await expect(service.pollVideoTask('video-task-1')).resolves.toMatchObject({
      data: {
        status: 2,
        result: ['https://example.com/video.mp4'],
      },
    })

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      new URL('https://wuyin.example.com/api/async/video_google_omni'),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'test-key' }),
        body: JSON.stringify({
          prompt: 'a blue sphere',
          size: '1280x720',
          images: 'https://example.com/reference.png',
          duration: 5,
        }),
      }),
    )
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      new URL('https://wuyin.example.com/api/async/detail?id=video-task-1'),
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({ Authorization: 'test-key' }),
      }),
    )
  })

  it('submits video packaging requests with the template id', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      code: 200,
      data: { id: 'package-task-1', count: '11' },
    }), { status: 200 }))

    await expect(service.createVideoPackageTask('https://example.com/video.mp4', 10)).resolves.toMatchObject({
      data: { id: 'package-task-1', count: '11' },
    })

    expect(fetchMock).toHaveBeenCalledWith(
      new URL('https://wuyin.example.com/api/async/video_package'),
      expect.objectContaining({
        body: JSON.stringify({
          video: 'https://example.com/video.mp4',
          template_id: 10,
        }),
      }),
    )
  })
})
