// In-memory store for ephemeral search candidates so tapping a result opens its
// Detailed Price Report immediately without writing anything to MySQL.
const ephemeralItems = new Map();

export function cacheEphemeralSearchResults(items = []) {
  for (const item of items) {
    if (item?.externalKey) {
      ephemeralItems.set(item.externalKey, item);
    }
  }
}

export function getEphemeralSearchResult(externalKey) {
  if (!externalKey) return null;
  return ephemeralItems.get(String(externalKey)) ?? null;
}
