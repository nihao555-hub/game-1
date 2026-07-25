import { DynamicModule, Module } from '@nestjs/common'
import { WuyinConfig } from './wuyin.config'
import { WuyinService } from './wuyin.service'

@Module({})
export class WuyinModule {
  static forRoot(config: WuyinConfig): DynamicModule {
    return {
      global: true,
      module: WuyinModule,
      providers: [
        {
          provide: WuyinConfig,
          useValue: config,
        },
        WuyinService,
      ],
      exports: [WuyinService],
    }
  }
}
