<script setup lang="ts">
import type { Component } from 'vue'
import BlockBeforeAfter from './blocks/BlockBeforeAfter.vue'
import BlockBooking from './blocks/BlockBooking.vue'
import BlockMap from './blocks/BlockMap.vue'
import BlockButtonRow from './blocks/BlockButtonRow.vue'
import BlockCarousel from './blocks/BlockCarousel.vue'
import BlockAppCards from './blocks/BlockAppCards.vue'
import BlockAppSpotlight from './blocks/BlockAppSpotlight.vue'
import BlockReviewWall from './blocks/BlockReviewWall.vue'
import BlockReviewSpotlight from './blocks/BlockReviewSpotlight.vue'
import BlockFeatureGrid from './blocks/BlockFeatureGrid.vue'
import BlockFeatureRows from './blocks/BlockFeatureRows.vue'
import BlockShowcase from './blocks/BlockShowcase.vue'
import BlockShowcaseCta from './blocks/BlockShowcaseCta.vue'
import BlockContact from './blocks/BlockContact.vue'
import BlockCta from './blocks/BlockCta.vue'
import BlockDetails from './blocks/BlockDetails.vue'
import BlockFaq from './blocks/BlockFaq.vue'
import BlockTabs from './blocks/BlockTabs.vue'
import BlockDownloads from './blocks/BlockDownloads.vue'
import BlockForm from './blocks/BlockForm.vue'
import BlockGallery from './blocks/BlockGallery.vue'
import BlockPictureLinks from './blocks/BlockPictureLinks.vue'
import BlockSocials from './blocks/BlockSocials.vue'
import BlockHero from './blocks/BlockHero.vue'
import BlockImage from './blocks/BlockImage.vue'
import BlockImageText from './blocks/BlockImageText.vue'
import BlockLatestPosts from './blocks/BlockLatestPosts.vue'
import BlockLogos from './blocks/BlockLogos.vue'
import BlockTrust from './blocks/BlockTrust.vue'
import BlockMarquee from './blocks/BlockMarquee.vue'
import BlockProjects from './blocks/BlockProjects.vue'
import BlockEventHeader from './blocks/BlockEventHeader.vue'
import BlockEventList from './blocks/BlockEventList.vue'
import BlockEventCards from './blocks/BlockEventCards.vue'
import BlockEventFeatured from './blocks/BlockEventFeatured.vue'
import BlockEventCalendar from './blocks/BlockEventCalendar.vue'
import BlockEventTimetable from './blocks/BlockEventTimetable.vue'
import BlockPortfolio from './blocks/BlockPortfolio.vue'
import BlockFoodMenu from './blocks/BlockFoodMenu.vue'
import BlockHoursMap from './blocks/BlockHoursMap.vue'
import BlockQuote from './blocks/BlockQuote.vue'
import BlockReviews from './blocks/BlockReviews.vue'
import BlockServices from './blocks/BlockServices.vue'
import BlockStats from './blocks/BlockStats.vue'
import BlockSteps from './blocks/BlockSteps.vue'
import BlockTeam from './blocks/BlockTeam.vue'
import BlockText from './blocks/BlockText.vue'
import BlockTimeline from './blocks/BlockTimeline.vue'
import BlockVideo from './blocks/BlockVideo.vue'

const props = defineProps<{ block: Block }>()

// Block type → component. Used by the public site, the editor canvas and the Blocks gallery, so they always match.
// Add new types here and in shared/utils/blockTypes.ts.
const registry: Record<string, Component> = {
    hero: BlockHero,
    cta: BlockCta,
    marquee: BlockMarquee,
    showcase: BlockShowcase,
    buttonRow: BlockButtonRow,
    carousel: BlockCarousel,
    featureRows: BlockFeatureRows,
    featureGrid: BlockFeatureGrid,
    appCards: BlockAppCards,
    appSpotlight: BlockAppSpotlight,
    reviewWall: BlockReviewWall,
    reviewSpotlight: BlockReviewSpotlight,
    showcaseCta: BlockShowcaseCta,
    text: BlockText,
    imageText: BlockImageText,
    quote: BlockQuote,
    details: BlockDetails,
    projects: BlockProjects,
    eventHeader: BlockEventHeader,
    eventList: BlockEventList,
    eventCards: BlockEventCards,
    eventFeatured: BlockEventFeatured,
    eventCalendar: BlockEventCalendar,
    eventTimetable: BlockEventTimetable,
    portfolio: BlockPortfolio,
    foodMenu: BlockFoodMenu,
    gallery: BlockGallery,
    pictureLinks: BlockPictureLinks,
    socials: BlockSocials,
    beforeAfter: BlockBeforeAfter,
    services: BlockServices,
    steps: BlockSteps,
    stats: BlockStats,
    logos: BlockLogos,
    trust: BlockTrust,
    timeline: BlockTimeline,
    reviews: BlockReviews,
    team: BlockTeam,
    faq: BlockFaq,
    tabs: BlockTabs,
    downloads: BlockDownloads,
    video: BlockVideo,
    image: BlockImage,
    form: BlockForm,
    contact: BlockContact,
    hoursMap: BlockHoursMap,
    booking: BlockBooking,
    map: BlockMap,
    latestPosts: BlockLatestPosts
}

const preview = inject<boolean>('blockPreview', false)
const p = computed(() => props.block.props as Record<string, string | undefined>)
const classes = computed(() => [
    p.value.sectionBg ? `bg-${p.value.sectionBg}` : '',
    p.value.sectionSpace ? `space-${p.value.sectionSpace}` : '',
    p.value.sectionMark ? `mark-${p.value.sectionMark}` : ''
])

// Fade-in: only for sections that start below the fold, only on the live site, never with reduced motion
const el = ref<HTMLElement | null>(null)
const reveal = ref<'' | 'reveal-wait' | 'reveal-in'>('')
onMounted(() => {
    if (preview || p.value.sectionReveal !== 'fade' || !el.value || !('IntersectionObserver' in window)) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (el.value.getBoundingClientRect().top < window.innerHeight * 0.9) return
    reveal.value = 'reveal-wait'
    const io = new IntersectionObserver((entries) => {
        if (entries.some(e => e.isIntersecting)) {
            reveal.value = 'reveal-in'
            io.disconnect()
        }
    }, { rootMargin: '0px 0px -10% 0px' })
    io.observe(el.value)
})
</script>

<template>
    <div v-if="registry[block.type]" :id="p.sectionAnchor || undefined" ref="el" class="sec" :class="[...classes, reveal]" :data-bg="p.sectionBg || undefined">
        <component :is="registry[block.type]" v-bind="block.props" />
    </div>
</template>
