import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { parseArgs } from 'node:util'
import { NestFactory } from '@nestjs/core'
import { AssetsService } from '@yikart/assets'
import { AssetType, RoleAssetCategory, RoleAssetGender, RoleAssetRepository } from '@yikart/mongodb'
import { AppModule } from '../app.module'

const { values: scriptOptions } = parseArgs({
  options: {
    'samples-root': {
      type: 'string',
    },
  },
  strict: false,
})

const samplesRootOption = scriptOptions['samples-root']
const samplesRoot = typeof samplesRootOption === 'string'
  ? samplesRootOption
  : join(process.cwd(), 'samples')
const presenterRoot = join(samplesRoot, 'presenter_library_30')
const presenterSourceRoot = join(samplesRoot, 'presenter_library_ab')
const presenterValidationRoot = join(samplesRoot, 'presenter_library_validation_formal')
const danceRoot = join(samplesRoot, 'dance_library')
const systemUserId = 'role-library'

function getExtension(path: string) {
  return extname(path).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg'
}

function getPresenterAttributes(index: number, gender: RoleAssetGender) {
  return {
    region: gender === RoleAssetGender.Male ? '多国男性' : '多国女性',
    ageRange: '20-40s',
    scene: 'formal broadcast studio',
    outfit: 'formal presenter clothing',
    quality: 'A+B',
    index: String(index),
  }
}

function getDanceAttributes(index: number) {
  return {
    region: '中国面孔',
    ageRange: '20-30s',
    scene: 'home dance',
    outfit: 'shorts or short skirt sportswear',
    quality: 'A+B',
    index: String(index),
  }
}

async function importAsset(
  assetsService: AssetsService,
  repository: RoleAssetRepository,
  options: {
    key: string
    category: RoleAssetCategory
    gender: RoleAssetGender
    finalPath: string
    sourcePath: string
    tags: string[]
    attributes: Record<string, string>
  },
) {
  const finalBuffer = await readFile(options.finalPath)
  const sourceBuffer = await readFile(options.sourcePath)
  const finalUpload = await assetsService.uploadFromBuffer(systemUserId, finalBuffer, {
    type: AssetType.AiImage,
    mimeType: getExtension(options.finalPath),
    filename: `${options.key}${getExtension(options.finalPath)}`,
  })
  const sourceUpload = await assetsService.uploadFromBuffer(systemUserId, sourceBuffer, {
    type: AssetType.AiImage,
    mimeType: getExtension(options.sourcePath),
    filename: `${options.key}_source${getExtension(options.sourcePath)}`,
  })

  await repository.upsertByKey(options.key, {
    category: options.category,
    gender: options.gender,
    tags: options.tags,
    attributes: options.attributes,
    coverUrl: finalUpload.url,
    imageUrl: finalUpload.url,
    sourceUrl: sourceUpload.url,
    assetPath: finalUpload.asset.path,
  })
}

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule)
  const assetsService = app.get(AssetsService)
  const repository = app.get(RoleAssetRepository)

  for (let index = 1; index <= 15; index++) {
    const key = `male_${String(index).padStart(2, '0')}`
    await importAsset(assetsService, repository, {
      key,
      category: RoleAssetCategory.Presenter,
      gender: RoleAssetGender.Male,
      finalPath: join(presenterRoot, `${key}.jpg`),
      sourcePath: index === 1
        ? join(presenterValidationRoot, 'male_01_source_with_ui.png')
        : join(presenterSourceRoot, `${key}_source.png`),
      tags: ['presenter', 'formal-broadcast', 'multinational', 'A+B'],
      attributes: getPresenterAttributes(index, RoleAssetGender.Male),
    })
  }

  for (let index = 1; index <= 15; index++) {
    const key = `female_${String(index).padStart(2, '0')}`
    await importAsset(assetsService, repository, {
      key,
      category: RoleAssetCategory.Presenter,
      gender: RoleAssetGender.Female,
      finalPath: join(presenterRoot, `${key}.jpg`),
      sourcePath: join(presenterRoot, `${key}_source.png`),
      tags: ['presenter', 'formal-broadcast', 'multinational', 'A+B'],
      attributes: getPresenterAttributes(index, RoleAssetGender.Female),
    })
  }

  for (let index = 1; index <= 30; index++) {
    const key = `dance_${String(index).padStart(2, '0')}`
    await importAsset(assetsService, repository, {
      key,
      category: RoleAssetCategory.Dance,
      gender: RoleAssetGender.Female,
      finalPath: join(danceRoot, `${key}.jpg`),
      sourcePath: join(danceRoot, `${key}_source.png`),
      tags: ['dance', 'chinese-face', 'home', 'full-body', 'A+B'],
      attributes: getDanceAttributes(index),
    })
  }

  await app.close()
}

void main()
