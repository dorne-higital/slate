/** Every 6 hours: page views waiting in storage go into the database together (server/utils/viewQueue.ts) */
export default defineTask({
    meta: { name: 'stats:flush-views', description: 'Save waiting page views' },
    async run() {
        return { result: await flushViews() }
    }
})
