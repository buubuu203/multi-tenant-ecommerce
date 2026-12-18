function normalizeAddressSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function filterAddressOptions(options: readonly string[], query: string): string[] {
  const normalizedQuery = normalizeAddressSearch(query);
  return options.filter((option) => normalizeAddressSearch(option).includes(normalizedQuery));
}
