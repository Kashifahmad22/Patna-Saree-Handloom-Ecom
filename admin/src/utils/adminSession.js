export const TOKEN_KEY = 'token'
export const REMEMBER_KEY = 'adminToken'

const safely = action => {
    try {
        return action()
    } catch {
        return undefined
    }
}

// A token left under the old localStorage name by an early build is deleted, never adopted.
export const readAdminToken = (session = window.sessionStorage, local = window.localStorage) => {
    safely(() => local.removeItem(TOKEN_KEY))
    return safely(() => session.getItem(TOKEN_KEY)) || safely(() => local.getItem(REMEMBER_KEY)) || ''
}

// Kept after the app is closed only when the owner chose to stay signed in. An empty token signs out everywhere here.
export const writeAdminToken = (token, remember = false, session = window.sessionStorage, local = window.localStorage) => {
    safely(() => (token ? session.setItem(TOKEN_KEY, token) : session.removeItem(TOKEN_KEY)))
    safely(() => (token && remember ? local.setItem(REMEMBER_KEY, token) : local.removeItem(REMEMBER_KEY)))
}

export const shouldEndSession = error =>
    error?.response?.status === 401 && Boolean(error?.config?.headers?.token)
