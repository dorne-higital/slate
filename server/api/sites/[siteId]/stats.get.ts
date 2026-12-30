import { sql } from 'drizzle-orm'

/** Counts for the Overview tiles, plus the most recently edited pages and posts. */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!)
    const id = site.id
    const now = Date.now()
    // One trip to the database for every count
    const notWwwTwin = sql`not (hostname like 'www.%' and exists (select 1 from domains a where a.site_id = d.site_id and a.hostname = substr(d.hostname, 5)))`
    const [[c], recent] = await Promise.all([
        rawRows<Record<'pages' | 'published' | 'changed' | 'postsLive' | 'postsScheduled' | 'postsDraft' | 'forms' | 'replies' | 'toDo' | 'replies7' | 'mediaCount' | 'mediaBytes' | 'people' | 'invites' | 'domains' | 'domainsLive', number>>(sql`
            select
                (select count(*) from pages where site_id = ${id} and kind <> 'system') as pages,
                (select count(*) from pages where site_id = ${id} and kind <> 'system' and status = 'published') as published,
                (select count(*) from pages where site_id = ${id} and kind <> 'system' and status = 'published' and blocks is not published_blocks) as changed,
                (select count(*) from posts where site_id = ${id} and status = 'published' and published_at <= ${now}) as postsLive,
                (select count(*) from posts where site_id = ${id} and status = 'published' and published_at > ${now}) as postsScheduled,
                (select count(*) from posts where site_id = ${id} and status = 'draft') as postsDraft,
                (select count(*) from forms where site_id = ${id}) as forms,
                (select count(*) from form_replies where site_id = ${id}) as replies,
                (select count(*) from form_replies where site_id = ${id} and done_at is null) as toDo,
                (select count(*) from form_replies where site_id = ${id} and created_at > ${daysAgo(7, now)}) as replies7,
                (select count(*) from media where site_id = ${id}) as mediaCount,
                (select coalesce(sum(size), 0) from media where site_id = ${id}) as mediaBytes,
                (select count(*) from site_members where site_id = ${id}) as people,
                (select count(*) from invites where site_id = ${id} and accepted_at is null and expires_at > ${now}) as invites,
                (select count(*) from domains d where site_id = ${id} and ${notWwwTwin}) as domains,
                (select count(*) from domains d where site_id = ${id} and status = 'active' and ${notWwwTwin}) as domainsLive`),
        rawRows<{ kind: 'page' | 'post', id: string, title: string, sub: string, updated_at: string, by: string | null }>(sql`
            select * from (select 'page' as kind, p.id, p.title, p.path as sub, p.updated_at, u.name as by from pages p left join "user" u on u.id = p.updated_by where p.site_id = ${id} order by p.updated_at desc limit 8)
            union all
            select * from (select 'post' as kind, p.id, p.title, '/blog/' || p.slug as sub, p.updated_at, u.name as by from posts p left join "user" u on u.id = p.author_id where p.site_id = ${id} order by p.updated_at desc limit 8)
            order by updated_at desc limit 8`, { dates: ['updated_at'] })
    ])
    const { pages, published, changed, postsLive, postsScheduled, postsDraft, forms, replies, toDo, replies7, mediaCount, mediaBytes, people, invites, domains, domainsLive } = Object.fromEntries(Object.entries(c!).map(([k, v]) => [k, Number(v)])) as typeof c & {}
    return {
        pages: { total: pages, published, drafts: pages - published, changed },
        posts: { live: postsLive, scheduled: postsScheduled, drafts: postsDraft },
        forms: { forms, replies, toDo, last7: replies7 },
        media: { files: mediaCount, bytes: mediaBytes },
        people: { members: people, invites },
        domains: { connected: domains, live: domainsLive },
        recent: recent.map(r => ({ kind: r.kind, id: r.id, title: r.title, sub: r.sub, updatedAt: new Date(r.updated_at).toISOString(), by: r.by }))
    }
})
