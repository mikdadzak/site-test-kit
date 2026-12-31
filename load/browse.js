// Gentle, read-only load test. Only run it against a site you own or have permission to test.
//   k6 run -e BASE=http://127.0.0.1:8711 -e PATHS=/,/about load/browse.js
import http from 'k6/http'
import { check, sleep } from 'k6'

const BASE = __ENV.BASE
const PATHS = (__ENV.PATHS || '/').split(',')
const VUS = Number(__ENV.VUS || 25)

export const options = {
  stages: [{ duration: '10s', target: VUS }, { duration: __ENV.DURATION || '30s', target: VUS }, { duration: '5s', target: 0 }],
  thresholds: { http_req_failed: ['rate<0.01'], http_req_duration: ['p(95)<1500'] },
}

export default function () {
  const path = PATHS[Math.floor(Math.random() * PATHS.length)]
  check(http.get(`${BASE}${path}`), { 'page 200': (r) => r.status === 200 })
  sleep(1 + Math.random() * 2)
}
