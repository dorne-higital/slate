// Errors thrown by scripts that aren't the site's: in-app browsers (Facebook and Instagram on Android inject "iabjs://"
// scripts that fail when the page closes) and browser extensions. Nothing to fix on our side, so they aren't reported.
const FOREIGN_SOURCE = /(iabjs|chrome-extension|moz-extension|safari-(web-)?extension|webkit-masked-url):\/\//i
const FOREIGN_MESSAGE = /Java object is gone/i

export function isForeignError(message: string, stack: string): boolean {
    return FOREIGN_SOURCE.test(stack) || FOREIGN_MESSAGE.test(message)
}
