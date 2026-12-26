import { useRuntimeConfig } from 'nitro/runtime-config'

export type HealthStatus = {
  status: 'OK'
  version: string
  buildTime: string
  node: string
}

export function getHealthStatus(): HealthStatus {
  const config = useRuntimeConfig()
  // com.docker.compose.service || com.docker.swarm.task.name
  const node = process.env.HOSTNAME || 'unknown-node'

  return {
    status: 'OK',
    version: config.app.version || process.env.NITRO_APP_VERSION || 'unknown',
    buildTime: config.app.buildTime || process.env.NITRO_APP_BUILD_TIME || 'unknown',
    node,
  }
}