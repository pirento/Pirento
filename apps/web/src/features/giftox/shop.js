// Giftox's public shop facts: each box's stock (null: not counted, never sells out), the items for a box of your own,
// the bulk tiers and the packing fee. Read once per page; a failure just shows nothing as sold out.
import {useApi} from '../../lib/api/useApi';

export function useGiftShop(on = true) {
  const shop = useApi(on ? '/orders/giftox/shop' : null);
  return shop.data ?? {stock: {}, items: [], bulkTiers: [], customFee: 0};
}

/** What is left of a box or item: null when not counted. */
export const leftOf = (shop, slug) => shop.stock?.[slug] ?? null;
