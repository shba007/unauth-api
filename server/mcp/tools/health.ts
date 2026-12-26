import { defineMcpTool } from 'nitro-mcp-toolkit'
import { getHealthStatus } from '~/server/utils/health'

export default defineMcpTool({
  name: 'health',
  description: 'Get health, version, buildTime, and node',
  handler: () => {
    return getHealthStatus()
  },
})