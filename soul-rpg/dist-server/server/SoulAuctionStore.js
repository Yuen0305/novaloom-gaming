import fs from 'node:fs';
import path from 'node:path';
/**
 * Persistent Server-Wide Online Player Auction House (`🏛️ 全服玩家拍賣行`):
 * Allows players to list cross-class Boss drops & D->S gear for Bidding or Instant Buyout,
 * and claim Gold earnings whenever other players purchase their items!
 */
export class SoulAuctionStore {
    filePath;
    state;
    persistHook = null;
    constructor(filePath) {
        this.filePath = filePath;
        this.state = {
            nextId: 1001,
            listings: [],
            claimableGold: {},
        };
        this.load();
    }
    setPersistHook(hook) {
        this.persistHook = hook;
    }
    exportState() {
        return this.state;
    }
    importState(parsed) {
        if (!parsed || typeof parsed !== 'object')
            return;
        this.state = {
            nextId: typeof parsed.nextId === 'number' ? parsed.nextId : 1001,
            listings: Array.isArray(parsed.listings) ? parsed.listings : [],
            claimableGold: parsed.claimableGold && typeof parsed.claimableGold === 'object' ? parsed.claimableGold : {},
        };
    }
    load() {
        try {
            if (fs.existsSync(this.filePath)) {
                const raw = fs.readFileSync(this.filePath, 'utf8');
                const parsed = JSON.parse(raw);
                this.importState(parsed);
            }
        }
        catch {
            // keep default empty state on corrupt file
        }
    }
    save() {
        try {
            fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
            fs.writeFileSync(this.filePath, JSON.stringify(this.state, null, 2), 'utf8');
        }
        catch {
            // ignore disk write error
        }
        if (this.persistHook) {
            try {
                this.persistHook(this.exportState());
            }
            catch {
                // ignore cloud hook trigger error
            }
        }
    }
    getListings(sellerId) {
        const now = Date.now();
        this.state.listings = this.state.listings.filter((l) => l.expiresAt > now);
        const claimable = sellerId ? this.state.claimableGold[sellerId] ?? 0 : 0;
        return {
            listings: [...this.state.listings].sort((a, b) => b.createdAt - a.createdAt),
            claimableGold: claimable,
        };
    }
    listItem(params) {
        if (!params.sellerId || !params.item || !params.item.id) {
            return { ok: false, error: '無效裝備資料！' };
        }
        const start = Math.max(20, Math.min(999999, Math.round(params.startPrice || 100)));
        const buyout = Math.max(start, Math.min(999999, Math.round(params.buyoutPrice || start)));
        const id = `auc_${this.state.nextId++}`;
        const now = Date.now();
        const listing = {
            id,
            sellerId: params.sellerId,
            sellerName: (params.sellerName || '冒險者').slice(0, 20),
            item: params.item,
            startPrice: start,
            buyoutPrice: buyout,
            currentBid: 0,
            highestBidderId: null,
            highestBidderName: null,
            createdAt: now,
            expiresAt: now + 72 * 3600 * 1000,
        };
        this.state.listings.push(listing);
        this.save();
        return { ok: true, listing };
    }
    placeBid(params) {
        const idx = this.state.listings.findIndex((l) => l.id === params.listingId);
        if (idx < 0)
            return { ok: false, error: '該拍賣品已被買走或下架！' };
        const l = this.state.listings[idx];
        if (l.sellerId === params.bidderId) {
            return { ok: false, error: '唔可以競標自己上架嘅裝備！' };
        }
        const minNext = l.currentBid > 0 ? l.currentBid + Math.max(20, Math.round(l.startPrice * 0.1)) : l.startPrice;
        const bidAmt = Math.round(params.amount);
        if (bidAmt < minNext) {
            return { ok: false, error: `出價最少需為 ${minNext}g！` };
        }
        // Refund previous highest bidder into claimableGold so nobody loses Gold!
        if (l.highestBidderId && l.currentBid > 0) {
            this.state.claimableGold[l.highestBidderId] =
                (this.state.claimableGold[l.highestBidderId] ?? 0) + l.currentBid;
        }
        if (bidAmt >= l.buyoutPrice) {
            this.state.listings.splice(idx, 1);
            this.state.claimableGold[l.sellerId] = (this.state.claimableGold[l.sellerId] ?? 0) + l.buyoutPrice;
            this.save();
            return { ok: true, listing: l, instantBuyout: true };
        }
        l.currentBid = bidAmt;
        l.highestBidderId = params.bidderId;
        l.highestBidderName = (params.bidderName || '冒險者').slice(0, 20);
        this.save();
        return { ok: true, listing: l, instantBuyout: false };
    }
    buyout(params) {
        const idx = this.state.listings.findIndex((l) => l.id === params.listingId);
        if (idx < 0)
            return { ok: false, error: '該拍賣品已經售出或下架！' };
        const l = this.state.listings[idx];
        if (l.sellerId === params.buyerId) {
            return { ok: false, error: '自己嘅物品請用「取消下架」取回！' };
        }
        // Refund previous highest bidder if outbid by buyout
        if (l.highestBidderId && l.currentBid > 0) {
            this.state.claimableGold[l.highestBidderId] =
                (this.state.claimableGold[l.highestBidderId] ?? 0) + l.currentBid;
        }
        this.state.listings.splice(idx, 1);
        this.state.claimableGold[l.sellerId] = (this.state.claimableGold[l.sellerId] ?? 0) + l.buyoutPrice;
        this.save();
        return { ok: true, item: l.item, price: l.buyoutPrice };
    }
    cancelListing(params) {
        const idx = this.state.listings.findIndex((l) => l.id === params.listingId);
        if (idx < 0)
            return { ok: false, error: '找不到該拍賣項目！' };
        const l = this.state.listings[idx];
        if (l.sellerId !== params.sellerId) {
            return { ok: false, error: '只有賣家本人可以取消上架！' };
        }
        if (l.highestBidderId && l.currentBid > 0) {
            this.state.claimableGold[l.highestBidderId] =
                (this.state.claimableGold[l.highestBidderId] ?? 0) + l.currentBid;
        }
        this.state.listings.splice(idx, 1);
        this.save();
        return { ok: true, item: l.item };
    }
    claimEarnings(sellerId) {
        const g = this.state.claimableGold[sellerId] ?? 0;
        if (g > 0) {
            this.state.claimableGold[sellerId] = 0;
            this.save();
        }
        return { ok: true, gold: g };
    }
}
