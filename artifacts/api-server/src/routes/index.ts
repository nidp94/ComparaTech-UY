import { Router, type IRouter } from "express";
import healthRouter from "./health";
import productsRouter from "./products";
import categoriesRouter from "./categories";
import storesRouter from "./stores";
import scrapeRouter from "./scrape";
import statsRouter from "./stats";
import authRouter from "./auth";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(adminRouter);
router.use(productsRouter);
router.use(categoriesRouter);
router.use(storesRouter);
router.use(scrapeRouter);
router.use(statsRouter);

export default router;
