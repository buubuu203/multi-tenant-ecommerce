import vnAddress from '../../public/vn-address.json';

const wardsByProvince = new Map<string, Set<string>>(
  vnAddress.map(({ province, wards }) => [province, new Set(wards)]),
);

export function validateVnShippingLocation(
  city: string,
  ward: string,
): 'cityRequired' | 'wardRequired' | null {
  const wards = wardsByProvince.get(city);
  if (!wards) return 'cityRequired';
  if (!wards.has(ward)) return 'wardRequired';
  return null;
}
