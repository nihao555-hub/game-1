import { Module } from '@nestjs/common'
import { config } from '../../../../config'
import { WuyinModule } from '../../libs/wuyin'
import { ModelsConfigModule } from '../../models-config'
import { WuyinVideoService } from './wuyin.service'

@Module({
  imports: [
    WuyinModule.forRoot(config.ai.wuyin!),
    ModelsConfigModule,
  ],
  providers: [WuyinVideoService],
  exports: [WuyinVideoService],
})
export class WuyinVideoModule {}
