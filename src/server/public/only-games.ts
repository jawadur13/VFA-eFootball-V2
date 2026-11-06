/**
 * Only the matches that are played, not the ties above them.
 *
 * A two-legged tie is a row in `matches` too (0025): the pairing, with the
 * aggregate. The football is the two legs under it, so anything that counts
 * results, appearances, goals or fixtures must leave the tie rows out or count
 * the pairing as well as its legs. This is the one spelling of that filter.
 */
export function onlyGames<Q extends { eq: (column: never, value: never) => unknown }>(
  query: Q,
): Q {
  return query.eq("is_two_legged" as never, false as never) as Q;
}
