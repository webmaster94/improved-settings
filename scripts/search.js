/** Literal, accent-insensitive search. All words must match, in any order. */
export function normalize(value) {
  return String(value ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase().trim();
}

export function terms(query) {
  return normalize(query).split(/\s+/u).filter(Boolean);
}

export function matches(text, query) {
  const haystack = normalize(text);
  return terms(query).every(word => haystack.includes(word));
}
