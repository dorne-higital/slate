declare module '#slate-local-db' {
    export const localDb: null | (<S extends Record<string, unknown>>(schema: S) => unknown)
}
