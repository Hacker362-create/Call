import { Router } from 'express';
import { prisma } from '../context';

export const subscriptionsRouter = Router();

subscriptionsRouter.post('/mock-subscribe', async (req, res) => {
    try {
        const { userId } = req.body;
        if (!userId) {
            return res.status(400).json({ error: 'userId required' });
        }

        const expiresAt = new Date();
        expiresAt.setMonth(expiresAt.getMonth() + 1);

        const sub = await prisma.subscription.create({
            data: {
                userId,
                planName: 'Premium Monthly',
                status: 'ACTIVE',
                expiresAt
            }
        });

        await prisma.user.update({
            where: { id: userId },
            data: { isPremium: true }
        });

        res.json({ success: true, subscription: sub });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Subscription failed' });
    }
});
