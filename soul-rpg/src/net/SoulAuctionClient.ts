import type { GearItem } from '../shared/types';

export interface ClientAuctionListing {
  id: string;
  sellerId: string;
  sellerName: string;
  item: GearItem;
  startPrice: number;
  buyoutPrice: number;
  currentBid: number;
  highestBidderId: string | null;
  highestBidderName: string | null;
  createdAt: number;
  expiresAt: number;
}

const LOCAL_SELLER_KEY = 'soul_rpg_auction_seller_id';

export class SoulAuctionClient {
  public listings: ClientAuctionListing[] = [];
  public claimableGold = 0;
  public loading = false;
  public feedback = '';
  public sellerId: string;

  constructor() {
    let sid = '';
    try {
      sid = localStorage.getItem(LOCAL_SELLER_KEY) || '';
      if (!sid) {
        sid = `plr_${Math.random().toString(36).slice(2, 10)}`;
        localStorage.setItem(LOCAL_SELLER_KEY, sid);
      }
    } catch {
      sid = `plr_${Math.random().toString(36).slice(2, 10)}`;
    }
    this.sellerId = sid;
  }

  public syncSellerId(friendId?: string): void {
    if (friendId) this.sellerId = friendId;
  }

  private apiUrl(subPath: string): string {
    return `${window.location.origin}/api/soul-auction${subPath}`;
  }

  public async refresh(): Promise<void> {
    this.loading = true;
    try {
      const res = await fetch(this.apiUrl(`/listings?sellerId=${encodeURIComponent(this.sellerId)}`));
      if (res.ok) {
        const data = (await res.json()) as { listings?: ClientAuctionListing[]; claimableGold?: number };
        this.listings = Array.isArray(data.listings) ? data.listings : [];
        this.claimableGold = Number(data.claimableGold || 0);
      }
    } catch {
      // keep previous list if offline
    } finally {
      this.loading = false;
    }
  }

  public async listItem(
    sellerName: string,
    item: GearItem,
    startPrice: number,
    buyoutPrice: number
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch(this.apiUrl('/list'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sellerId: this.sellerId,
          sellerName,
          item,
          startPrice,
          buyoutPrice,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!data.ok) return { ok: false, error: data.error || '上架失敗' };
      await this.refresh();
      return { ok: true };
    } catch {
      return { ok: false, error: '無法連線到拍賣伺服器' };
    }
  }

  public async placeBid(
    listingId: string,
    bidderName: string,
    amount: number
  ): Promise<{ ok: boolean; instantBuyout?: boolean; item?: GearItem; error?: string }> {
    try {
      const res = await fetch(this.apiUrl('/bid'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId,
          bidderId: this.sellerId,
          bidderName,
          amount,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        instantBuyout?: boolean;
        listing?: ClientAuctionListing;
        error?: string;
      };
      if (!data.ok) return { ok: false, error: data.error || '競標失敗' };
      await this.refresh();
      return { ok: true, instantBuyout: data.instantBuyout, item: data.listing?.item };
    } catch {
      return { ok: false, error: '無法連線到拍賣伺服器' };
    }
  }

  public async buyout(listingId: string): Promise<{ ok: boolean; item?: GearItem; price?: number; error?: string }> {
    try {
      const res = await fetch(this.apiUrl('/buyout'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId,
          buyerId: this.sellerId,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; item?: GearItem; price?: number; error?: string };
      if (!data.ok) return { ok: false, error: data.error || '購買失敗' };
      await this.refresh();
      return { ok: true, item: data.item, price: data.price };
    } catch {
      return { ok: false, error: '無法連線到拍賣伺服器' };
    }
  }

  public async cancelListing(listingId: string): Promise<{ ok: boolean; item?: GearItem; error?: string }> {
    try {
      const res = await fetch(this.apiUrl('/cancel'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId,
          sellerId: this.sellerId,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; item?: GearItem; error?: string };
      if (!data.ok) return { ok: false, error: data.error || '下架失敗' };
      await this.refresh();
      return { ok: true, item: data.item };
    } catch {
      return { ok: false, error: '無法連線到拍賣伺服器' };
    }
  }

  public async claimEarnings(): Promise<{ ok: boolean; gold: number }> {
    try {
      const res = await fetch(this.apiUrl('/claim'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sellerId: this.sellerId }),
      });
      const data = (await res.json()) as { ok?: boolean; gold?: number };
      this.claimableGold = 0;
      return { ok: Boolean(data.ok), gold: Number(data.gold || 0) };
    } catch {
      return { ok: false, gold: 0 };
    }
  }
}
