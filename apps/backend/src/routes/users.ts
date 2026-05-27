import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../context';

export const usersRouter = Router();

// Simple JWT validation middleware
const authenticate = (req: any, res: any, next: any) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token provided' });
    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET || 'secret');
        req.user = payload;
        next();
    } catch (err) {
        res.status(401).json({ error: 'Invalid token' });
    }
};

usersRouter.get('/search', authenticate, async (req, res) => {
    try {
        const query = req.query.query as string;
        if (!query) {
            return res.json({ users: [] });
        }

        const users = await prisma.user.findMany({
            where: { tellyId: query },
            select: { id: true, username: true, tellyId: true }
        });

        res.json({ users });
    } catch (err) {
        res.status(500).json({ error: 'Failed to search users' });
    }
});

usersRouter.post('/contacts', authenticate, async (req: any, res: any) => {
    try {
        const { contactTellyId } = req.body;
        const userId = req.user.userId;

        const contactUser = await prisma.user.findUnique({ where: { tellyId: contactTellyId } });
        if (!contactUser) return res.status(404).json({ error: 'User not found' });
        if (contactUser.id === userId) return res.status(400).json({ error: 'Cannot add yourself' });

        const contact = await prisma.contact.create({
            data: { userId, contactId: contactUser.id },
            include: { contact: { select: { id: true, username: true, tellyId: true } } }
        });

        try {
            await prisma.contact.create({ data: { userId: contactUser.id, contactId: userId } });
        } catch (e) { }

        res.json({ success: true, contact: contact.contact });
    } catch (err) {
        res.status(500).json({ error: 'Failed to add contact' });
    }
});

usersRouter.get('/contacts', authenticate, async (req: any, res: any) => {
    try {
        const userId = req.user.userId;
        const contacts = await prisma.contact.findMany({
            where: { userId },
            include: { contact: { select: { id: true, username: true, tellyId: true } } }
        });
        res.json({ contacts: contacts.map(c => c.contact) });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch contacts' });
    }
});

usersRouter.patch('/profile', authenticate, async (req: any, res: any) => {
    try {
        const userId = req.user.userId;
        const { username, email, avatarUrl } = req.body;

        const updatedUser = await prisma.user.update({
            where: { id: userId },
            data: {
                ...(username && { username }),
                ...(email && { email }),
                ...(avatarUrl && { avatarUrl }),
            },
            select: { id: true, username: true, tellyId: true, email: true, avatarUrl: true }
        });

        res.json({ success: true, user: updatedUser });
    } catch (err) {
        console.error('Failed to update profile:', err);
        res.status(500).json({ error: 'Failed to update user profile' });
    }
});
