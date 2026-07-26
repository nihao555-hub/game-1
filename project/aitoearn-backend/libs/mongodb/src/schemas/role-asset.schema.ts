import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { DEFAULT_SCHEMA_OPTIONS } from '../mongodb.constants'
import { WithTimestampSchema } from './timestamp.schema'

export enum RoleAssetCategory {
  Presenter = 'presenter',
  Dance = 'dance',
}

export enum RoleAssetGender {
  Male = 'male',
  Female = 'female',
}

@Schema({ ...DEFAULT_SCHEMA_OPTIONS, collection: 'role_assets' })
export class RoleAsset extends WithTimestampSchema {
  id: string

  @Prop({ required: true, unique: true, index: true })
  key: string

  @Prop({ required: true, enum: RoleAssetCategory, index: true })
  category: RoleAssetCategory

  @Prop({ required: true, enum: RoleAssetGender, index: true })
  gender: RoleAssetGender

  @Prop({ required: true, type: [String], default: [], index: true })
  tags: string[]

  @Prop({ required: true, type: Object, default: {} })
  attributes: Record<string, string>

  @Prop({ required: true })
  coverUrl: string

  @Prop({ required: true })
  imageUrl: string

  @Prop({ required: false })
  sourceUrl?: string

  @Prop({ required: false, index: true })
  assetPath?: string
}

export const RoleAssetSchema = SchemaFactory.createForClass(RoleAsset)

RoleAssetSchema.index({ category: 1, gender: 1, createdAt: -1 })
RoleAssetSchema.index({ category: 1, tags: 1, createdAt: -1 })
