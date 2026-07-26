import { Controller, Get, Query } from '@nestjs/common'
import { ApiTags } from '@nestjs/swagger'
import { Public } from '@yikart/aitoearn-auth'
import { ApiDoc } from '@yikart/common'
import { RoleAssetFilterDto } from './role-asset.dto'
import { RoleAssetService } from './role-asset.service'
import { RoleAssetListVo } from './role-asset.vo'

@ApiTags('Role Assets')
@Controller('role-assets')
export class RoleAssetController {
  constructor(
    private readonly roleAssetService: RoleAssetService,
  ) {}

  @Public()
  @Get()
  @ApiDoc({
    summary: '查询角色资产',
    description: '按类别、性别和风格标签筛选可复用的角色资产。',
    query: RoleAssetFilterDto.schema,
    response: RoleAssetListVo.schema,
  })
  async list(@Query() query: RoleAssetFilterDto) {
    return RoleAssetListVo.create(await this.roleAssetService.list(query))
  }
}
