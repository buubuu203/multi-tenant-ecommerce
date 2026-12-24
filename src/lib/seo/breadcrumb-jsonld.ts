type Crumb = { name: string; url?: string };

export function buildBreadcrumbJsonLd(origin: string, items: Crumb[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      ...(item.url ? { item: `${origin}${item.url}` } : {}),
    })),
  };
}
