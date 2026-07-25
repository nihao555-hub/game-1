export interface WuyinVideoGenerationRequest {
  prompt: string
  size?: string
  images?: string
  duration?: number
  video?: string
  template_id?: number
}

export interface WuyinVideoSubmitResponse {
  code?: number
  msg?: string
  data?: {
    id?: string
    count?: string
  }
}

export interface WuyinVideoResultResponse {
  code?: number
  msg?: string
  data?: {
    task_id?: string
    request?: WuyinVideoGenerationRequest
    status?: 0 | 1 | 2 | 3
    result?: string[]
    message?: string
    created_at?: string
    updated_at?: string
  }
}
