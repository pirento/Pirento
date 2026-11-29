// The class list of a round filter or tab chip: dark when chosen, outlined otherwise. One place, so every chip row
// on the site looks the same.
export const chip = (on) =>
  `rounded-full border px-4 py-2 text-sm ${on ? 'border-ink bg-ink text-paper' : 'border-rule hover:border-ink'}`;
