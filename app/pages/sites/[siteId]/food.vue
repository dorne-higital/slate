<script setup lang="ts">
// Food & drink: a café, pub or restaurant's menus (Lunch, Dinner, Drinks…), each with sections and items.
// Changes save as you type. The "Food and drink menu" block shows them on any page.
definePageMeta({ layout: 'cms', middleware: 'auth' })
const route = useRoute()
const siteId = String(route.params.siteId)
const fetcher = useRequestFetch()
const { me } = useMe()
useHead({ title: 'Food & drink · Slate' })

// In the editor, prices are what was typed ("4.50"), so half-typed prices aren't lost
interface EditPrice { label: string, text: string }
interface EditItem extends Omit<FoodItem, 'prices'> { prices: EditPrice[] }
interface EditSection extends Omit<FoodSection, 'items'> { items: EditItem[] }
interface EditMenu { id: string, name: string, intro: string, footnote: string, sections: EditSection[] }

const [{ data: site }, { data: loaded, refresh }] = await Promise.all([
    useAsyncData(`site-${siteId}`, () => fetcher<{ billing: BillingSummary }>(`/api/sites/${siteId}`)),
    useAsyncData(`food-menus-${siteId}`, () => fetcher<(FoodMenu & { updatedAt: string })[]>(`/api/sites/${siteId}/food-menus`), { default: () => [] })
])
const allowed = computed(() => !!site.value?.billing.limits.foodMenus)
const canEdit = computed(() => ROLE_RANK[me.value?.sites.find(s => s.id === siteId)?.role ?? 'viewer'] >= ROLE_RANK.editor)

const toEdit = (m: FoodMenu): EditMenu => ({
    id: m.id, name: m.name, intro: m.intro, footnote: m.footnote,
    sections: m.sections.map(s => ({ ...s, items: s.items.map(i => ({ ...i, prices: i.prices.map(p => ({ label: p.label, text: (p.price / 100).toFixed(2) })) })) }))
})
const menus = ref<EditMenu[]>(loaded.value.map(toEdit))
const menuId = ref<string | null>(typeof route.query.menu === 'string' ? route.query.menu : menus.value[0]?.id ?? null)
const menu = computed(() => menus.value.find(m => m.id === menuId.value) ?? null)
watch(menuId, () => {
    openItem.value = null
    confirmDelete.value = false
})

// ── Saving: a second after the last change, the whole menu ──
const state = ref<'saved' | 'saving' | 'waiting' | 'failed'>('saved')
let timer: ReturnType<typeof setTimeout> | undefined
function changed() {
    state.value = 'waiting'
    clearTimeout(timer)
    timer = setTimeout(save, 900)
}
async function save() {
    const m = menu.value
    if (!m) return
    state.value = 'saving'
    try {
        await $fetch(`/api/sites/${siteId}/food-menus/${m.id}`, {
            method: 'PUT',
            body: { ...m, sections: m.sections.map(s => ({ ...s, items: s.items.map(i => ({ ...i, prices: i.prices.map(p => ({ label: p.label, price: p.text })) })) })) }
        })
        if (state.value === 'saving') state.value = 'saved'
    } catch {
        state.value = 'failed'
    }
}
// Save what's waiting before switching menus or leaving
async function flush() {
    if (state.value === 'waiting') {
        clearTimeout(timer)
        await save()
    }
}
watch(menuId, (_, old) => { if (old) flush() })
onBeforeRouteLeave(flush)
onBeforeUnmount(() => clearTimeout(timer))

// ── Menus ──
const error = ref('')
const newName = ref('')
async function addMenu(copyFrom?: string) {
    error.value = ''
    await flush()
    try {
        const m = await $fetch<FoodMenu>(`/api/sites/${siteId}/food-menus`, { method: 'POST', body: copyFrom ? { copyFrom } : { name: newName.value } })
        const edit = toEdit(m)
        if (!copyFrom && !edit.sections.length) edit.sections.push(newSection('Mains'))
        menus.value.push(edit)
        menuId.value = m.id
        newName.value = ''
        if (!copyFrom) changed()
    } catch (e: any) {
        error.value = e?.data?.statusMessage ?? 'Couldn’t add the menu. Try again.'
    }
}
const confirmDelete = ref(false)
async function deleteMenu() {
    const m = menu.value
    if (!m) return
    clearTimeout(timer)
    await $fetch(`/api/sites/${siteId}/food-menus/${m.id}`, { method: 'DELETE' })
    menus.value = menus.value.filter(x => x.id !== m.id)
    state.value = 'saved'
    menuId.value = menus.value[0]?.id ?? null
}
async function moveMenu(i: number, d: number) {
    const list = [...menus.value]
    const j = i + d
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j]!, list[i]!]
    menus.value = list
    await $fetch(`/api/sites/${siteId}/food-menus/order`, { method: 'POST', body: { ids: list.map(m => m.id) } }).catch(() => refresh())
}

// ── Sections and items ──
const newSection = (name = ''): EditSection => ({ id: crypto.randomUUID(), name, intro: '', items: [] })
const newItem = (): EditItem => ({ id: crypto.randomUUID(), name: '', description: '', prices: [{ label: '', text: '' }], allergens: [], diet: [], image: '', soldOut: false, hidden: false })
const openItem = ref<string | null>(null)

function addSection() {
    menu.value!.sections.push(newSection())
    changed()
}
function moveIn<T>(list: T[], i: number, d: number) {
    const j = i + d
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j]!, list[i]!]
    changed()
}
function removeSection(i: number) {
    menu.value!.sections.splice(i, 1)
    changed()
}
function addItem(s: EditSection) {
    const item = newItem()
    s.items.push(item)
    openItem.value = item.id
    changed()
    nextTick(() => document.getElementById(`item-name-${item.id}`)?.focus())
}
function removeItem(s: EditSection, i: number) {
    s.items.splice(i, 1)
    changed()
}
function toggle(list: string[], key: string) {
    const at = list.indexOf(key)
    if (at >= 0) list.splice(at, 1)
    else list.push(key)
    changed()
}
const badPrice = (p: EditPrice) => !!p.text.trim() && parseMenuPrice(p.text) === null
const priceSummary = (i: EditItem) => i.prices.map(p => parseMenuPrice(p.text)).filter((p): p is number => p !== null).map(formatMenuPrice).join(' / ')
const savedLabel = computed(() => ({ saved: 'All changes saved', saving: 'Saving…', waiting: 'Saving…', failed: 'Not saved. Check your connection.' })[state.value])
</script>

<template>
    <div class="page">
        <div class="head">
            <div>
                <h1>Food &amp; drink</h1>
                <p class="muted sub">Your menus, with prices and allergens. Show one on any page with the <b>Food and drink menu</b> block.</p>
            </div>
            <span v-if="menu && canEdit" class="state" :class="state" role="status">{{ savedLabel }}</span>
        </div>

        <div v-if="!allowed && !menus.length" class="panel upsell">
            <b>Food and drink menus come with the Business and Studio plans</b>
            <p class="muted">Build your lunch, dinner and drinks menus once, with prices, allergens and dietary labels, and change them from your phone in seconds. No more re-uploading PDFs.</p>
            <NuxtLink class="btn btn-dark" :to="`/sites/${siteId}/billing`">See plans</NuxtLink>
        </div>

        <div v-else class="two">
            <aside class="panel list" aria-label="Menus">
                <ul v-if="menus.length">
                    <li v-for="(m, i) in menus" :key="m.id" :class="{ on: m.id === menuId }">
                        <button type="button" class="pick" :aria-current="m.id === menuId ? 'true' : undefined" @click="menuId = m.id">
                            <b>{{ m.name || 'Menu' }}</b>
                            <span class="muted small">{{ m.sections.reduce((n, s) => n + s.items.length, 0) }} items</span>
                        </button>
                        <span v-if="canEdit && menus.length > 1" class="arrows">
                            <button type="button" :aria-label="`Move ${m.name} up`" :disabled="i === 0" @click="moveMenu(i, -1)">↑</button>
                            <button type="button" :aria-label="`Move ${m.name} down`" :disabled="i === menus.length - 1" @click="moveMenu(i, 1)">↓</button>
                        </span>
                    </li>
                </ul>
                <p v-else class="muted small">No menus yet. Start with one, like Lunch or Drinks.</p>
                <form v-if="canEdit && allowed" class="add" @submit.prevent="addMenu()">
                    <label for="new-menu">New menu</label>
                    <div class="row">
                        <input id="new-menu" v-model="newName" class="inp" maxlength="80" placeholder="e.g. Lunch">
                        <button class="btn btn-dark btn-sm" type="submit" :disabled="!newName.trim()">Add</button>
                    </div>
                </form>
                <p v-if="!allowed" class="muted small">Adding more menus needs the Business plan. <NuxtLink :to="`/sites/${siteId}/billing`">See plans</NuxtLink></p>
                <p v-if="error" class="error-box" role="alert">{{ error }}</p>
            </aside>

            <section v-if="menu" class="editor" aria-label="Menu">
                <fieldset class="panel menu-words" :disabled="!canEdit">
                    <div class="field">
                        <label for="menu-name">Menu name</label>
                        <input id="menu-name" v-model="menu.name" class="inp" maxlength="80" @input="changed">
                        <span class="help">Shown on the tabs when a page shows all your menus.</span>
                    </div>
                    <div class="field">
                        <label for="menu-intro">Intro <span class="muted">(optional)</span></label>
                        <textarea id="menu-intro" v-model="menu.intro" class="inp" rows="2" maxlength="600" placeholder="e.g. Served 12 till 3, Monday to Saturday" @input="changed" />
                    </div>
                </fieldset>

                <div v-for="(s, si) in menu.sections" :key="s.id" class="panel section">
                    <div class="sec-head">
                        <div class="field grow">
                            <label :for="`sec-${s.id}`">Section</label>
                            <input :id="`sec-${s.id}`" v-model="s.name" class="inp sec-name" maxlength="80" placeholder="e.g. Starters" :disabled="!canEdit" @input="changed">
                        </div>
                        <span v-if="canEdit" class="arrows">
                            <button type="button" :aria-label="`Move ${s.name || 'section'} up`" :disabled="si === 0" @click="moveIn(menu.sections, si, -1)">↑</button>
                            <button type="button" :aria-label="`Move ${s.name || 'section'} down`" :disabled="si === menu.sections.length - 1" @click="moveIn(menu.sections, si, 1)">↓</button>
                            <button type="button" class="x" :aria-label="`Delete ${s.name || 'section'} and its items`" @click="removeSection(si)">✕</button>
                        </span>
                    </div>
                    <input v-if="canEdit || s.intro" v-model="s.intro" class="inp sec-intro" maxlength="300" placeholder="A line under the section name (optional)" :aria-label="`Line under ${s.name || 'the section'}`" :disabled="!canEdit" @input="changed">

                    <ul class="items">
                        <li v-for="(item, ii) in s.items" :key="item.id" class="item" :class="{ open: openItem === item.id }">
                            <button type="button" class="item-row" :aria-expanded="openItem === item.id" @click="openItem = openItem === item.id ? null : item.id">
                                <span class="item-name">{{ item.name || 'New item' }}</span>
                                <span v-if="item.hidden" class="tag">Hidden</span>
                                <span v-if="item.soldOut" class="tag">Sold out</span>
                                <span class="item-price">{{ priceSummary(item) }}</span>
                                <span class="chev" aria-hidden="true">{{ openItem === item.id ? '−' : '+' }}</span>
                            </button>

                            <fieldset v-if="openItem === item.id" class="item-edit" :disabled="!canEdit">
                                <div class="field">
                                    <label :for="`item-name-${item.id}`">Name</label>
                                    <input :id="`item-name-${item.id}`" v-model="item.name" class="inp" maxlength="120" placeholder="e.g. Fish and chips" @input="changed">
                                </div>
                                <div class="field">
                                    <label :for="`item-desc-${item.id}`">Description <span class="muted">(optional)</span></label>
                                    <textarea :id="`item-desc-${item.id}`" v-model="item.description" class="inp" rows="2" maxlength="400" @input="changed" />
                                </div>

                                <div class="field">
                                    <span class="lbl">Price</span>
                                    <div v-for="(p, pi) in item.prices" :key="pi" class="price-row">
                                        <input v-model="p.label" class="inp p-label" maxlength="30" :placeholder="item.prices.length > 1 ? 'e.g. Large' : 'Size (optional)'" :aria-label="`Price ${pi + 1} size`" @input="changed">
                                        <span class="pound" aria-hidden="true">£</span>
                                        <input v-model="p.text" class="inp p-text" inputmode="decimal" maxlength="9" placeholder="0.00" :aria-label="`Price ${pi + 1}`" :aria-invalid="badPrice(p)" @input="changed">
                                        <button v-if="item.prices.length > 1" type="button" class="x" :aria-label="`Remove price ${pi + 1}`" @click="item.prices.splice(pi, 1); changed()">✕</button>
                                    </div>
                                    <span v-if="item.prices.some(badPrice)" class="bad">Type a price like 4.50. Anything else won’t be shown.</span>
                                    <button v-if="item.prices.length < 4" type="button" class="btn btn-plain btn-sm add-price" @click="item.prices.push({ label: '', text: '' }); changed()">+ Another size or price</button>
                                    <span class="help">Several prices suit drinks and sizes, like 175ml, 250ml and Bottle.</span>
                                </div>

                                <div class="field">
                                    <span class="lbl">Suitable for</span>
                                    <div class="checks">
                                        <label v-for="d in DIETS" :key="d.key" class="check"><input type="checkbox" :checked="item.diet.includes(d.key)" @change="toggle(item.diet, d.key)"> {{ d.label }} <span class="muted">({{ d.short }})</span></label>
                                    </div>
                                </div>
                                <div class="field">
                                    <span class="lbl">Contains</span>
                                    <div class="checks">
                                        <label v-for="a in ALLERGENS" :key="a.key" class="check"><input type="checkbox" :checked="item.allergens.includes(a.key)" @change="toggle(item.allergens, a.key)"> {{ a.label }}</label>
                                    </div>
                                    <span class="help">The 14 allergens UK food businesses must tell customers about.</span>
                                </div>

                                <div class="field">
                                    <span class="lbl">Picture <span class="muted">(optional)</span></span>
                                    <span class="img-row">
                                        <img v-if="item.image" :src="item.image" alt="" class="thumb">
                                        <MediaPicker :site-id="siteId" @pick="item.image = $event.url; changed()" />
                                        <button v-if="item.image" type="button" class="btn btn-plain btn-sm" @click="item.image = ''; changed()">Remove</button>
                                    </span>
                                    <span class="help">Shown when the block’s “Item pictures” is on.</span>
                                </div>

                                <div class="toggles">
                                    <label class="check"><input v-model="item.soldOut" type="checkbox" @change="changed"> Sold out today</label>
                                    <label class="check"><input v-model="item.hidden" type="checkbox" @change="changed"> Hide from the site</label>
                                </div>
                                <div class="item-actions">
                                    <button type="button" class="btn btn-plain btn-sm" :disabled="ii === 0" @click="moveIn(s.items, ii, -1)">Move up</button>
                                    <button type="button" class="btn btn-plain btn-sm" :disabled="ii === s.items.length - 1" @click="moveIn(s.items, ii, 1)">Move down</button>
                                    <button type="button" class="btn btn-plain btn-sm danger" @click="removeItem(s, ii)">Delete item</button>
                                </div>
                            </fieldset>
                        </li>
                    </ul>
                    <button v-if="canEdit" type="button" class="btn btn-ghost btn-sm" @click="addItem(s)">+ Add an item</button>
                </div>

                <button v-if="canEdit" type="button" class="btn btn-ghost add-section" @click="addSection">+ Add a section</button>

                <fieldset class="panel menu-words" :disabled="!canEdit">
                    <div class="field">
                        <label for="menu-foot">Note at the bottom <span class="muted">(optional)</span></label>
                        <textarea id="menu-foot" v-model="menu.footnote" class="inp" rows="2" maxlength="600" @input="changed" />
                        <span class="help">For example, about allergies, service charge or opening times.</span>
                    </div>
                </fieldset>

                <div v-if="canEdit" class="menu-actions">
                    <button v-if="allowed" type="button" class="btn btn-plain btn-sm" @click="addMenu(menu.id)">Make a copy</button>
                    <button v-if="!confirmDelete" type="button" class="btn btn-plain btn-sm danger" @click="confirmDelete = true">Delete menu</button>
                    <span v-else class="confirm">Delete “{{ menu.name }}”? This can’t be undone.
                        <button class="btn btn-sm del" type="button" @click="deleteMenu">Delete menu</button>
                        <button class="btn btn-plain btn-sm" type="button" @click="confirmDelete = false">Keep</button>
                    </span>
                </div>
            </section>
        </div>
    </div>
</template>

<style scoped>
.page { display: flex; flex-direction: column; gap: 20px; }
.head { align-items: flex-start; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; }
h1 { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 0; }
.sub { margin: 4px 0 0; max-width: 640px; }
.state { color: var(--text-muted); font-size: 14px; padding-top: 8px; }
.state.failed { color: var(--danger); font-weight: 600; }
.upsell { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; max-width: 620px; padding: 24px; }
.upsell p { margin: 0; }
.two { align-items: start; display: grid; gap: 24px; grid-template-columns: 260px minmax(0, 1fr); }
.list { display: flex; flex-direction: column; gap: 14px; padding: 14px; position: sticky; top: 16px; }
.list ul { display: flex; flex-direction: column; gap: 4px; list-style: none; margin: 0; padding: 0; }
.list li { align-items: center; border-radius: var(--radius); display: flex; gap: 4px; }
.list li.on { background: var(--mist); }
.pick { background: none; border: 0; cursor: pointer; display: flex; flex: 1; flex-direction: column; font: inherit; gap: 2px; min-width: 0; padding: 10px; text-align: left; }
.pick b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.small { font-size: 13px; }
.arrows { display: inline-flex; gap: 2px; }
.arrows button, .x { background: none; border: 0; border-radius: 6px; cursor: pointer; font-size: 14px; height: 32px; width: 32px; }
.arrows button:hover:not(:disabled), .x:hover { background: rgb(0 0 0 / 7%); }
.arrows button:disabled { opacity: .3; cursor: default; }
.add label { font-size: 14px; font-weight: 600; }
.row { align-items: center; display: flex; gap: 8px; }
.add .inp { height: 38px; }
.editor { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
fieldset { border: 0; margin: 0; min-width: 0; }
.menu-words { display: flex; flex-direction: column; gap: 14px; padding: 18px; }
textarea.inp { height: auto; line-height: 1.5; padding: 10px 12px; resize: vertical; }
.section { display: flex; flex-direction: column; gap: 10px; padding: 18px; }
.sec-head { align-items: flex-end; display: flex; gap: 8px; }
.grow { flex: 1; }
.sec-name { font-size: 18px; font-weight: 700; }
.sec-intro { font-size: 14px; height: 38px; }
.items { display: flex; flex-direction: column; list-style: none; margin: 4px 0; padding: 0; }
.item { border-top: 1px solid var(--input-border); }
.item:last-child { border-bottom: 1px solid var(--input-border); }
.item-row { align-items: center; background: none; border: 0; cursor: pointer; display: flex; font: inherit; gap: 10px; min-height: 48px; padding: 8px 4px; text-align: left; width: 100%; }
.item-row:hover { background: var(--mist); }
.item-name { flex: 1; font-weight: 600; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.item-price { color: var(--text-muted); font-size: 14px; white-space: nowrap; }
.tag { background: var(--mist); border-radius: 999px; font-size: 12px; font-weight: 700; padding: 2px 8px; }
.chev { color: var(--text-muted); font-size: 18px; text-align: center; width: 20px; }
.item.open { background: color-mix(in srgb, var(--mist) 45%, transparent); }
.item-edit { display: flex; flex-direction: column; gap: 16px; padding: 8px 8px 18px; }
.lbl, .field label { font-size: 14px; font-weight: 600; }
.price-row { align-items: center; display: flex; gap: 8px; }
.p-label { flex: 1; max-width: 200px; }
.pound { color: var(--text-muted); font-weight: 600; }
.p-text { width: 110px; }
.p-text[aria-invalid='true'] { border-color: var(--danger); }
.bad { color: var(--danger); font-size: 13px; }
.add-price { align-self: flex-start; }
.checks { display: grid; gap: 6px 16px; grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 1fr)); }
.check { align-items: center; display: flex; font-size: 14px; font-weight: 500 !important; gap: 8px; min-height: 32px; }
.check input { height: 18px; width: 18px; }
.img-row { align-items: center; display: flex; flex-wrap: wrap; gap: 10px; }
.thumb { border-radius: 6px; height: 48px; object-fit: cover; width: 48px; }
.toggles { display: flex; flex-wrap: wrap; gap: 8px 24px; }
.item-actions, .menu-actions { align-items: center; display: flex; flex-wrap: wrap; gap: 8px; }
.add-section { align-self: flex-start; }
.danger { color: var(--danger); }
.confirm { align-items: center; color: var(--danger); display: flex; flex-wrap: wrap; font-size: 13px; gap: 6px; }
.del { background: var(--danger); color: var(--white); }
@media (max-width: 900px) {
    .two { grid-template-columns: minmax(0, 1fr); }
    .list { position: static; }
}
@media (max-width: 520px) {
    .section, .menu-words { padding: 14px; }
    .price-row { flex-wrap: wrap; }
    .p-label { max-width: none; flex-basis: 100%; }
}
</style>
