import { TxContext } from "../../shared/index.js";
import { Cart } from "./cart.validation.js";

export interface CartRepository {
  findByUserId(userId: string, tx?: TxContext): Promise<Cart | null>;
  findByGuestToken(guestToken: string, tx?: TxContext): Promise<Cart | null>;
  save(cart: Cart, tx?: TxContext): Promise<Cart>;
  deleteByGuestToken(guestToken: string, tx?: TxContext): Promise<void>;
}

