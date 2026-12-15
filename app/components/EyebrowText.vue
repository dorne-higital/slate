<script lang="ts">
// The words of a label above a heading. Normally they read exactly as typed; with Theme › Labels › Code style,
// CSS (blocks.css) wraps them as "[ Label ]", or "[ 01 ] — Label" when the label starts with a number.
import { Fragment, h, type PropType } from 'vue'

export default defineComponent({
    props: { text: { type: String as PropType<string | null | undefined>, default: '' } },
    setup(props) {
        return () => {
            const split = splitEyebrow(props.text)
            if (!split) return h('span', { class: 'eb-all' }, props.text ?? '')
            return h(Fragment, [h('span', { class: 'eb-n' }, split.num), h('span', { class: 'eb-sep' }, ' '), split.rest])
        }
    }
})
</script>
