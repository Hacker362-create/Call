export enum CallState {
    IDLE = 'IDLE',
    INCOMING = 'INCOMING',
    OUTGOING = 'OUTGOING',
    CONNECTING = 'CONNECTING',
    ACTIVE = 'ACTIVE',
    ENDED = 'ENDED',
}

export interface CallContact {
    id: string;
    name: string;
    avatarUrl?: string;
    type?: 'mobile' | 'Telly Audio';
}

import { useState, useCallback } from 'react';

export function useCallState() {
    const [callState, setCallState] = useState<CallState>(CallState.IDLE);
    const [contact, setContact] = useState<CallContact | null>(null);

    const initiateCall = useCallback((targetContact: CallContact) => {
        setContact(targetContact);
        setCallState(CallState.OUTGOING);
        // Mock simulation: transition to connecting after a bit
        setTimeout(() => {
            setCallState((prev) => (prev === CallState.OUTGOING ? CallState.CONNECTING : prev));
        }, 1500);
    }, []);

    const receiveCall = useCallback((incomingContact: CallContact) => {
        setContact(incomingContact);
        setCallState(CallState.INCOMING);
    }, []);

    const answerCall = useCallback(() => {
        setCallState(CallState.ACTIVE);
    }, []);

    const endCall = useCallback(() => {
        setCallState(CallState.ENDED);
        setTimeout(() => {
            setCallState(CallState.IDLE);
            setContact(null);
        }, 2000); // stay on ended for 2s
    }, []);

    return {
        callState,
        contact,
        setCallState,
        initiateCall,
        receiveCall,
        answerCall,
        endCall,
    };
}
