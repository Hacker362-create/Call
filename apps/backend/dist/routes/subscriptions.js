"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.subscriptionsRouter = void 0;
const express_1 = require("express");
const context_1 = require("../context");
exports.subscriptionsRouter = (0, express_1.Router)();
exports.subscriptionsRouter.post('/mock-subscribe', async (req, res) => {
    try {
        const { userId } = req.body;
        if (!userId) {
            return res.status(400).json({ error: 'userId required' });
        }
        const expiresAt = new Date();
        expiresAt.setMonth(expiresAt.getMonth() + 1);
        const sub = await context_1.prisma.subscription.create({
            data: {
                userId,
                planName: 'Premium Monthly',
                status: 'ACTIVE',
                expiresAt
            }
        });
        await context_1.prisma.user.update({
            where: { id: userId },
            data: { isPremium: true }
        });
        res.json({ success: true, subscription: sub });
    }
    catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Subscription failed' });
    }
});
