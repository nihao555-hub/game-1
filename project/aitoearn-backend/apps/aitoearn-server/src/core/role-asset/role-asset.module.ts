import { Module } from '@nestjs/common'
import { RoleAssetController } from './role-asset.controller'
import { RoleAssetService } from './role-asset.service'

@Module({
  controllers: [RoleAssetController],
  providers: [RoleAssetService],
  exports: [RoleAssetService],
})
export class RoleAssetModule {}
