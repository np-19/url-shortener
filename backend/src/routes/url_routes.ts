import { Router } from "express";
import {
  checkAliasAvailabilityController,
  createUrlController,
  deleteUrlController,
  flushAnalyticsStreamController,
  getAnalyticsController,
  getLinkAnalyticsController,
  getMyUrlsController,
  rebuildCuckooFilterController,
  updateUrlController,
} from "../controllers/url_controller.js";
import { wrapAsync } from "../utils/wrapAsync.js";
import { authenticate, optionalAuth } from "../middlewares/auth.js";

const router = Router();

router.route("/create").post(authenticate, wrapAsync(createUrlController));

router
  .route("/urls/:shortId")
  .patch(authenticate, wrapAsync(updateUrlController))
  .delete(authenticate, wrapAsync(deleteUrlController));

router.route("/my-urls").get(authenticate, wrapAsync(getMyUrlsController));

router.route("/analytics").get(authenticate, wrapAsync(getAnalyticsController));

router
  .route("/analytics/flush")
  .post(optionalAuth, wrapAsync(flushAnalyticsStreamController));

router
  .route("/cuckoo/rebuild")
  .post(optionalAuth, wrapAsync(rebuildCuckooFilterController));

router
  .route("/analytics/:shortId")
  .get(authenticate, wrapAsync(getLinkAnalyticsController));

router.route("/check-alias").get(wrapAsync(checkAliasAvailabilityController));

export default router;
