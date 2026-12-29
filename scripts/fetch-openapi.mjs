// Saves the running API's OpenAPI document (pretty-printed, so diffs stay readable).
// Usage: npm run api:spec && npm run api:types
import { writeFileSync } from 'node:fs'

const url = process.env.API_URL ?? 'http://localhost:8080'
const response = await fetch(`${url}/v3/api-docs`)
if (!response.ok) {
  throw new Error(`GET ${url}/v3/api-docs returned ${response.status}`)
}
writeFileSync('openapi.json', JSON.stringify(await response.json(), null, 2) + '\n')
console.log('Wrote openapi.json')
