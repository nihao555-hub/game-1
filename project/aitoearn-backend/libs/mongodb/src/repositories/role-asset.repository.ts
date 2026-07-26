import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { FilterQuery, Model } from 'mongoose'
import { RoleAsset, RoleAssetCategory, RoleAssetGender } from '../schemas'
import { BaseRepository } from './base.repository'

export interface ListRoleAssetsParams {
  category?: RoleAssetCategory
  gender?: RoleAssetGender
  tags?: string[]
}

@Injectable()
export class RoleAssetRepository extends BaseRepository<RoleAsset> {
  constructor(
    @InjectModel(RoleAsset.name)
    roleAssetModel: Model<RoleAsset>,
  ) {
    super(roleAssetModel)
  }

  async getByKey(key: string) {
    return await this.findOne({ key })
  }

  async upsertByKey(key: string, data: Partial<RoleAsset>) {
    return await this.model.findOneAndUpdate(
      { key },
      { $set: { ...data, key } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ).lean({ virtuals: true }).exec()
  }

  async listByFilters(filters: ListRoleAssetsParams) {
    const query: FilterQuery<RoleAsset> = {
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.gender ? { gender: filters.gender } : {}),
      ...(filters.tags?.length ? { tags: { $all: filters.tags } } : {}),
    }

    return await this.find(query, { sort: { createdAt: -1 } })
  }
}
