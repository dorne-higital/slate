import { sql } from 'drizzle-orm'

/**
 * What's in each optional section (Settings › Sections in your menu), so an owner can see what hiding one means:
 * how many things it holds, and how many pages use its blocks, live or in a draft (they keep showing either way).
 */
export default defineEventHandler(async (event) => {
    const { site } = await requireSiteAccess(event, getRouterParam(event, 'siteId')!)
    const blockTypes = OPTIONAL_SECTIONS.map(s => `${s.key}:${s.blocks.join(',')}`).join(';')
    const r = await useDb().execute<{ posts: number, projects: number, events: number, forms: number, replies: number, food: number, used: Record<string, number> | null }>(sql`
        with sec as (
            select split_part(x, ':', 1) as key, unnest(string_to_array(split_part(x, ':', 2), ',')) as type
            from unnest(string_to_array(${blockTypes}, ';')) as x
        ), used as (
            select sec.key, count(distinct p.id)::int as n
            from pages p
            cross join lateral jsonb_array_elements(coalesce(p.published_blocks, '[]'::jsonb) || p.blocks) as b
            join sec on sec.type = b->>'type'
            where p.site_id = ${site.id} and p.kind <> 'system'
            group by sec.key
        )
        select
            (select count(*)::int from posts where site_id = ${site.id}) as posts,
            (select count(*)::int from pages where site_id = ${site.id} and kind = 'project') as projects,
            (select count(*)::int from pages where site_id = ${site.id} and kind = 'event') as events,
            (select count(*)::int from forms where site_id = ${site.id}) as forms,
            (select count(*)::int from form_replies where site_id = ${site.id}) as replies,
            (select count(*)::int from food_menus where site_id = ${site.id}) as food,
            (select jsonb_object_agg(key, n) from used) as used
    `)
    const row = r.rows[0]!
    return {
        counts: { blog: Number(row.posts), projects: Number(row.projects), events: Number(row.events), forms: Number(row.forms), food: Number(row.food) },
        replies: Number(row.replies),
        pagesUsing: row.used ?? {}
    }
})
