<script setup lang="ts">
// Theme › Buttons: every kind of button in each state (default, hover, keyboard focus), with the colours
// of each state to change. Colours left on Automatic are worked out from the theme colours (buttonColours).
const props = defineProps<{ theme: Required<SiteTheme> }>()
const emit = defineEmits<{ change: [buttons: ButtonColours] }>()

const colours = computed(() => buttonColours(props.theme))
const chosen = computed(() => props.theme.buttons ?? {})
const move = computed(() => BUTTON_MOVE[props.theme.buttonHover] ?? BUTTON_MOVE.darken)
const pageBg = computed(() => (props.theme.scheme === 'dark' ? props.theme.dark : props.theme.background))

type Field = { key: ButtonColourKey, label: string }
interface Kind {
    key: 'main' | 'outline' | 'light'
    name: string
    help: string
    backdrop: string
    normal: Field[]
    hover: Field[]
}
const kinds = computed<Kind[]>(() => [
    {
        key: 'main', name: 'Main buttons', help: 'The first button in a block, and the button in the header.', backdrop: pageBg.value,
        normal: [{ key: 'mainBg', label: 'Background' }, { key: 'mainText', label: 'Words' }],
        hover: [{ key: 'mainHoverBg', label: 'Background' }, { key: 'mainHoverText', label: 'Words' }]
    },
    {
        key: 'outline', name: 'Outline buttons', help: 'Second buttons, like “See my work”.', backdrop: pageBg.value,
        normal: [{ key: 'outlineText', label: 'Border and words' }],
        hover: [{ key: 'outlineHoverBg', label: 'Background' }, { key: 'outlineHoverText', label: 'Words' }]
    },
    {
        key: 'light', name: 'On dark or coloured backgrounds', help: 'Buttons on main colour sections, coloured cards and photos. Colours you pick here are also used in dark sections.', backdrop: props.theme.primary,
        normal: [{ key: 'lightBg', label: 'Background' }, { key: 'lightText', label: 'Words' }],
        hover: [{ key: 'lightHoverBg', label: 'Background' }, { key: 'lightHoverText', label: 'Words' }]
    }
])

/** Background and words of a kind of button in a state, for the preview and the contrast check */
function look(kind: Kind['key'], state: 'normal' | 'hover'): { bg: string, text: string, behind: string } {
    const c = colours.value
    if (kind === 'main') return state === 'normal' ? { bg: c.mainBg, text: c.mainText, behind: c.mainBg } : { bg: c.mainHoverBg, text: c.mainHoverText, behind: c.mainHoverBg }
    if (kind === 'outline') return state === 'normal' ? { bg: 'transparent', text: c.outlineText, behind: pageBg.value } : { bg: c.outlineHoverBg, text: c.outlineHoverText, behind: c.outlineHoverBg }
    return state === 'normal' ? { bg: c.lightBg, text: c.lightText, behind: c.lightBg } : { bg: c.lightHoverBg, text: c.lightHoverText, behind: c.lightHoverBg }
}
function previewStyle(kind: Kind['key'], state: 'normal' | 'hover' | 'focus') {
    const l = look(kind, state === 'hover' ? 'hover' : 'normal')
    const ring = kind === 'light' ? readableOn(props.theme.primary) : (props.theme.scheme === 'dark' ? '#FFFFFF' : props.theme.dark)
    return {
        background: l.bg,
        color: l.text,
        boxShadow: [kind === 'outline' ? 'inset 0 0 0 2px currentcolor' : '', state === 'hover' ? move.value['--btn-hover-shadow'] : ''].filter(Boolean).join(', ') || 'none',
        transform: state === 'hover' ? move.value['--btn-hover-move'] : 'none',
        outline: state === 'focus' ? `2px solid ${ring}` : 'none',
        outlineOffset: '3px'
    }
}
const ratio = (kind: Kind['key'], state: 'normal' | 'hover') => {
    const l = look(kind, state)
    return contrastRatio(l.text, l.behind)
}

function set(key: ButtonColourKey, value: string) {
    const v = value.trim().startsWith('#') ? value.trim() : `#${value.trim()}`
    if (!/^#[0-9a-f]{6}$/i.test(v)) return
    emit('change', { ...chosen.value, [key]: v.toUpperCase() })
}
function reset(key: ButtonColourKey) {
    const next = { ...chosen.value }
    delete next[key]
    emit('change', next)
}
const anyChosen = computed(() => Object.keys(chosen.value).length > 0)
</script>

<template>
    <div class="tb">
        <div v-for="k in kinds" :key="k.key" class="kind">
            <div class="k-head">
                <b>{{ k.name }}</b>
                <span class="muted">{{ k.help }}</span>
            </div>
            <div class="states" :style="{ ...siteThemeVars(theme), background: k.backdrop }">
                <figure v-for="s in (['normal', 'hover', 'focus'] as const)" :key="s">
                    <span class="btn" :style="previewStyle(k.key, s)">Say hello</span>
                    <figcaption :style="{ color: readableOn(k.backdrop) }">{{ s === 'normal' ? 'Default' : s === 'hover' ? 'Hover' : 'Keyboard focus' }}</figcaption>
                </figure>
            </div>
            <div class="groups">
                <fieldset v-for="g in ([['normal', k.normal], ['hover', k.hover]] as const)" :key="g[0]" class="group">
                    <legend>
                        {{ g[0] === 'normal' ? 'Default' : 'Hover' }}
                        <span class="ratio" :class="{ low: ratio(k.key, g[0]) < 4.5 }">{{ ratio(k.key, g[0]).toFixed(1) }}:1{{ ratio(k.key, g[0]) < 4.5 ? ' · hard to read, aim for 4.5 or more' : '' }}</span>
                    </legend>
                    <div v-for="f in g[1]" :key="f.key" class="row">
                        <label class="swatch" :style="{ background: colours[f.key] }">
                            <span class="visually-hidden">{{ k.name }}, {{ g[0] === 'normal' ? 'default' : 'hover' }}: change the {{ f.label.toLowerCase() }} colour</span>
                            <input type="color" :value="colours[f.key]" @input="set(f.key, ($event.target as HTMLInputElement).value)">
                        </label>
                        <span class="r-label">{{ f.label }}</span>
                        <input class="hex" type="text" :value="colours[f.key]" :aria-label="`${k.name}, ${g[0] === 'normal' ? 'default' : 'hover'}: ${f.label.toLowerCase()} colour code`" maxlength="7" @change="set(f.key, ($event.target as HTMLInputElement).value)">
                        <button v-if="chosen[f.key]" type="button" class="auto" @click="reset(f.key)">Use automatic</button>
                        <span v-else class="auto muted">Automatic</span>
                    </div>
                </fieldset>
            </div>
        </div>
        <button v-if="anyChosen" type="button" class="reset-all" @click="emit('change', {})">Set every button colour back to automatic</button>
    </div>
</template>

<style scoped>
.tb { display: flex; flex-direction: column; gap: 22px; }
.kind { display: flex; flex-direction: column; gap: 10px; }
.k-head { display: flex; flex-direction: column; gap: 2px; }
.k-head b { font-size: 15px; font-weight: 600; }
.k-head .muted { font-size: 13px; }
.states { border: 1px solid var(--line); border-radius: var(--radius-lg); display: grid; gap: 8px; grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 18px 10px 12px; }
figure { align-items: center; display: flex; flex-direction: column; gap: 10px; margin: 0; }
.btn { border-radius: var(--site-radius); font-family: var(--site-body-font); font-size: 14px; font-weight: 700; padding: 10px 16px; text-transform: var(--site-button-case, none); white-space: nowrap; }
figcaption { font-size: 12px; opacity: .85; }
.groups { display: grid; gap: 10px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
.group { border: 0; display: flex; flex-direction: column; gap: 8px; margin: 0; min-width: 0; padding: 0; }
legend { display: flex; flex-direction: column; font-size: 13px; font-weight: 600; gap: 2px; margin-bottom: 6px; padding: 0; }
.ratio { color: var(--text-body); font-size: 12px; font-weight: 500; }
.ratio.low { color: #a3261b; }
.row { align-items: center; display: flex; flex-wrap: wrap; gap: 6px 8px; }
.swatch { border-radius: 8px; box-shadow: inset 0 0 0 1px rgb(0 0 0 / 15%); cursor: pointer; flex: none; height: 28px; overflow: hidden; position: relative; width: 28px; }
.swatch input { cursor: pointer; inset: 0; opacity: 0; position: absolute; }
.r-label { flex: 1; font-size: 13px; min-width: 70px; }
.hex { border: 1.5px solid var(--line); border-radius: var(--radius); color: var(--text-body); font-family: ui-monospace, monospace; font-size: 12px; height: 30px; padding: 0 6px; width: 80px; }
.hex:focus { border-color: var(--quarry); outline: none; }
.auto { flex-basis: 100%; font-size: 12px; padding-left: 36px; }
button.auto { background: none; border: 0; color: var(--quarry); cursor: pointer; font-family: inherit; text-align: left; text-decoration: underline; }
.reset-all { align-self: flex-start; background: none; border: 0; color: var(--quarry); cursor: pointer; font-family: inherit; font-size: 13px; padding: 0; text-decoration: underline; }
@media (max-width: 560px) { .groups { grid-template-columns: minmax(0, 1fr); } }
</style>
