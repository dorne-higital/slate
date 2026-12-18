<script setup lang="ts">
// A food or drink menu from Food & drink. With no menu chosen it shows every menu, with tabs to switch.
const props = defineProps<{ eyebrow?: string, heading?: string, intro?: string, menuId?: string, layout?: string, allergens?: string, pictures?: string }>()
const all = inject<Ref<FoodMenu[]>>('siteFoodMenus', ref([]))
const preview = inject<boolean>('blockPreview', false)

const sample: FoodMenu[] = [{
    id: 'sample', name: 'Lunch', intro: '', footnote: 'Please tell us about any allergies before you order.',
    sections: [{
        id: 's1', name: 'Mains', intro: '',
        items: [
            { id: 'i1', name: 'Fish and chips', description: 'Beer-battered haddock, chips, mushy peas and tartare sauce.', prices: [{ label: '', price: 1650 }], allergens: ['fish', 'gluten', 'eggs'], diet: [], image: '', soldOut: false, hidden: false },
            { id: 'i2', name: 'Halloumi burger', description: 'Grilled halloumi, roasted peppers and chilli jam in a brioche bun.', prices: [{ label: '', price: 1400 }], allergens: ['milk', 'gluten'], diet: ['v'], image: '', soldOut: false, hidden: false }
        ]
    }]
}]

// A chosen menu that has since been deleted falls back to all menus
const menus = computed(() => {
    const list = all.value.length ? all.value : preview ? sample : []
    const one = list.find(m => m.id === props.menuId)
    return one ? [one] : list
})
const activeId = ref('')
const menu = computed(() => menus.value.find(m => m.id === activeId.value) ?? menus.value[0] ?? null)
const sections = computed(() => (menu.value?.sections ?? []).filter(s => s.items.length || s.name))

const showAllergens = computed(() => choice('foodMenu', 'allergens', props.allergens) === 'show')
const showPictures = computed(() => choice('foodMenu', 'pictures', props.pictures) === 'show')
const two = computed(() => choice('foodMenu', 'layout', props.layout) === 'two')

const allergenName = (k: string) => ALLERGENS.find(a => a.key === k)?.label.replace('Cereals containing gluten', 'Gluten').toLowerCase() ?? k
const diet = (k: string) => DIETS.find(d => d.key === k)
const usedDiets = computed(() => DIETS.filter(d => sections.value.some(s => s.items.some(i => i.diet.includes(d.key)))))
const tabsId = useId()
</script>

<template>
    <section class="blk">
        <div class="blk-inner">
            <BlockHeading :eyebrow="eyebrow" :heading="heading" :intro="intro" />

            <div v-if="menus.length > 1" class="tabs" role="tablist" aria-label="Menus">
                <button
                    v-for="m in menus"
                    :id="`${tabsId}-${m.id}`"
                    :key="m.id"
                    type="button"
                    role="tab"
                    :aria-selected="m.id === menu?.id"
                    :class="{ on: m.id === menu?.id }"
                    @click="activeId = m.id"
                >
                    {{ m.name }}
                </button>
            </div>

            <div v-if="menu" class="menu" :role="menus.length > 1 ? 'tabpanel' : undefined" :aria-labelledby="menus.length > 1 ? `${tabsId}-${menu.id}` : undefined">
                <p v-if="menu.intro" class="blk-muted m-intro">{{ menu.intro }}</p>
                <div class="sections" :class="{ two }">
                    <section v-for="s in sections" :key="s.id" class="section">
                        <h3 v-if="s.name">{{ s.name }}</h3>
                        <p v-if="s.intro" class="blk-muted s-intro">{{ s.intro }}</p>
                        <ul class="items">
                            <li v-for="item in s.items" :key="item.id" class="item" :class="{ out: item.soldOut, pic: showPictures && item.image }">
                                <img v-if="showPictures && item.image" :src="item.image" alt="" class="thumb" loading="lazy">
                                <div class="words">
                                    <div class="line">
                                        <span class="name">{{ item.name }}</span>
                                        <span v-if="showAllergens" class="diets">
                                            <abbr v-for="d in item.diet" :key="d" :title="diet(d)?.label">{{ diet(d)?.short }}</abbr>
                                        </span>
                                        <span v-if="item.soldOut" class="sold">Sold out</span>
                                        <span class="dots" aria-hidden="true" />
                                        <span class="prices">
                                            <span v-for="(p, j) in item.prices" :key="j" class="price"><small v-if="p.label">{{ p.label }}</small> {{ formatMenuPrice(p.price) }}</span>
                                        </span>
                                    </div>
                                    <p v-if="item.description" class="desc blk-muted">{{ item.description }}</p>
                                    <p v-if="showAllergens && item.allergens.length" class="contains">Contains {{ item.allergens.map(allergenName).join(', ') }}</p>
                                </div>
                            </li>
                        </ul>
                    </section>
                </div>
                <div v-if="menu.footnote || (showAllergens && usedDiets.length)" class="foot">
                    <p v-if="showAllergens && usedDiets.length" class="key">
                        <span v-for="d in usedDiets" :key="d.key"><abbr>{{ d.short }}</abbr> {{ d.label.toLowerCase() }}</span>
                    </p>
                    <p v-if="menu.footnote" class="blk-muted">{{ menu.footnote }}</p>
                </div>
            </div>
            <p v-else-if="preview" class="empty">Make a menu in Food &amp; drink and it shows here.</p>
        </div>
    </section>
</template>

<style scoped>
.tabs { display: flex; flex-wrap: wrap; gap: 8px; }
.tabs button { background: var(--site-bg); border: 1.5px solid color-mix(in srgb, currentcolor 15%, transparent); border-radius: 999px; color: var(--site-heading); cursor: pointer; font: inherit; font-size: 16px; font-weight: 600; min-height: 44px; padding: 8px 20px; }
.tabs button.on { background: var(--site-primary); border-color: var(--site-primary); color: var(--site-primary-text); }
.menu { display: flex; flex-direction: column; gap: 28px; }
.m-intro { margin: 0; max-width: 680px; }
.sections { display: flex; flex-direction: column; gap: 40px; }
.sections.two { column-gap: 56px; columns: 2; display: block; }
.sections.two .section { break-inside: avoid; margin-bottom: 40px; }
.section h3 { border-bottom: 2px solid color-mix(in srgb, var(--site-primary) 40%, transparent); color: var(--site-heading); font-family: var(--site-heading-font); font-size: clamp(22px, 2.4cqi, 28px); margin: 0 0 6px; padding-bottom: 8px; }
.s-intro { font-size: 15px; margin: 0 0 6px; }
.items { list-style: none; margin: 0; padding: 0; }
.item { display: flex; gap: 14px; padding: 14px 0; }
.item + .item { border-top: 1px solid color-mix(in srgb, currentcolor 8%, transparent); }
.thumb { aspect-ratio: 1; border-radius: var(--site-card-radius); flex: none; object-fit: cover; width: 76px; }
.words { display: flex; flex: 1; flex-direction: column; gap: 4px; min-width: 0; }
.line { align-items: baseline; display: flex; flex-wrap: wrap; gap: 4px 8px; }
.name { color: var(--site-heading); font-size: 18px; font-weight: 700; }
.diets { display: inline-flex; gap: 4px; }
abbr { border: 1.5px solid color-mix(in srgb, var(--site-primary) 50%, transparent); border-radius: 4px; color: var(--site-primary); font-size: 11px; font-weight: 800; letter-spacing: .03em; padding: 1px 4px; text-decoration: none; }
.sold { background: color-mix(in srgb, currentcolor 10%, transparent); border-radius: 999px; font-size: 12px; font-weight: 700; padding: 2px 8px; }
.dots { border-bottom: 2px dotted color-mix(in srgb, currentcolor 22%, transparent); flex: 1; min-width: 24px; transform: translateY(-4px); }
.prices { display: inline-flex; flex-wrap: wrap; gap: 4px 14px; justify-content: flex-end; }
.price { color: var(--site-heading); font-weight: 700; white-space: nowrap; }
.price small { color: var(--site-muted); font-size: 13px; font-weight: 600; }
.desc { font-size: 15px; line-height: 1.5; margin: 0; }
.contains { color: var(--site-muted); font-size: 13px; font-style: italic; margin: 0; }
.out .name, .out .price { opacity: .55; text-decoration: line-through; }
.foot { border-top: 1px solid color-mix(in srgb, currentcolor 10%, transparent); display: flex; flex-direction: column; gap: 8px; padding-top: 16px; }
.foot p { font-size: 14px; margin: 0; }
.key { display: flex; flex-wrap: wrap; gap: 6px 16px; }
.empty { background: var(--site-surface); border-radius: 8px; color: var(--site-muted); padding: 40px; text-align: center; }
@container site (max-width: 800px) {
    .sections.two { columns: 1; }
    .thumb { width: 60px; }
    .dots { display: none; }
    .prices { margin-left: auto; }
}
@media print {
    .tabs { display: none; }
    .sections.two { columns: 2; }
}
</style>
