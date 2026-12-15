<script lang="ts">
// Plain text with ==highlighted words== (shared/utils/markText), built as text and <mark> elements, never as HTML.
// No wrapper, so it drops into a heading exactly where {{ heading }} was.
import { Fragment, h, type PropType } from 'vue'

export default defineComponent({
    props: { text: { type: String as PropType<string | null | undefined>, default: '' } },
    setup(props) {
        return () => h(Fragment, splitMarks(props.text).map(p => (p.mark ? h('mark', { class: 'hl' }, p.text) : p.text)))
    }
})
</script>
