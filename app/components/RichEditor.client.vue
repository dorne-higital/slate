<script setup lang="ts">
// A formatted-text box: headings, lists, bold, italics, highlights and links, typed straight in. Stores the simple text format
// in shared/utils/richText (what pages render), so old plain text opens as it was. `full` false: bold, italics and
// links only (short descriptions, quotes).
import { EditorContent, Mark, useEditor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'

const props = withDefaults(defineProps<{ modelValue: string, full?: boolean, label: string, id?: string, minHeight?: number }>(), { full: true, id: undefined, minHeight: 96 })
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

// Highlighted words (stored as ==words==). They only show on the site when Theme › Highlighter is on.
const Highlight = Mark.create({
    name: 'highlight',
    parseHTML: () => [{ tag: 'mark' }],
    renderHTML: () => ['mark', { class: 'rte-mark' }, 0]
})

let last = props.modelValue ?? ''
const editor = useEditor({
    content: richToDoc(last, props.full),
    extensions: [StarterKit.configure({
        heading: props.full ? { levels: [2, 3] } : false,
        bulletList: props.full ? {} : false,
        orderedList: props.full ? {} : false,
        listItem: props.full ? {} : false,
        listKeymap: props.full ? {} : false,
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        underline: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https', isAllowedUri: url => !!safeUrl(url) }
    }), Highlight],
    editorProps: { attributes: { 'class': 'rte-body', 'role': 'textbox', 'aria-multiline': 'true', 'aria-label': props.label, ...(props.id ? { id: props.id } : {}) } },
    onUpdate: ({ editor: e }) => {
        last = docToRich(e.getJSON() as DocNode)
        emit('update:modelValue', last)
    }
})

// Changed from outside (another block picked, undo in the page editor): show the new text
watch(() => props.modelValue, (v) => {
    if ((v ?? '') === last || !editor.value) return
    last = v ?? ''
    editor.value.commands.setContent(richToDoc(last, props.full), { emitUpdate: false })
})
onBeforeUnmount(() => editor.value?.destroy())

const linkOpen = ref(false)
const linkUrl = ref('')
const linkInput = ref<HTMLInputElement | null>(null)
function startLink() {
    linkUrl.value = String(editor.value?.getAttributes('link').href ?? '')
    linkOpen.value = true
    nextTick(() => linkInput.value?.focus())
}
function saveLink() {
    const url = safeUrl(linkUrl.value.trim())
    const chain = editor.value?.chain().focus().extendMarkRange('link')
    if (url) chain?.setLink({ href: url }).run()
    else chain?.unsetLink().run()
    linkOpen.value = false
}
function removeLink() {
    editor.value?.chain().focus().extendMarkRange('link').unsetLink().run()
    linkOpen.value = false
}

const is = (name: string, attrs?: Record<string, unknown>) => !!editor.value?.isActive(name, attrs)
const run = (fn: (c: ReturnType<NonNullable<typeof editor.value>['chain']>) => { run: () => boolean }) => {
    if (editor.value) fn(editor.value.chain().focus()).run()
}
</script>

<template>
    <div class="rte" :style="{ '--rte-min': `${minHeight}px` }">
        <!-- mousedown.prevent: clicking a button keeps the cursor in the text, so typing carries on there -->
        <div class="rte-bar" role="toolbar" :aria-label="`Formatting for ${label}`" @mousedown.prevent>
            <template v-if="full">
                <button type="button" class="rb" :class="{ on: is('heading', { level: 2 }) }" :aria-pressed="is('heading', { level: 2 })" title="Heading" aria-label="Heading" @click="run(c => c.toggleHeading({ level: 2 }))">H</button>
                <button type="button" class="rb small" :class="{ on: is('heading', { level: 3 }) }" :aria-pressed="is('heading', { level: 3 })" title="Small heading" aria-label="Small heading" @click="run(c => c.toggleHeading({ level: 3 }))">H</button>
                <span class="sep" aria-hidden="true" />
            </template>
            <button type="button" class="rb" :class="{ on: is('bold') }" :aria-pressed="is('bold')" title="Bold" aria-label="Bold" @click="run(c => c.toggleBold())"><b>B</b></button>
            <button type="button" class="rb" :class="{ on: is('italic') }" :aria-pressed="is('italic')" title="Italics" aria-label="Italics" @click="run(c => c.toggleItalic())"><i>I</i></button>
            <button type="button" class="rb mk" :class="{ on: is('highlight') }" :aria-pressed="is('highlight')" title="Highlight (shows when Theme › Highlighter is on)" aria-label="Highlight" @click="run(c => c.toggleMark('highlight'))"><span>H</span></button>
            <button type="button" class="rb" :class="{ on: is('link') }" :aria-pressed="is('link')" title="Link" @click="startLink">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></svg>
                <span class="sr-only">Link</span>
            </button>
            <template v-if="full">
                <span class="sep" aria-hidden="true" />
                <button type="button" class="rb" :class="{ on: is('bulletList') }" :aria-pressed="is('bulletList')" title="Bullet list" @click="run(c => c.toggleBulletList())">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4" cy="6" r="1" fill="currentColor" /><circle cx="4" cy="12" r="1" fill="currentColor" /><circle cx="4" cy="18" r="1" fill="currentColor" /></svg>
                    <span class="sr-only">Bullet list</span>
                </button>
                <button type="button" class="rb" :class="{ on: is('orderedList') }" :aria-pressed="is('orderedList')" title="Numbered list" @click="run(c => c.toggleOrderedList())">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 6h10M10 12h10M10 18h10" /><path d="M4 5h1v4M4 9h2" stroke-width="1.6" /><path d="M4 14.5a1 1 0 0 1 2 .3L4 18h2" stroke-width="1.6" /></svg>
                    <span class="sr-only">Numbered list</span>
                </button>
            </template>
        </div>
        <form v-if="linkOpen" class="rte-link" @submit.prevent="saveLink">
            <input ref="linkInput" v-model="linkUrl" class="inp" type="text" placeholder="/contact or https://…" aria-label="Link goes to" @keydown.esc.prevent="linkOpen = false">
            <button class="btn btn-sm" type="submit">Save</button>
            <button v-if="is('link')" class="btn btn-plain btn-sm" type="button" @click="removeLink">Remove</button>
            <button class="btn btn-plain btn-sm" type="button" @click="linkOpen = false">Cancel</button>
        </form>
        <EditorContent :editor="editor" />
    </div>
</template>

<style scoped>
.rte { background: var(--white); border: 1px solid var(--line); border-radius: var(--radius); }
.rte:focus-within { border-color: var(--quarry); box-shadow: 0 0 0 3px var(--lichen-focus); }
.rte-bar { align-items: center; border-bottom: 1px solid var(--line-soft); display: flex; flex-wrap: wrap; gap: 2px; padding: 4px; }
.rb { align-items: center; background: transparent; border: 0; border-radius: 6px; color: var(--quarry); cursor: pointer; display: inline-flex; font: inherit; font-size: 15px; font-weight: 700; height: 30px; justify-content: center; min-width: 30px; padding: 0 6px; }
.rb.small { font-size: 12px; }
/* Highlight button and highlighted words in the box: a yellow marker look, whatever the site's colours */
.rb.mk span { background: linear-gradient(100deg, transparent 0 8%, #FFE066 8% 92%, transparent 92%) 0 70% / 100% 70% no-repeat; padding: 0 3px; }
.rte :deep(.rte-mark) { background: #FFE066; border-radius: 2px; color: inherit; padding: 0 1px; }
.rb:hover { background: var(--mist); }
.rb.on { background: var(--mist); box-shadow: inset 0 0 0 1px var(--line); }
.sep { background: var(--line-soft); height: 18px; margin: 0 4px; width: 1px; }
.rte-link { align-items: center; border-bottom: 1px solid var(--line-soft); display: flex; flex-wrap: wrap; gap: 6px; padding: 6px; }
.rte-link .inp { flex: 1 1 160px; font-size: 14px; height: 34px; }
.sr-only { clip: rect(0 0 0 0); height: 1px; overflow: hidden; position: absolute; white-space: nowrap; width: 1px; }
:deep(.rte-body) { font-size: 15px; line-height: 1.55; max-height: 420px; min-height: var(--rte-min); outline: none; overflow-y: auto; padding: 10px 12px; }
:deep(.rte-body > *) { margin: 0; }
:deep(.rte-body > * + *) { margin-top: .7em; }
:deep(.rte-body h2) { font-size: 18px; line-height: 1.3; }
:deep(.rte-body h3) { font-size: 16px; line-height: 1.3; }
:deep(.rte-body ul), :deep(.rte-body ol) { padding-left: 22px; }
:deep(.rte-body li p) { margin: 0; }
:deep(.rte-body a) { color: inherit; text-decoration: underline; }
</style>
