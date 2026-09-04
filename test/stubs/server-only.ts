/**
 * A stand-in for the `server-only` package, for the test runner.
 *
 * That package exists to break the *build* when a server module is imported
 * from a client component — it does it by having no browser export, so bundling
 * it into client code fails. It has no runtime behaviour at all.
 *
 * Vitest is neither a build nor a browser, so the import simply fails to
 * resolve, and modules that correctly declare themselves server-only become
 * untestable — which is precisely backwards. Aliased to this, they are
 * testable, and the real guarantee is untouched: `next build` still resolves
 * the real package and still fails if one of them reaches the client.
 */
export {};
