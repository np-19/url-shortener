import { Router } from "express";
import {
  checkAliasAvailabilityController,
  createUrlController,
  flushAnalyticsStreamController,
  getAllUrlsController,
  getAnalyticsController,
  getLinkAnalyticsController,
  getMyUrlsController,
} from "../controllers/url_controller.js";
import { wrapAsync } from "../utils/wrapAsync.js";
import { authenticate, optionalAuth } from "../middlewares/auth.js";

const router = Router();

router.route("/create").post(authenticate, wrapAsync(createUrlController));

router.route("/urls").get(wrapAsync(getAllUrlsController));

router.route("/my-urls").get(authenticate, wrapAsync(getMyUrlsController));

router.route("/analytics").get(authenticate, wrapAsync(getAnalyticsController));

router
  .route("/analytics/flush")
  .post(optionalAuth, wrapAsync(flushAnalyticsStreamController));

router
  .route("/analytics/:shortId")
  .get(authenticate, wrapAsync(getLinkAnalyticsController));

router.route("/check-alias").get(wrapAsync(checkAliasAvailabilityController));

export default router;
