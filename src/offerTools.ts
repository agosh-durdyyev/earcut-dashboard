export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export function budgetError(value: string) {
  if (!value) return '';
  return /^\d+(?:\.\d{1,2})?$/.test(value) && Number(value) > 0 && Number(value) <= 10_000_000
    ? '' : 'Enter a positive budget, with up to two decimal places (maximum 10,000,000).';
}
export function deadlineError(value: string, current = today()) {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && value >= current
    ? '' : 'Choose today or a future date.';
}
type SearchableOffer = { status: string; deal: { brand: string; product: string; brief: string }; acceptedName: string | null; targetName: string | null; applications: { artistName: string; status: string }[] };
export function filterBrandOffers<T extends SearchableOffer>(offers: T[], query: string, status: string): T[] {
  const needle = query.trim().toLocaleLowerCase();
  return offers.filter((o) => (status === 'all' || (status === 'review' ? o.status === 'open' && o.applications.some((a) => a.status === 'pending') : o.status === status))
    && [o.deal.brand, o.deal.product, o.deal.brief, o.acceptedName, o.targetName, ...o.applications.map((a) => a.artistName)].join(' ').toLocaleLowerCase().includes(needle));
}
