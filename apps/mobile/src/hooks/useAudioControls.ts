import { useState, useEffect, useCallback, useRef } from 'react';

export function useAudioControls(isActive: boolean) {
    const [isMuted, setIsMuted] = useState(false);
    const [isSpeaker, setIsSpeaker] = useState(false);
    const [isVideo, setIsVideo] = useState(false);

    // Timer state
    const [callDuration, setCallDuration] = useState(0);
    const timerRef = useRef<NodeJS.Timeout | null>(null);

    // Formatting MM:SS
    const formattedDuration = `${Math.floor(callDuration / 60)
        .toString()
        .padStart(2, '0')}:${(callDuration % 60).toString().padStart(2, '0')}`;

    useEffect(() => {
        if (isActive) {
            setCallDuration(0);
            timerRef.current = setInterval(() => {
                setCallDuration((prev) => prev + 1);
            }, 1000);
        } else {
            if (timerRef.current) {
                clearInterval(timerRef.current);
            }
            setIsMuted(false);
            setIsSpeaker(false);
            setIsVideo(false);
        }

        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, [isActive]);

    const toggleMute = useCallback(() => setIsMuted((v) => !v), []);
    const toggleSpeaker = useCallback(() => setIsSpeaker((v) => !v), []);
    const toggleVideo = useCallback(() => setIsVideo((v) => !v), []);

    return {
        isMuted,
        isSpeaker,
        isVideo,
        toggleMute,
        toggleSpeaker,
        toggleVideo,
        callDuration,
        formattedDuration,
    };
}
