<script setup lang="ts">
// The Event header as a block, so it can be clicked in the editor and given its own style, background and details.
// It shows the event of the page it's on; anywhere else (the Blocks gallery) it shows a sample.
defineProps<{
    style?: string, factsLayout?: string, showCategory?: string, showSummary?: string, showWhen?: string, showNext?: string,
    showWhere?: string, showPrice?: string, showWho?: string, showPlaces?: string, showBack?: string, buttonLabel?: string
}>()
const event = inject<Ref<EventPageInfo | null>>('siteEvent', ref(null))
const title = inject<Ref<string>>('sitePageTitle', ref(''))
const preview = inject<boolean>('blockPreview', false)
const sample = computed<EventPageInfo>(() => {
    const day = addDays(ukNow().slice(0, 10), 3)
    return {
        meta: { ...blankEventMeta('repeat', day), category: 'Classes', summary: 'A relaxed weekly session with music, toys and a cuppa for grown-ups.', place: 'Main hall', price: '£6', who: 'Under 5s', places: 12, repeat: { days: [weekdayOf(day)], times: [{ start: '09:30', end: '11:00' }], from: day, until: '', skip: [] } },
        upcoming: [{ key: `${day}T09:30`, date: day, start: '09:30', end: '11:00', left: 5 }]
    }
})
const info = computed(() => event.value ?? (preview ? sample.value : null))
</script>

<template>
    <EventHeader
        v-if="info" :title="event ? title : 'Toddler play'" :info="info" :variant="style" :facts-layout="factsLayout"
        :show-category="showCategory" :show-summary="showSummary" :show-when="showWhen" :show-next="showNext" :show-where="showWhere"
        :show-price="showPrice" :show-who="showWho" :show-places="showPlaces" :show-back="showBack" :button-label="buttonLabel"
    />
</template>
