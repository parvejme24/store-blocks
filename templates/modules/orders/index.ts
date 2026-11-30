import { ordersRouter } from "./orders.routes.js";
import { BackendModule } from "../../shared/index.js";

export const basePath = "/api/orders";
export const router = ordersRouter;

const ordersModule: BackendModule = {
  basePath,
  router
};

export default ordersModule;

