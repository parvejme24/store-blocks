import { cartRouter } from "./cart.routes.js";
import { BackendModule } from "../../shared/index.js";

export const basePath = "/api/cart";
export const router = cartRouter;

const cartModule: BackendModule = {
  basePath,
  router
};

export default cartModule;

