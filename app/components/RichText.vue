<script lang="ts">
// Formatted text from a block field or blog post (shared/utils/richText), built as elements and text: never as HTML.
// No wrapper: the paragraphs, headings and lists sit straight in the block's own layout, and a class given to
// <RichText> goes on each paragraph and list. "## " headings show as h3 (the block's own heading is the h2), "### " as h4;
// in a blog post (top 2) as h2 and h3.
import { Fragment, h, type PropType, type VNodeChild } from 'vue'
import type { RichInline } from '#shared/utils/richText'

function inline(c: RichInline[]): VNodeChild[] {
    return c.map((p) => {
        if (p.t === 'text') return p.v
        if (p.t === 'br') return h('br')
        if (p.t === 'b') return h('strong', inline(p.c))
        if (p.t === 'i') return h('em', inline(p.c))
        // Highlighted words: a marker swipe when the theme has the highlighter on, else shown as typed (blocks.css .hl)
        if (p.t === 'mark') return h('mark', { class: 'hl' }, inline(p.c))
        return h('a', { href: p.href, class: 'rich-a', ...(/^https?:\/\//.test(p.href) ? { rel: 'noopener' } : {}) }, inline(p.c))
    })
}

export default defineComponent({
    inheritAttrs: false,
    props: {
        text: { type: String as PropType<string | null | undefined>, default: '' },
        /** False: paragraphs, bold, italics and links only (short descriptions) */
        full: { type: Boolean, default: true },
        /** What each paragraph is: 'p', or 'span' inside places that can't hold paragraphs */
        as: { type: String, default: 'p' },
        /** The level a "## " heading shows at: 3 in blocks (under the block's h2), 2 in a blog post */
        top: { type: Number as PropType<2 | 3>, default: 3 }
    },
    setup(props, { attrs }) {
        const blocks = computed(() => parseRich(props.text, props.full))
        return () => h(Fragment, blocks.value.map((b) => {
            if (b.kind === 'p') return h(props.as, { ...attrs, class: [attrs.class, 'rich-p'] }, inline(b.c))
            if (b.kind === 'h') {
                const level = props.top + (b.level === 3 ? 1 : 0)
                return h(`h${level}`, { class: props.top === 3 ? (b.level === 3 ? 'blk-h4' : 'blk-h3') : undefined }, inline(b.c))
            }
            return h(b.kind, { ...attrs, class: [attrs.class, 'rich-list'] }, b.items.map(item => h('li', inline(item))))
        }))
    }
})
</script>
