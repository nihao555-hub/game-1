export interface GrsaiImageGenerationRequest {
  model: string
  prompt: string
  aspectRatio?: string
  quality?: string
  urls?: string[]
  providerOptions?: {
    endpoint: string
    supportsQuality?: boolean
    supportsReferenceImages?: boolean
  }
}

export interface GrsaiImageSubmitResponse {
  code: number
  msg?: string
  data?: {
    id?: string
  }
}

export interface GrsaiImageResultResponse {
  code: number
  msg?: string
  data?: {
    callback_url?: string
    end_time?: number
    error?: string
    failure_reason?: string
    height?: number
    id?: string
    progress?: number
    results?: Array<{
      height?: number
      width?: number
      url?: string
    }>
    start_time?: number
    status?: 'running' | 'succeeded' | 'failed' | string
    task_id?: string
    url?: string
    width?: number
  }
}
