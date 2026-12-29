import assert from 'node:assert/strict'
import http from 'node:http'
import test from 'node:test'
import { withClient } from './mcp-contract-test-utils.mjs'

async function listen(seen) {
  const server = http.createServer((req, res) => {
    seen.push({ path: req.url, authorization: req.headers.authorization })
    res.setHeader('content-type', 'application/json')
    res.end('{}')
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  return { server, url: `http://127.0.0.1:${server.address().port}` }
}

test('the node token goes to the node and never to the maker', async () => {
  const nodeSeen = []
  const makerSeen = []
  const node = await listen(nodeSeen)
  const maker = await listen(makerSeen)
  try {
    await withClient(
      { env: { RLN_NODE_URL: node.url, RLN_BEARER_TOKEN: 'node-token', KALEIDOSWAP_API_URL: maker.url } },
      async client => {
        await client.callTool({ name: 'rln_get_node_info', arguments: {} })
        await client.callTool({ name: 'kaleidoswap_get_assets', arguments: {} })
      },
    )
    assert.ok(nodeSeen.length > 0)
    assert.ok(nodeSeen.every(r => r.authorization === 'Bearer node-token'))
    assert.ok(makerSeen.length > 0)
    assert.ok(makerSeen.every(r => r.authorization === undefined))
  } finally {
    node.server.close()
    maker.server.close()
  }
})
