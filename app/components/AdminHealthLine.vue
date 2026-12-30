<script setup lang="ts">
// Admin's health line: a dot for each outside service or job (shared/utils/adminHealth.ts). Compact on Today, every
// check written out on System › Health. Asked for in the browser, so the page never waits on GitHub, Stripe or Cloudflare
const props = defineProps<{ full?: boolean }>()
interface Answer { checks: ServiceCheck[], level: 'ok' | 'warn' | 'bad', checkedAt: string }
const { data, error, refresh } = useAsyncData('admin-health', () => $fetch<Answer>('/api/admin/health'), { server: false, lazy: true })
const busy = ref(false)
async function checkAgain() {
    busy.value = true
    data.value = await $fetch<Answer>('/api/admin/health', { query: { fresh: '1' } }).catch(() => data.value)
    busy.value = false
}
const outside = (link: string) => link.startsWith('http')
const Link = resolveComponent('NuxtLink')
const summary = computed(() => {
    const d = data.value
    if (!d) return ''
    const needs = d.checks.filter(c => c.level === 'bad' || c.level === 'warn').length
    return needs ? `${needs} ${needs === 1 ? 'thing needs' : 'things need'} a look` : 'Everything’s running'
})
const levelName: Record<ServiceLevel, string> = { ok: 'Fine', warn: 'Worth a look', bad: 'Needs you', unknown: 'Couldn’t check' }
</script>

<template>
    <section class="panel health" :class="{ full: props.full }" aria-labelledby="health-h">
        <div class="h-head">
            <h2 id="health-h">{{ props.full ? 'Health' : summary || 'Checking Slate…' }}</h2>
            <p v-if="props.full && summary" class="muted small">{{ summary }}. Last check: {{ formatWhen(data!.checkedAt) }}. Results are kept for half an hour.</p>
            <NuxtLink v-if="!props.full" to="/admin/system" class="small more">Details</NuxtLink>
            <button v-else class="btn btn-ghost btn-sm" type="button" :disabled="busy" @click="checkAgain">{{ busy ? 'Checking…' : 'Check again' }}</button>
        </div>
        <p v-if="error" class="muted">Couldn’t run the checks. <button type="button" class="linkish" @click="refresh()">Try again</button></p>
        <ul v-else-if="data" class="checks" :class="{ rows: props.full }">
            <li v-for="c in data.checks" :key="c.key" :class="c.level">
                <component :is="c.link ? (outside(c.link) ? 'a' : Link) : 'span'" class="chk" v-bind="c.link ? (outside(c.link) ? { href: c.link, target: '_blank', rel: 'noopener' } : { to: c.link }) : {}" :title="props.full ? undefined : c.text">
                    <span class="dot" aria-hidden="true" />
                    <b>{{ c.label }}</b>
                    <span class="visually-hidden">: {{ levelName[c.level] }}.</span>
                    <span v-if="props.full" class="muted">{{ c.text }}</span>
                    <span v-else class="visually-hidden">{{ c.text }}</span>
                </component>
            </li>
        </ul>
        <ul v-else class="checks" aria-hidden="true"><li v-for="n in 7" :key="n" class="unknown"><span class="chk"><span class="dot" /><b class="ghost">&nbsp;</b></span></li></ul>
    </section>
</template>

<style scoped>
.health { display: flex; flex-direction: column; gap: 12px; padding: 16px 20px; }
.h-head { align-items: center; display: flex; flex-wrap: wrap; gap: 8px 14px; }
.h-head h2 { font-size: 17px; margin: 0; }
.h-head p { flex: 1 1 260px; margin: 0; }
.full .h-head .btn { margin-left: auto; }
.more { color: var(--heather); font-weight: 600; margin-left: auto; }
.small { font-size: 13px; }
.checks { display: flex; flex-wrap: wrap; gap: 6px 8px; list-style: none; margin: 0; padding: 0; }
.chk { align-items: center; border-radius: 999px; color: var(--quarry); display: inline-flex; font-size: 14px; gap: 7px; padding: 5px 12px 5px 9px; text-decoration: none; }
a.chk:hover { background: var(--mist); }
.checks:not(.rows) .chk { background: var(--paper); border: 1px solid var(--line-soft); }
.dot { background: #b8bec9; border-radius: 50%; flex: none; height: 10px; width: 10px; }
li.ok .dot { background: #2e9b55; }
li.warn .dot { background: #d99a1c; }
li.bad .dot { background: var(--danger); }
.ghost { display: inline-block; width: 56px; }
/* System › Health: one check a line, with what it found */
.rows { flex-direction: column; gap: 0; }
.rows li { border-top: 1px solid var(--line-soft); }
.rows li:first-child { border-top: 0; }
.rows .chk { border-radius: var(--radius); display: grid; gap: 4px 10px; grid-template-columns: 10px 90px 1fr; padding: 10px 8px; width: 100%; }
@media (max-width: 520px) { .rows .chk { grid-template-columns: 10px 1fr; } .rows .chk .muted { grid-column: 2; } }
.linkish { background: none; border: 0; color: var(--heather); cursor: pointer; font: inherit; font-weight: 600; padding: 0; text-decoration: underline; }
</style>
