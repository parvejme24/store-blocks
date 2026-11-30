import { TxContext } from "../../shared/index.js";
import { Wishlist } from "./wishlist.validation.js";

export interface WishlistRepository {
  findByUserId(userId: string, tx?: TxContext): Promise<Wishlist | null>;
  save(wishlist: Wishlist, tx?: TxContext): Promise<Wishlist>;
}

