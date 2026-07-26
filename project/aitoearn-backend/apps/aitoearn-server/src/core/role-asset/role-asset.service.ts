import { Injectable } from '@nestjs/common'
import { RoleAssetCategory, RoleAssetGender, RoleAssetRepository } from '@yikart/mongodb'

@Injectable()
export class RoleAssetService {
  constructor(
    private readonly roleAssetRepository: RoleAssetRepository,
  ) {}

  async list(filters: {
    category?: RoleAssetCategory
    gender?: RoleAssetGender
    tags?: string[]
  }) {
    const list = await this.roleAssetRepository.listByFilters(filters)
    return {
      list,
      total: list.length,
    }
  }
}
