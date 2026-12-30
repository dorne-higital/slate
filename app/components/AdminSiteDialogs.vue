<script setup lang="ts">
// Admin › Clients: the site actions that need a confirm. Hand over (a site Slate built becomes the business's own),
// Delete (restorable for 30 days) and Delete for good (only for a deleted site). Typing the name confirms a delete
const props = defineProps<{ action: SiteAction | null }>()
const emit = defineEmits<{ close: [], done: [] }>()
const f = reactive({ name: '', email: '', goLive: true, confirm: '', busy: false, error: '', done: null as null | { existing: boolean, link: string | null, emailed: boolean } })
watch(() => props.action, () => Object.assign(f, { name: '', email: '', goLive: true, confirm: '', busy: false, error: '', done: null }))
const close = () => emit('close')

async function run(fn: () => Promise<void>) {
    f.busy = true
    f.error = ''
    try {
        await fn()
    } catch (e: any) {
        f.error = e?.data?.statusMessage ?? 'That didn’t work. Please try again.'
    } finally {
        f.busy = false
    }
}
const id = () => props.action!.site.id
const handOver = () => run(async () => {
    f.done = await $fetch(`/api/admin/sites/${id()}/hand-over`, { method: 'POST', body: { name: f.name, email: f.email, goLive: f.goLive } })
    emit('done')
})
const markPersonal = () => run(async () => {
    await $fetch(`/api/admin/sites/${id()}/personal`, { method: 'POST', body: { personal: true } })
    emit('done')
    close()
})
const deleteSite = () => run(async () => {
    await $fetch(`/api/sites/${id()}/delete`, { method: 'POST', body: { confirm: f.confirm } })
    emit('done')
    close()
})
const purgeSite = () => run(async () => {
    await $fetch(`/api/admin/sites/${id()}/purge`, { method: 'POST', body: { confirm: f.confirm } })
    emit('done')
    close()
})
const handCopied = ref(false)
async function copyHandLink() {
    if (!f.done?.link) return
    await navigator.clipboard.writeText(f.done.link)
    handCopied.value = true
    setTimeout(() => { handCopied.value = false }, 2000)
}
const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && props.action) close() }
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
    <div>
        <!-- Hand a site over to the business it's for -->
        <div v-if="action?.kind === 'hand'" class="back" @click.self="close">
            <form class="dlg panel" role="dialog" aria-modal="true" aria-labelledby="ho-h" @submit.prevent="handOver">
                <template v-if="!f.done">
                    <h2 id="ho-h">Hand over {{ action.site.name }}</h2>
                    <p class="muted">They become its owner and pay for it, starting with the 14-day free trial. You stay on the site as an admin until you remove yourself.</p>
                    <label class="fld"><span>Their name</span><input v-model="f.name" class="inp" required autocomplete="off"></label>
                    <label class="fld"><span>Their email</span><input v-model="f.email" class="inp" type="email" required autocomplete="off"></label>
                    <label class="check"><input v-model="f.goLive" type="checkbox"> Take off the preview strip and let Google find the pages</label>
                    <p v-if="f.error" class="err" role="alert">{{ f.error }}</p>
                    <div class="dlg-btns">
                        <button class="btn btn-ghost" type="button" @click="close">Cancel</button>
                        <button class="btn btn-dark" type="submit" :disabled="f.busy">{{ f.busy ? 'Handing over…' : 'Hand over' }}</button>
                    </div>
                    <p class="own-note muted small">Is this your own site? <button class="linkish" type="button" :disabled="f.busy" @click="markPersonal">Keep it as mine and stop offering Hand over</button></p>
                </template>
                <template v-else>
                    <h2 id="ho-h">{{ action.site.name }} is theirs</h2>
                    <p v-if="f.done.existing">They already have a Slate account, so there’s no login link. They’ll see the site when they next log in.</p>
                    <template v-else>
                        <p>{{ f.done.emailed ? 'We’ve emailed them a link to choose a password (it works once and lasts 7 days). Here it is to send another way too:' : 'The email didn’t send. Send them this link to choose a password (it works once and lasts 7 days):' }}</p>
                        <div class="link-row">
                            <input class="inp" :value="f.done.link ?? ''" readonly aria-label="Login link">
                            <button class="btn btn-ghost btn-sm" type="button" @click="copyHandLink">{{ handCopied ? 'Copied' : 'Copy' }}</button>
                        </div>
                    </template>
                    <p class="muted small">It also shows in Applications. Connect their domain from the site’s Domains page when they’re ready.</p>
                    <div class="dlg-btns"><button class="btn btn-dark" type="button" @click="close">Done</button></div>
                </template>
            </form>
        </div>

        <!-- Delete a site -->
        <div v-if="action?.kind === 'delete'" class="back" @click.self="close">
            <form class="dlg panel" role="dialog" aria-modal="true" aria-labelledby="del-h" @submit.prevent="deleteSite">
                <h2 id="del-h">Delete {{ action.site.name }}?</h2>
                <p class="muted">It goes offline for everyone straight away. You can restore it from this list (Status: Deleted) for 30 days, then it’s gone for good.</p>
                <label class="fld"><span>Type <b>{{ action.site.name }}</b> to confirm</span><input v-model="f.confirm" class="inp" autocomplete="off" required></label>
                <p v-if="f.error" class="err" role="alert">{{ f.error }}</p>
                <div class="dlg-btns">
                    <button class="btn btn-ghost" type="button" @click="close">Cancel</button>
                    <button class="btn btn-danger" type="submit" :disabled="f.busy || f.confirm.trim().toLowerCase() !== action.site.name.trim().toLowerCase()">{{ f.busy ? 'Deleting…' : 'Delete site' }}</button>
                </div>
            </form>
        </div>

        <!-- Delete a deleted site for good -->
        <div v-if="action?.kind === 'purge'" class="back" @click.self="close">
            <form class="dlg panel" role="dialog" aria-modal="true" aria-labelledby="purge-h" @submit.prevent="purgeSite">
                <h2 id="purge-h">Delete {{ action.site.name }} for good?</h2>
                <p class="muted">Its pages, pictures, forms and replies, members and domains are removed now. You can’t restore it after this.</p>
                <label class="fld"><span>Type <b>{{ action.site.name }}</b> to confirm</span><input v-model="f.confirm" class="inp" autocomplete="off" required></label>
                <p v-if="f.error" class="err" role="alert">{{ f.error }}</p>
                <div class="dlg-btns">
                    <button class="btn btn-ghost" type="button" @click="close">Cancel</button>
                    <button class="btn btn-danger" type="submit" :disabled="f.busy || f.confirm.trim().toLowerCase() !== action.site.name.trim().toLowerCase()">{{ f.busy ? 'Deleting…' : 'Delete for good' }}</button>
                </div>
            </form>
        </div>
    </div>
</template>

<style scoped>
.linkish { background: none; border: 0; color: var(--heather); cursor: pointer; font: inherit; font-weight: 600; padding: 0; text-decoration: underline; }
.back { align-items: center; background: rgb(20 24 33 / 45%); display: flex; inset: 0; justify-content: center; padding: 16px; position: fixed; z-index: 50; }
.dlg { border-radius: 14px; display: flex; flex-direction: column; gap: 14px; max-height: 90vh; max-width: 480px; overflow: auto; padding: 22px 24px 24px; width: 100%; }
.dlg h2 { font-size: 20px; }
.dlg p { margin: 0; }
.fld { display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 600; }
.check { align-items: center; display: flex; gap: 8px; font-size: 14px; }
.err { color: var(--danger); font-size: 14px; }
.dlg-btns { display: flex; gap: 8px; justify-content: flex-end; margin-top: 4px; }
.btn-danger { background: var(--danger); color: var(--white); }
.btn-danger:disabled { opacity: .5; }
.link-row { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.link-row .inp { flex: 1 1 280px; font-size: 13px; min-width: 0; }
.own-note { margin: 14px 0 0; }
.own-note .linkish { background: none; border: 0; padding: 0; font: inherit; color: inherit; text-decoration: underline; cursor: pointer; }
h2 { font-size: 20px; margin: 0; }
.muted { color: var(--text-muted); }
.small { font-size: 13px; }
</style>
