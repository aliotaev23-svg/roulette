import { Router, type IRouter } from "express";
import healthRouter from "./health";
import manualTopUpsRouter from "./manual-topups";
import walletRouter from "./wallet";

const router: IRouter = Router();

router.use(healthRouter);
router.use(walletRouter);
router.use(manualTopUpsRouter);

export default router;
