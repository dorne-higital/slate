<script setup lang="ts">
// "More like this" at the bottom of a project page (Layout › Project pages): three other projects,
// the same category first, then in the projects' own order. Never the page you're on.
const props = defineProps<{ path: string, category?: string }>()
const projects = inject<Ref<ProjectCard[]>>('siteProjects', ref([]))
const more = computed(() => moreProjects(props.path, props.category, projects.value))
const all = computed(() => props.path.slice(0, props.path.lastIndexOf('/')) || PROJECTS_PATH)
</script>

<template>
    <section v-if="more.length" class="blk pm">
        <div class="blk-inner">
            <div class="top">
                <h2>More like this</h2>
                <a :href="all" class="blk-btn outline">All work →</a>
            </div>
            <ul class="grid">
                <li v-for="p in more" :key="p.path">
                    <a :href="p.path" class="card">
                        <span class="pic">
                            <img v-if="p.cover" :src="p.cover" :alt="p.coverAlt" loading="lazy">
                        </span>
                        <span class="words">
                            <b>{{ p.title }}</b>
                            <span v-if="p.category" class="blk-chip chip" :class="categoryTint(p.category, projects)">{{ p.category }}</span>
                        </span>
                    </a>
                </li>
            </ul>
        </div>
    </section>
</template>

<style scoped>
.top { align-items: center; display: flex; flex-wrap: wrap; gap: 16px; justify-content: space-between; margin-bottom: 24px; }
h2 { color: var(--site-heading); font-family: var(--site-heading-font); font-size: clamp(28px, 3.4vw, 40px); font-weight: var(--site-heading-weight, 800); letter-spacing: var(--site-heading-tracking, -.02em); line-height: var(--site-h2-leading, 1.1); margin: 0; }
.grid { display: grid; gap: 20px; grid-template-columns: repeat(3, minmax(0, 1fr)); list-style: none; margin: 0; padding: 0; }
.card { background: var(--site-bg); border: var(--site-card-border, 1.5px solid color-mix(in srgb, currentcolor 10%, transparent)); border-radius: calc(var(--site-card-radius) + 6px); box-shadow: var(--site-card-ring, none); color: var(--site-heading); display: flex; flex-direction: column; height: 100%; overflow: hidden; text-decoration: none; transition: transform .2s; }
.card:hover { transform: var(--site-hover-move, translateY(-3px)); }
.card:focus-visible { outline: 2px solid var(--site-primary); outline-offset: 3px; }
.pic { aspect-ratio: 16 / 10; background: var(--site-surface); border-radius: var(--site-card-radius); display: block; margin: 8px 8px 0; overflow: hidden; }
.pic img { display: block; height: 100%; object-fit: cover; width: 100%; }
.words { align-items: flex-start; display: flex; flex-direction: column; gap: 8px; padding: 14px 16px 16px; }
.words b { font-size: 18px; }
.chip { font-size: 12px; padding: 2px 10px; }
@media (max-width: 800px) { .grid { grid-template-columns: minmax(0, 1fr); } .pic { aspect-ratio: 16 / 7; } }
@media (prefers-reduced-motion: reduce) { .card { transition: none; } .card:hover { transform: none; } }
</style>
