/**
 * Pile approximative des pages visitées dans l'app (en mémoire, remise à zéro au rechargement).
 * Sert à savoir si `router.back()` reste dans l'app ou ferait sortir de l'app.
 */
const stack: string[] = [];

/** À appeler à chaque changement de page. Un retour vers l'avant-dernière page est traité comme un retour. */
export const trackNavigation = (pathname: string) => {
    if (stack.at(-1) === pathname) return;
    if (stack.at(-2) === pathname) stack.pop();
    else stack.push(pathname);
};

export const canGoBack = () => stack.length > 1;
