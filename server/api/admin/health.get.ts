/** Admin's health line: deploy, payments, database, email, errors, backups and domains. Platform admins only; ?fresh=1 checks again */
export default defineEventHandler(async (event) => {
    const user = await requireUser(event)
    requirePlatformAdmin(user)
    const checks = await adminHealth(getQuery(event).fresh === '1')
    return { checks, level: worstLevel(checks), checkedAt: new Date().toISOString() }
})
