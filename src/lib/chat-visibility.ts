const DENSE = [/^\/standings$/, /^\/stats$/, /^\/auction$/, /^\/seasons\/[^/]+\/(standings|stats)$/];
/** Pages whose tables the floating chat button would cover on a phone. */
export const chatLauncherHidden = (pathname: string) => DENSE.some((r) => r.test(pathname));
