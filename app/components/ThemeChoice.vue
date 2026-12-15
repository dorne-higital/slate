<script setup lang="ts">
// One simple choice on the Theme screen: a label, a row of buttons (one pressed) and optional help.
defineProps<{ choice: { key: string, label: string, help?: string, options: readonly (readonly [string, string])[] }, value: string }>()
const emit = defineEmits<{ pick: [value: string] }>()
</script>

<template>
    <div class="field">
        <span class="lb">{{ choice.label }}</span>
        <div class="seg" role="group" :aria-label="choice.label">
            <button v-for="[v, label] in choice.options" :key="v" type="button" :class="{ on: value === v }" :aria-pressed="value === v" @click="emit('pick', v)">{{ label }}</button>
        </div>
        <span v-if="choice.help" class="help">{{ choice.help }}</span>
    </div>
</template>

<style scoped>
.lb { font-size: 14px; font-weight: 600; }
.seg { align-self: flex-start; background: var(--mist); border-radius: var(--radius-lg); display: inline-flex; flex-wrap: wrap; gap: 2px; padding: 3px; }
.seg button { background: transparent; border: 0; border-radius: var(--radius); color: var(--text-body); cursor: pointer; font-family: inherit; font-size: 14px; font-weight: 600; height: 34px; padding: 0 12px; }
.seg button.on { background: var(--white); box-shadow: 0 1px 2px rgb(46 52 69 / 15%); color: var(--quarry); }
</style>
