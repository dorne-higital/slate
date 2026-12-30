import { sql } from 'drizzle-orm'

/**
 * What's in each optional section (Settings › Sections in your menu), so an owner can see what hiding one means:
 * how many things it holds, and how many pages use its blocks, live or in a draft (they keep showing either way).
 */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!)
    // Each optional section's block types, as [section, block type] pairs
    const pairs = JSON.stringify(OPTIONAL_SECTIONS.flatMap(s => s.blocks.map(b => [s.key, b])))
    const [counts, used] = await Promise.all([
        rawRows<{ posts: number, projects: number, events: number, forms: number, replies: number, food: number }>(sql`
            select
                (select count(*) from posts where site_id = ${site.id}) as posts,
                (select count(*) from pages where site_id = ${site.id} and kind = 'project') as projects,
                (select count(*) from pages where site_id = ${site.id} and kind = 'event') as events,
                (select count(*) from forms where site_id = ${site.id}) as forms,
                (select count(*) from form_replies where site_id = ${site.id}) as replies,
                (select count(*) from food_menus where site_id = ${site.id}) as food`),
        // Pages using each section's blocks, in the draft or the live version
        rawRows<{ key: string, n: number }>(sql`
            with sec(key, type) as (select value ->> 0, value ->> 1 from json_each(${pairs})),
            bt as (
                select p.id, b.value ->> '$.type' as type from pages p, json_each(p.blocks) b where p.site_id = ${site.id} and p.kind <> 'system'
                union all
                select p.id, b.value ->> '$.type' from pages p, json_each(coalesce(p.published_blocks, '[]')) b where p.site_id = ${site.id} and p.kind <> 'system'
            )
            select sec.key, count(distinct bt.id) as n from bt join sec on sec.type = bt.type group by sec.key`)
    ])
    const row = { ...counts[0]!, used: used.length ? Object.fromEntries(used.map(u => [u.key, Number(u.n)])) : null }
    return {
        counts: { blog: Number(row.posts), projects: Number(row.projects), events: Number(row.events), forms: Number(row.forms), food: Number(row.food) },
        replies: Number(row.replies),
        pagesUsing: row.used ?? {}
    }
})
