declare namespace Cloudflare {
  interface Env {
    DB: D1Database
    ASSETS: Fetcher
    ROOM: DurableObjectNamespace<import('./room').Room>
    TEST_MIGRATIONS: import('cloudflare:test').D1Migration[]
  }
}
interface Env extends Cloudflare.Env {}
