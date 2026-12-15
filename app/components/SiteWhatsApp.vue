<script setup lang="ts">
// A floating "Message us" button that opens a WhatsApp chat with the site's number.
const props = defineProps<{ number: string, name: string }>()
const href = computed(() => `https://wa.me/${props.number}?text=${encodeURIComponent(`Hi ${props.name}, `)}`)
</script>

<template>
    <a class="wa" :href="href" target="_blank" rel="noopener" :aria-label="`Message ${name} on WhatsApp`">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
        </svg>
        <span>Message us</span>
    </a>
</template>

<style scoped>
.wa {
    align-items: center;
    background: #25d366;
    border-radius: 999px;
    bottom: 20px;
    box-shadow: var(--site-card-ring, 0 6px 24px rgb(0 0 0 / 22%));
    color: #fff;
    display: inline-flex;
    font-family: var(--site-body-font);
    font-size: 15px;
    font-weight: 700;
    gap: 8px;
    padding: 12px 18px 12px 14px;
    position: fixed;
    right: 20px;
    text-decoration: none;
    transition: transform .15s ease, box-shadow .15s ease;
    z-index: 40;
}
.wa:hover { box-shadow: var(--site-card-ring, 0 10px 30px rgb(0 0 0 / 28%)); filter: var(--site-hover-filter, none); transform: var(--site-hover-move, translateY(-2px)); }
.wa:focus-visible { outline: 3px solid #128c7e; outline-offset: 3px; }
@media (max-width: 560px) {
    .wa { bottom: 16px; padding: 14px; right: 16px; }
    .wa span { display: none; }
}
@media (prefers-reduced-motion: reduce) { .wa { transition: none; } .wa:hover { transform: none; } }
</style>
