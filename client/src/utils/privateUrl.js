// Query strings on this site can hold ticket codes, password reset tokens, admin invites and
// email addresses. Drop them before an address goes to an outside service.
export const withoutQuery = (url) => (typeof url === 'string' ? url.split(/[?#]/)[0] : url);
