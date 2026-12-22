<!-- slatecms.co.uk while it's enquiry-led: the guides, privacy and terms keep the landing page's small top bar and footer -->
<template>
    <div class="slim">
        <a href="#main" class="skip">Skip to content</a>
        <SlateBar><SlimBarLinks /></SlateBar>
        <main id="main">
            <slot />
        </main>
        <SlimFooter />
    </div>
</template>

<style scoped>
.slim { background: var(--paper); color: var(--text); display: flex; flex-direction: column; min-height: 100vh; }
main { flex: 1; }
.skip { background: var(--quarry); color: var(--white); left: 16px; padding: 10px 16px; position: absolute; top: -60px; z-index: 100; }
.skip:focus { top: 12px; }
</style>
