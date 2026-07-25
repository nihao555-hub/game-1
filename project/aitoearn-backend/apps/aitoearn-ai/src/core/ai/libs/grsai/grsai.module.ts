import { DynamicModule, Module } from '@nestjs/common'
import { GrsaiConfig } from './grsai.config'
import { GrsaiService } from './grsai.service'

@Module({})
export class GrsaiModule {
  static forRoot(config: GrsaiConfig): DynamicModule {
    return {
      global: true,
      module: GrsaiModule,
      providers: [
        {
          provide: GrsaiConfig,
          useValue: config,
        },
        GrsaiService,
      ],
      exports: [GrsaiService],
    }
  }
}
