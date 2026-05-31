"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.paymentsRouter = void 0;
const express_1 = require("express");
const axios_1 = __importDefault(require("axios"));
exports.paymentsRouter = (0, express_1.Router)();
/**
 * Generate M-Pesa OAuth Token
 */
const getMpesaToken = async () => {
    const consumerKey = process.env.MPESA_CONSUMER_KEY;
    const consumerSecret = process.env.MPESA_CONSUMER_SECRET;
    if (!consumerKey || !consumerSecret) {
        throw new Error('M-Pesa credentials not configured');
    }
    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    try {
        const response = await axios_1.default.get('https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials', { headers: { Authorization: `Basic ${auth}` } });
        return response.data.access_token;
    }
    catch (error) {
        console.error('Error generating M-Pesa token:', error);
        throw error;
    }
};
/**
 * Initiate M-Pesa STK Push
 */
exports.paymentsRouter.post('/stk-push', async (req, res) => {
    try {
        const { targetPhoneNumber, amount, userId } = req.body;
        if (!targetPhoneNumber || !amount) {
            return res.status(400).json({ error: 'Phone number and amount required' });
        }
        // Format phone number to 254... if it starts with 0
        let phone = targetPhoneNumber.replace(/[^0-9]/g, '');
        if (phone.startsWith('0')) {
            phone = '254' + phone.slice(1);
        }
        else if (phone.startsWith('+')) {
            phone = phone.slice(1); // remove +
        }
        if (process.env.MPESA_MOCK === 'true') {
            // Simulate a successful callback after 5 seconds
            const checkoutRequestId = 'MOCK_' + Date.now();
            setTimeout(async () => {
                try {
                    console.log('[MOCK] Simulating M-Pesa callback for:', checkoutRequestId);
                    // Minimal mock callback structure
                    const mockCallback = {
                        Body: {
                            stkCallback: {
                                ResultCode: 0,
                                ResultDesc: 'The service was accepted successfully',
                                CheckoutRequestID: checkoutRequestId,
                                CallbackMetadata: {
                                    Item: [
                                        { Name: 'Amount', Value: parseInt(amount.replace(/[^0-9]/g, '')) },
                                        { Name: 'MpesaReceiptNumber', Value: 'MOCKRCIPT' + Math.random().toString(36).substring(7).toUpperCase() }
                                    ]
                                }
                            }
                        }
                    };
                    // Instead of a real HTTP call to ourselves (which might be tricky with hostnames), 
                    // we can just call our own logic or a internal helper if we had one.
                    // For now, let's just log it. In a real project we'd update the DB here.
                    console.log('[MOCK] Payment success simulated for user:', userId);
                }
                catch (err) {
                    console.error('[MOCK] Error in simulated callback:', err);
                }
            }, 5000);
            return res.json({
                status: 'Processing (Mock)',
                message: 'STK Push MOCKED successfully. Payment will be approved automatically in 5 seconds.',
                checkoutRequestId,
                merchantRequestId: 'MOCK_M' + Date.now()
            });
        }
        const token = await getMpesaToken();
        const shortcode = process.env.MPESA_SHORTCODE || '174379';
        const passkey = process.env.MPESA_PASSKEY || 'bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919';
        const timestamp = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14);
        const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64');
        const callbackUrl = `https://mydomain.com/api/payments/mpesa/callback`; // Should be dynamic/ngrok in dev
        const payload = {
            BusinessShortCode: shortcode,
            Password: password,
            Timestamp: timestamp,
            TransactionType: 'CustomerPayBillOnline',
            Amount: parseInt(amount.replace(/[^0-9]/g, '')),
            PartyA: phone,
            PartyB: shortcode,
            PhoneNumber: phone,
            CallBackURL: callbackUrl,
            AccountReference: `Telly_${userId || 'Guest'}`,
            TransactionDesc: 'Telly Subscription Payment'
        };
        const response = await axios_1.default.post('https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest', payload, { headers: { Authorization: `Bearer ${token}` } });
        res.json({
            status: 'Processing',
            message: 'STK Push sent to the user device successfully. Please enter your PIN.',
            checkoutRequestId: response.data.CheckoutRequestID,
            merchantRequestId: response.data.MerchantRequestID
        });
    }
    catch (error) {
        console.error('STK Push Error:', error.response?.data || error.message);
        res.status(500).json({ error: 'Failed to initiate M-Pesa STK Push' });
    }
});
/**
 * Handle M-Pesa Callbacks (Webhook from Safaricom)
 */
exports.paymentsRouter.post('/mpesa/callback', async (req, res) => {
    try {
        const callbackData = req.body.Body.stkCallback;
        console.log('[M-Pesa Callback]', JSON.stringify(callbackData, null, 2));
        if (callbackData.ResultCode === 0) {
            // Payment Successful
            const items = callbackData.CallbackMetadata.Item;
            const amountItem = items.find((item) => item.Name === 'Amount');
            const receiptItem = items.find((item) => item.Name === 'MpesaReceiptNumber');
            const amount = amountItem?.Value;
            const receiptNumber = receiptItem?.Value;
            console.log(`Payment successful! Receipt: ${receiptNumber}, Amount: ${amount}`);
            // Update Database or Send Email
            const { sendPaymentReceipt } = require('../services/email');
            sendPaymentReceipt('jerry10phisael@gmail.com', amount, 'Telly Top-Up').catch(console.error);
            // Here you would update the DB. For MVP we'd need to map CheckoutRequestID 
            // back to the user/plan (e.g., using a Transaction table).
        }
        else {
            console.log(`Payment failed or cancelled. ResultDesc: ${callbackData.ResultDesc}`);
        }
        res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
    }
    catch (error) {
        console.error('Callback parsing error:', error);
        res.status(500).json({ error: 'Failed to process callback' });
    }
});
