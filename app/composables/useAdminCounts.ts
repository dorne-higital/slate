// What's waiting on Slate, for the admin menu's badges and Today's "Needs you". Fetched in the browser after the page
// shows, once per page load; the header and Today share these by key
export function useAdminCounts() {
    const opts = { server: false, lazy: true } as const
    const { data: support } = useAsyncData('admin-support-waiting', () => $fetch<unknown[]>('/api/admin/support', { query: { status: 'open' } }).then(r => r.length).catch(() => 0), opts)
    const { data: applications } = useAsyncData('admin-applications-new', () => $fetch<{ status: string }[]>('/api/admin/applications').then(r => r.filter(a => a.status === 'new').length).catch(() => 0), opts)
    const { data: reviews } = useAsyncData('admin-reviews-new', () => $fetch<{ status: string, changed: boolean }[]>('/api/admin/reviews').then(r => r.filter(x => x.status === 'new' || x.changed).length).catch(() => 0), opts)
    const { data: errors } = useAsyncData('admin-error-count', () => $fetch<{ n: number }>('/api/admin/errors/count').then(r => r.n).catch(() => 0), opts)
    return computed<Record<'applications' | 'support' | 'reviews' | 'errors', number>>(() => ({
        applications: applications.value ?? 0,
        support: support.value ?? 0,
        reviews: reviews.value ?? 0,
        errors: errors.value ?? 0
    }))
}
