// Slate: one Nuxt app, deployed as a single Cloudflare Worker.
// Runtime config is filled from NUXT_* env vars (.env locally, Worker secrets in production).
import { fileURLToPath } from 'node:url'
import { buildHelpIndex } from './scripts/help-index.mjs'

export default defineNuxtConfig({
    // Help articles (content/help/*.md) are bundled into a module before every build and dev start
    hooks: {
        'build:before': () => {
            buildHelpIndex()
        }
    },

    // A second dev server (the API tests' one) needs its own build folder, or the two overwrite each other
    ...(process.env.SLATE_BUILD_DIR ? { buildDir: process.env.SLATE_BUILD_DIR } : {}),
    // The other build folders (yarn build, typecheck, the API test server) and .output change by the thousand files at a
    // time. If `yarn dev` watched them it would rebuild several times at once, and overlapping writes garbled its server
    // file ("Unexpected token '.'", "Illegal return statement"). So no watcher looks at them.
    ignore: ['.nuxt-*/**', '.output/**'],
    watchers: { chokidar: { ignored: [/[\\/]\.nuxt-[^\\/]+[\\/]/, /[\\/]\.output[\\/]/] } },
    vite: { server: { watch: { ignored: ['**/.nuxt-*/**', '**/.output/**'] } } },
    // Moving to another page after a deploy: reload straight away to the latest version (see plugins/chunk-reload)
    experimental: { emitRouteChunkError: 'automatic-immediate' },
    compatibilityDate: '2026-11-01',
    devtools: { enabled: false },

    css: ['@fontsource-variable/schibsted-grotesk', '~/assets/css/main.css', '~/assets/css/blocks.css'],

    // Bare component names everywhere: components/cms/Sidebar.vue → <Sidebar>
    components: [{ path: '~/components', pathPrefix: false }],

    app: {
        // Build files live in /_app/ (was /_nuxt/). Moved on 1 Dec 2026 so browsers that had cached a "not found" for a
        // /_nuxt/ file for a year (during a deploy, before server/entry/cloudflare.ts) ask for fresh paths.
        buildAssetsDir: '/_app/',
        head: {
            htmlAttrs: { lang: 'en-GB' },
            // Slate's own font is served from slatecms.co.uk (@fontsource-variable, in css below), not Google Fonts:
            // no wait for another server before the first paint. Client sites load their theme's fonts themselves.
            link: []
        }
    },

    runtimeConfig: {
        databaseUrl: '',
        // The Slate site whose blog is slatecms.co.uk/guides and whose Contact form takes /contact messages
        marketingSiteId: '',
        betterAuthSecret: '',
        // Cloudflare for SaaS (client custom domains). Token needs SSL and Certificates: Edit on the zone.
        cloudflareApiToken: '',
        // Read-only (Account Analytics: Read) for Admin's running-costs row: Worker requests and R2 usage
        cloudflareAnalyticsToken: '',
        // Domains Slate sells get their own Cloudflare zone (bare domain → www redirect). Token: Zone, DNS and
        // Single Redirect: Edit on all zones in the account. Empty = the older name.com DNS setup.
        cloudflareDomainsToken: '',
        stripeSecretKey: '',
        stripeWebhookSecret: '',
        stripePortalConfig: '',
        namecomUsername: '',
        namecomToken: '',
        resendApiKey: '',
        // Neon API key (Worker secret) for the database cost card in Admin. Empty = the card says how to set it up
        neonApiKey: '',
        // Admin's health line reads the latest Cloudflare build from GitHub's check runs. A token is only needed if GitHub
        // starts refusing anonymous calls (NUXT_GITHUB_TOKEN, read-only)
        githubRepo: 'dorne-higital/slate',
        githubToken: '',
        turnstileSecret: '',
        emailFrom: 'hello@slatecms.co.uk',
        cloudflareZoneId: '',
        // Cloudflare Web Analytics site tag, for reading visitor numbers back (needs Account Analytics: Read on the domains token)
        cfAnalyticsSiteTag: '',
        // Dan's private inbox for everything @slatecms.co.uk (Worker secret; never shown on a page)
        slateMailTo: '',
        // The private address that opens the log in page while Slate is closed for maintenance (Worker secret)
        maintenanceDoor: '',
        public: {
            // Cloudflare Turnstile site key (public). Empty = the check is switched off
            turnstileSiteKey: '',
            // Host the CMS itself is served from. Any other host is treated as a client site.
            appHost: 'localhost:3000',
            // Client sites get a free address at {slug}.{sitesDomain}
            sitesDomain: 'localhost:3000',
            // What clients point their domain's CNAME record at
            cnameTarget: 'sites.slatecms.co.uk',
            // Show the coming-soon page (with register-interest form) instead of the full home page
            comingSoon: false,
            // Closed for maintenance: everyone gets the closed home page; see server/middleware/maintenance.ts
            maintenance: false,
            // Cloudflare Web Analytics beacon token (public) for client sites' built-in visitor stats. Empty = off
            cfBeaconToken: ''
        }
    },

    // Daily clean-up (server/tasks): runs from the Worker's cron trigger in wrangler.jsonc
    nitro: {
        // The local SQLite driver in dev; the Worker build gets a stand-in, so libSQL never ships (server/db/local.ts)
        alias: { '#slate-local-db': fileURLToPath(new URL('./server/db/local.ts', import.meta.url)) },
        experimental: { tasks: true },
        scheduledTasks: { '0 3 * * *': ['purge:deleted-sites'], '0 9 * * *': ['billing:trial-reminders'], '0 2 * * 1,4': ['backup:database'], '*/10 * * * *': ['domains:check-pending'], '7 */6 * * *': ['stats:flush-views'] },
        // Media library files, backups and small notes kept between runs (state: whether any domain is still waiting,
        // see server/utils/domainCheck.ts): a local folder in development, R2 in production (below)
        devStorage: { media: { driver: 'fs', base: './.data/media' }, backups: { driver: 'fs', base: './.data/backups' }, state: { driver: 'fs', base: './.data/state' } }
    },

    // Local dev: accept any hostname, so client custom domains can be tried with a Host header
    $development: {
        vite: { server: { allowedHosts: true } }
    },

    // Cloudflare preset for builds only. Local dev runs on plain Node: the Workers emulator
    // (workerd) needs macOS 13.5+, which this machine doesn't have.
    $production: {
        nitro: {
            preset: 'cloudflare_module',
            alias: { '#slate-local-db': fileURLToPath(new URL('./server/db/none.ts', import.meta.url)) },
            // Nitro's entry, plus: a build file missing mid-deploy isn't cached by browsers (see the file)
            entry: fileURLToPath(new URL('./server/entry/cloudflare.ts', import.meta.url)),
            cloudflare: { nodeCompat: true },
            storage: { media: { driver: 'cloudflare-r2-binding', binding: 'MEDIA' }, backups: { driver: 'cloudflare-r2-binding', binding: 'MEDIA', base: '_backups' }, state: { driver: 'cloudflare-r2-binding', binding: 'MEDIA', base: '_state' } }
        }
    }
})
