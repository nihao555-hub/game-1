import type { AiAvailabilityService } from '../../../ai-availability'
import { ResponseCode } from '@yikart/common'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GrsaiConfig } from './grsai.config'
import { GrsaiService } from './grsai.service'

describe('grsaiService', () => {
  let service: GrsaiService
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    service = new GrsaiService(
      {
        apiKey: 'test-key',
        baseUrl: 'https://grsai.example.com',
        timeout: 1000,
        pollInterval: 0,
        requestTimeout: 1000,
      } as GrsaiConfig,
      { execute: vi.fn((_context, fn) => fn()) } as unknown as AiAvailabilityService,
    )
  })

  it('submits with webhook polling disabled and polls until an image succeeds', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({
        code: 0,
        data: { id: 'task-1' },
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        code: 0,
        data: { status: 'running', progress: 10, results: null, error: '' },
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        code: 0,
        data: {
          status: 'succeeded',
          progress: 100,
          results: [{ url: 'https://example.com/image.png', width: 0, height: 0 }],
          error: '',
        },
      }), { status: 200 }))

    await expect(service.createImageGeneration({
      model: 'gpt-image-2',
      prompt: 'a blue circle',
      aspectRatio: '1024x1024',
      quality: 'low',
    })).resolves.toMatchObject({
      data: [{ url: 'https://example.com/image.png' }],
    })

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      new URL('https://grsai.example.com/v1/draw/completions'),
      expect.objectContaining({
        body: JSON.stringify({
          model: 'gpt-image-2',
          prompt: 'a blue circle',
          aspectRatio: '1024x1024',
          quality: 'low',
          webHook: '-1',
          shutProgress: true,
        }),
      }),
    )
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      new URL('https://grsai.example.com/v1/draw/result'),
      expect.objectContaining({
        body: JSON.stringify({ id: 'task-1' }),
      }),
    )
  })

  it('maps moderation failures to the dedicated business error', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(JSON.stringify({
        code: 0,
        data: { id: 'task-2' },
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        code: 0,
        data: { status: 'failed', error: 'output_moderation' },
      }), { status: 200 }))

    await expect(service.createImageGeneration({
      model: 'gpt-image-2',
      prompt: 'unsafe',
    })).rejects.toMatchObject({
      code: ResponseCode.ImageModerationFailed,
    })
  })
})
