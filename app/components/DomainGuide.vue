<script setup lang="ts">
// Step-by-step instructions for connecting a domain at the company that runs its DNS (GoDaddy, 123-reg…), with the
// site's own records to copy inside the steps. Opens on the provider worked out from the domain's nameservers.
// The same steps are the public guides on slatecms.co.uk/guides (shared/utils/dnsGuides.ts).
const props = defineProps<{ siteId: string, root: string, target: string, cname: GuideRecord[], txt: GuideRecord[] }>()
// root: the record is for the bare domain, which most providers forward to www instead of pointing at Slate
interface GuideRecord { name: string, value: string, root?: boolean }

// Starts on the general guide, then moves to the detected provider unless they've already picked one
const chosen = ref<DnsProviderKey>('other')
const picked = ref(false)
const detected = ref<DnsProviderKey | null>(null)
onMounted(async () => {
    try {
        const r = await $fetch<{ provider: DnsProviderKey | null }>(`/api/sites/${props.siteId}/domains/provider`, { query: { root: props.root } })
        detected.value = r.provider
        if (!picked.value && r.provider) chosen.value = r.provider
    } catch {
        // Can't tell: the general guide stays
    }
})
const provider = computed(() => findDnsProvider(chosen.value))
const forProvider = (list: GuideRecord[]) => provider.value.keepRoot ? list : list.filter(r => !r.root)
const cname = computed(() => forProvider(props.cname))
const txt = computed(() => forProvider(props.txt))
// The TXT ownership record is only for a bare domain pointed at Slate; forwarded instead, there's usually none to add
const steps = computed(() => provider.value.steps.filter(s => s.records !== 'txt' || txt.value.length))
const fill = (text: string) => fillDnsStep(text, props.root, props.target)

const copied = ref<string | null>(null)
async function copy(text: string) {
    try {
        await navigator.clipboard.writeText(text)
        copied.value = text
        setTimeout(() => (copied.value = null), 1500)
    } catch {
        // Clipboard blocked: the value is on screen to copy by hand
    }
}
const uid = useId()
</script>

<template>
    <div class="guide">
        <div class="pick">
            <label :for="`${uid}-p`">Where is {{ root }} managed?</label>
            <select :id="`${uid}-p`" v-model="chosen" class="inp" @change="picked = true">
                <option v-for="p in DNS_PROVIDERS" :key="p.key" :value="p.key">{{ p.name }}</option>
            </select>
            <span v-if="detected && detected === chosen" class="muted small">We worked this out from your domain’s settings.</span>
            <span v-else-if="detected" class="muted small">Your domain’s settings say {{ findDnsProvider(detected).name }}.</span>
        </div>

        <ol class="steps">
            <li v-for="(s, i) in steps" :key="`${provider.key}-${i}`">
                <p>{{ fill(s.text) }}</p>
                <div v-if="s.records" class="scroll">
                    <table class="tbl">
                        <thead><tr><th scope="col">Type</th><th scope="col">Name</th><th scope="col">Value</th><th scope="col"><span class="visually-hidden">Copy</span></th></tr></thead>
                        <tbody>
                            <tr v-for="r in (s.records === 'cname' ? cname : txt)" :key="r.name">
                                <td><b>{{ s.records === 'cname' ? 'CNAME' : 'TXT' }}</b></td>
                                <td class="mono">
                                    {{ r.name }}
                                    <button class="btn btn-ghost btn-sm" type="button" :aria-label="`Copy the name ${r.name}`" @click="copy(r.name)">{{ copied === r.name ? 'Copied' : 'Copy' }}</button>
                                </td>
                                <td class="mono val">{{ r.value }}</td>
                                <td class="copy-cell">
                                    <button class="btn btn-ghost btn-sm" type="button" :aria-label="`Copy the value for ${r.name}`" @click="copy(r.value)">{{ copied === r.value ? 'Copied' : 'Copy' }}</button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </li>
            <li v-for="(t, i) in finishSteps(root, provider.keepRoot)" :key="`finish-${i}`"><p>{{ t }}</p></li>
        </ol>

        <ul class="notes">
            <li v-for="n in provider.notes" :key="n">{{ fill(n) }}</li>
            <li>Changes usually work within an hour, but can take up to 24 hours. This page checks every 30 seconds while it’s open.</li>
        </ul>
    </div>
</template>

<style scoped>
.guide { display: flex; flex-direction: column; gap: 18px; }
.pick { align-items: center; display: flex; flex-wrap: wrap; gap: 8px 12px; }
.pick label { font-size: 15px; font-weight: 700; }
.pick .inp { height: 42px; max-width: 300px; }
.small { font-size: 13px; }
.steps { counter-reset: step; display: flex; flex-direction: column; gap: 16px; list-style: none; margin: 0; padding: 0; }
.steps > li { counter-increment: step; display: flex; flex-direction: column; gap: 10px; padding-left: 40px; position: relative; }
.steps > li::before { align-items: center; background: var(--ink, #1D2230); border-radius: 50%; color: #fff; content: counter(step); display: flex; font-size: 13px; font-weight: 700; height: 26px; justify-content: center; left: 0; position: absolute; top: 0; width: 26px; }
.steps p { color: var(--text-body); font-size: 15px; line-height: 1.6; margin: 2px 0 0; max-width: 52em; }
.scroll { border-radius: var(--radius); box-shadow: 0 0 0 1px var(--line-soft); overflow-x: auto; }
.mono { font-family: ui-monospace, monospace; font-size: 14px; white-space: nowrap; }
.mono .btn { margin-left: 6px; }
.val { white-space: normal; word-break: break-all; }
.copy-cell { text-align: right; }
.notes { color: var(--text-muted, #5B6270); display: flex; flex-direction: column; font-size: 14px; gap: 6px; line-height: 1.5; margin: 0; padding-left: 18px; }
</style>
