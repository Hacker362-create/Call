"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.usersRouter = void 0;
const express_1 = require("express");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const context_1 = require("../context");
exports.usersRouter = (0, express_1.Router)();
// Simple JWT validation middleware
const authenticate = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token)
        return res.status(401).json({ error: 'No token provided' });
    try {
        const payload = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET || 'secret');
        req.user = payload;
        next();
    }
    catch (err) {
        res.status(401).json({ error: 'Invalid token' });
    }
};
exports.usersRouter.get('/search', authenticate, async (req, res) => {
    try {
        const query = req.query.query;
        if (!query) {
            return res.json({ users: [] });
        }
        const users = await context_1.prisma.user.findMany({
            where: { tellyId: query },
            select: { id: true, username: true, tellyId: true }
        });
        res.json({ users });
    }
    catch (err) {
        res.status(500).json({ error: 'Failed to search users' });
    }
});
exports.usersRouter.post('/contacts', authenticate, async (req, res) => {
    try {
        const { contactTellyId } = req.body;
        const userId = req.user.userId;
        const contactUser = await context_1.prisma.user.findUnique({ where: { tellyId: contactTellyId } });
        if (!contactUser)
            return res.status(404).json({ error: 'User not found' });
        if (contactUser.id === userId)
            return res.status(400).json({ error: 'Cannot add yourself' });
        const contact = await context_1.prisma.contact.create({
            data: { userId, contactId: contactUser.id },
            include: { contact: { select: { id: true, username: true, tellyId: true } } }
        });
        try {
            await context_1.prisma.contact.create({ data: { userId: contactUser.id, contactId: userId } });
        }
        catch (e) { }
        res.json({ success: true, contact: contact.contact });
    }
    catch (err) {
        res.status(500).json({ error: 'Failed to add contact' });
    }
});
exports.usersRouter.get('/contacts', authenticate, async (req, res) => {
    try {
        const userId = req.user.userId;
        const contacts = await context_1.prisma.contact.findMany({
            where: { userId },
            include: { contact: { select: { id: true, username: true, tellyId: true } } }
        });
        res.json({ contacts: contacts.map(c => c.contact) });
    }
    catch (err) {
        res.status(500).json({ error: 'Failed to fetch contacts' });
    }
});
exports.usersRouter.patch('/profile', authenticate, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { username, email, avatarUrl } = req.body;
        const updatedUser = await context_1.prisma.user.update({
            where: { id: userId },
            data: {
                ...(username && { username }),
                ...(email && { email }),
                ...(avatarUrl && { avatarUrl }),
            },
            select: { id: true, username: true, tellyId: true, email: true, avatarUrl: true }
        });
        res.json({ success: true, user: updatedUser });
    }
    catch (err) {
        console.error('Failed to update profile:', err);
        res.status(500).json({ error: 'Failed to update user profile' });
    }
});
