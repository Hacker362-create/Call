import React, { useState } from 'react';
import { motion, AnimatePresence, useAnimation } from 'framer-motion';
import { Phone, PhoneOff, Mic, MicOff, Grid as GridIcon, Volume2, Plus, Video, Users, Clock, MessageSquare, ChevronDown } from 'lucide-react';

export const formatDuration = (d) => `0${Math.floor(d / 60)}:${(d % 60).toString().padStart(2, '0')}`;

const CallHeader = ({ name, subtitle }) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 60 }}>
        <h1 style={{ color: '#ffffff', fontSize: 34, fontWeight: '700', margin: '0 0 8px 0' }}>{name}</h1>
        <p style={{ color: '#8e8e93', fontSize: 18, margin: '0 0 40px 0' }}>{subtitle}</p>
        <div style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: '#333333', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ color: '#ffffff', fontSize: 48, fontWeight: '600' }}>{name?.[0]?.toUpperCase() || '?'}</span>
        </div>
    </div>
);

const IncomingCallActions = ({ onDecline }) => (
    <div style={{ display: 'flex', justifyContent: 'space-around', width: '100%', padding: '0 40px', marginBottom: 40, boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#ffffff', gap: 8 }}>
            <Clock size={28} />
            <span style={{ fontSize: 14 }}>Remind Me</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#ffffff', gap: 8, cursor: 'pointer' }} onClick={onDecline}>
            <MessageSquare size={28} />
            <span style={{ fontSize: 14 }}>Message</span>
        </div>
    </div>
);

const DeclineButton = ({ onPress }) => (
    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
        <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={onPress}
            style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#FF3B30', display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.3)' }}
        >
            <PhoneOff color="#ffffff" size={28} />
        </motion.button>
    </div>
);

const SwipeToAnswer = ({ onAnswer }) => {
    const controls = useAnimation();
    const trackWidth = 280;
    const thumbSize = 64;
    const maxTranslate = trackWidth - thumbSize - 4;

    const handleDragEnd = (event, info) => {
        if (info.offset.x > maxTranslate * 0.75) {
            controls.start({ x: maxTranslate });
            setTimeout(() => onAnswer(), 200);
        } else {
            controls.start({ x: 0 });
        }
    };

    return (
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
            <div style={{ width: trackWidth, height: thumbSize + 4, borderRadius: (thumbSize + 4) / 2, backgroundColor: 'rgba(255, 255, 255, 0.15)', position: 'relative', display: 'flex', alignItems: 'center' }}>
                <span style={{ position: 'absolute', width: '100%', textAlign: 'center', color: 'rgba(255, 255, 255, 0.6)', fontSize: 18, paddingLeft: 30, boxSizing: 'border-box', pointerEvents: 'none' }}>
                    slide to answer
                </span>
                <motion.div
                    drag="x"
                    dragConstraints={{ left: 0, right: maxTranslate }}
                    dragElastic={0}
                    dragMomentum={false}
                    onDragEnd={handleDragEnd}
                    animate={controls}
                    style={{ position: 'absolute', left: 2, width: thumbSize, height: thumbSize, borderRadius: thumbSize / 2, backgroundColor: '#34C759', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 2, boxShadow: '0 2px 4px rgba(0,0,0,0.3)' }}
                >
                    <Phone color="#ffffff" size={32} />
                </motion.div>
            </div>
        </div>
    );
};

const EndCallButton = ({ onPress }) => (
    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 60 }}>
        <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={onPress}
            style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: '#FF3B30', display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.3)' }}
        >
            <PhoneOff color="#ffffff" size={32} />
        </motion.button>
    </div>
);

const CallButton = ({ icon, label, isActive, onPress }) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 80 }}>
        <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={onPress}
            style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: isActive ? '#ffffff' : '#333333', display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', cursor: 'pointer', marginBottom: 8, transition: 'background-color 0.2s' }}
        >
            {React.cloneElement(icon, { color: isActive ? '#000000' : '#ffffff' })}
        </motion.button>
        <span style={{ color: '#ffffff', fontSize: 12 }}>{label}</span>
    </div>
);

const CallControlsGrid = ({ isMuted, isSpeaker, isKeypadActive, onToggleMute, onToggleSpeaker, onToggleKeypad }) => (
    <div style={{ width: '100%', padding: '0 20px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-around' }}>
            <CallButton icon={isMuted ? <MicOff /> : <Mic />} label="mute" isActive={isMuted} onPress={onToggleMute} />
            <CallButton icon={<GridIcon />} label="keypad" isActive={isKeypadActive} onPress={onToggleKeypad} />
            <CallButton icon={<Volume2 />} label="speaker" isActive={isSpeaker} onPress={onToggleSpeaker} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-around' }}>
            <CallButton icon={<Plus />} label="add call" onPress={() => { }} />
            <CallButton icon={<Video />} label="FaceTime" onPress={() => { }} />
            <CallButton icon={<Users />} label="contacts" onPress={() => { }} />
        </div>
    </div>
);

const DialPad = ({ onClose }) => {
    const [input, setInput] = useState('');
    const keys = [
        { val: '1', sub: '' }, { val: '2', sub: 'A B C' }, { val: '3', sub: 'D E F' },
        { val: '4', sub: 'G H I' }, { val: '5', sub: 'J K L' }, { val: '6', sub: 'M N O' },
        { val: '7', sub: 'P Q R S' }, { val: '8', sub: 'T U V' }, { val: '9', sub: 'W X Y Z' },
        { val: '*', sub: '' }, { val: '0', sub: '+' }, { val: '#', sub: '' },
    ];

    return (
        <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.95)', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: '20px 30px 40px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 10, backdropFilter: 'blur(10px)' }}>
            <div style={{ color: '#ffffff', fontSize: 32, minHeight: 40, marginBottom: 20 }}>{input}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 15, width: '100%', maxWidth: 320 }}>
                {keys.map(k => (
                    <motion.div key={k.val} whileTap={{ scale: 0.9, backgroundColor: '#555555' }} onClick={() => setInput(p => p + k.val)} style={{ aspectRatio: '1/1', backgroundColor: '#333333', borderRadius: '50%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                        <span style={{ color: '#ffffff', fontSize: 28, lineHeight: 1 }}>{k.val}</span>
                        {k.sub && <span style={{ color: '#8e8e93', fontSize: 10, marginTop: 2 }}>{k.sub}</span>}
                    </motion.div>
                ))}
            </div>
            <div onClick={onClose} style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 20, padding: 10, cursor: 'pointer', color: '#ffffff' }}>
                <ChevronDown size={20} />
                <span style={{ fontSize: 18, fontWeight: '600' }}>Hide</span>
            </div>
        </div>
    );
};

export const MobileCallUI = ({ callStatus, remotePeer, callDuration, answerCall, declineCall, endCallLocal, localStream }) => {
    const [isMuted, setIsMuted] = useState(false);
    const [isSpeaker, setIsSpeaker] = useState(false);
    const [isKeypadActive, setIsKeypadActive] = useState(false);

    // Actually toggle the microphone track
    const handleToggleMute = () => {
        const newMuted = !isMuted;
        setIsMuted(newMuted);
        if (localStream?.current) {
            localStream.current.getAudioTracks().forEach(track => {
                track.enabled = !newMuted;
            });
        }
    };

    // Toggle speaker (on mobile this uses setSinkId if available, visual toggle otherwise)
    const handleToggleSpeaker = () => {
        setIsSpeaker(p => !p);
        // Note: Web API for speaker routing is limited.
        // On mobile browsers, this is a visual indicator only.
    };

    const renderContent = () => {
        switch (callStatus) {
            case 'incoming':
                return (
                    <motion.div key="incoming" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <CallHeader name={remotePeer?.username || 'Unknown'} subtitle="Telly Audio" />
                        <div style={{ flex: 1 }} />
                        <IncomingCallActions onDecline={declineCall} />
                        <SwipeToAnswer onAnswer={answerCall} />
                        <DeclineButton onPress={declineCall} />
                    </motion.div>
                );

            case 'dialing':
            case 'ringing':
            case 'reconnecting':
                const subtitles = { dialing: 'Calling...', ringing: 'Calling...', reconnecting: 'Reconnecting...' };
                return (
                    <motion.div key="outgoing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <CallHeader name={remotePeer?.username || 'Unknown'} subtitle={subtitles[callStatus]} />
                        <div style={{ flex: 1 }} />
                        <EndCallButton onPress={declineCall} />
                    </motion.div>
                );

            case 'active':
                return (
                    <motion.div key="active" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <CallHeader name={remotePeer?.username || 'Unknown'} subtitle={formatDuration(callDuration)} />
                        <div style={{ flex: 1 }} />
                        <CallControlsGrid
                            isMuted={isMuted} isSpeaker={isSpeaker} isKeypadActive={isKeypadActive}
                            onToggleMute={handleToggleMute}
                            onToggleSpeaker={handleToggleSpeaker}
                            onToggleKeypad={() => setIsKeypadActive(p => !p)}
                        />
                        <div style={{ height: 40 }} />
                        <EndCallButton onPress={endCallLocal} />
                    </motion.div>
                );

            case 'failed':
                return (
                    <motion.div key="failed" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                        <CallHeader name={remotePeer?.username || 'Unknown'} subtitle="Call Failed" />
                    </motion.div>
                );

            default:
                return null; // idle handled outside MobileCallUI
        }
    };

    return (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000000', zIndex: 100, display: 'flex', flexDirection: 'column', overflow: 'hidden', userSelect: 'none' }}>
            <AnimatePresence mode="wait">
                {renderContent()}
            </AnimatePresence>
            <AnimatePresence>
                {isKeypadActive && callStatus === 'active' && (
                    <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }} style={{ position: 'absolute', bottom: 0, width: '100%', zIndex: 10 }}>
                        <DialPad onClose={() => setIsKeypadActive(false)} />
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};
