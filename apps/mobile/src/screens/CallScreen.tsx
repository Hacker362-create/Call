import React, { useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { CallState, useCallState } from '../hooks/useCallState';
import { useAudioControls } from '../hooks/useAudioControls';
import { CallHeader } from '../components/CallHeader';
import { SwipeToAnswer } from '../components/SwipeToAnswer';
import { IncomingCallActions } from '../components/IncomingCallActions';
import { EndCallButton } from '../components/EndCallButton';
import { CallControlsGrid } from '../components/CallControlsGrid';
import { DialPad } from '../components/DialPad';

export function CallScreen() {
    const insets = useSafeAreaInsets();
    const { callState, contact, initiateCall, receiveCall, answerCall, endCall } = useCallState();
    const { isMuted, isSpeaker, isVideo, toggleMute, toggleSpeaker, toggleVideo, formattedDuration } = useAudioControls(callState === CallState.ACTIVE);
    const [isKeypadActive, setIsKeypadActive] = useState(false);

    const handleEndCall = () => {
        setIsKeypadActive(false);
        endCall();
    };

    const renderContent = () => {
        switch (callState) {
            case CallState.IDLE:
                return (
                    <Animated.View style={styles.center} entering={FadeIn} exiting={FadeOut}>
                        <Text style={styles.text}>Telly Mobile UI</Text>
                        <TouchableOpacity
                            style={styles.demoButton}
                            onPress={() => initiateCall({ id: '1', name: 'John Doe', type: 'Telly Audio' })}
                        >
                            <Text style={styles.buttonText}>Simulate Outgoing Call</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.demoButton, { marginTop: 10 }]}
                            onPress={() => receiveCall({ id: '2', name: 'Jane Smith', type: 'Telly Audio' })}
                        >
                            <Text style={styles.buttonText}>Simulate Incoming Call</Text>
                        </TouchableOpacity>
                    </Animated.View>
                );

            case CallState.INCOMING:
                return (
                    <Animated.View style={styles.fullScreen} entering={FadeIn} exiting={FadeOut}>
                        <CallHeader contact={contact!} subtitle="Telly Audio" />
                        <View style={styles.spacer} />
                        <IncomingCallActions />
                        <SwipeToAnswer onAnswer={answerCall} />
                    </Animated.View>
                );

            case CallState.OUTGOING:
            case CallState.CONNECTING:
                const subtitle = callState === CallState.OUTGOING ? 'Calling...' : 'Connecting...';
                return (
                    <Animated.View style={styles.fullScreen} entering={FadeIn} exiting={FadeOut}>
                        <CallHeader contact={contact!} subtitle={subtitle} />
                        <View style={styles.spacer} />
                        <EndCallButton onPress={endCall} />
                    </Animated.View>
                );

            case CallState.ACTIVE:
                return (
                    <Animated.View style={styles.fullScreen} entering={FadeIn} exiting={FadeOut}>
                        <CallHeader contact={contact!} subtitle={formattedDuration} />

                        <View style={styles.spacer} />

                        <CallControlsGrid
                            isMuted={isMuted}
                            isSpeaker={isSpeaker}
                            isVideo={isVideo}
                            isKeypadActive={isKeypadActive}
                            onToggleMute={toggleMute}
                            onToggleSpeaker={toggleSpeaker}
                            onToggleVideo={toggleVideo}
                            onToggleKeypad={() => setIsKeypadActive(!isKeypadActive)}
                        />

                        <View style={{ height: 40 }} />

                        <EndCallButton onPress={handleEndCall} />
                    </Animated.View>
                );

            case CallState.ENDED:
                return (
                    <Animated.View style={styles.center} entering={FadeIn} exiting={FadeOut}>
                        <Text style={styles.nameText}>{contact?.name}</Text>
                        <Text style={styles.subText}>Call Ended</Text>
                    </Animated.View>
                );

            default:
                return null;
        }
    };

    return (
        <View style={[styles.container, { paddingTop: insets.top, paddingBottom: isKeypadActive ? 0 : insets.bottom }]}>
            {renderContent()}

            {/* DialPad Overlay rendered conditionally with slide animations */}
            {isKeypadActive && callState === CallState.ACTIVE && (
                <Animated.View
                    style={[styles.dialPadOverlay, { paddingBottom: insets.bottom + 20 }]}
                    entering={SlideInDown.springify().damping(20).stiffness(90)}
                    exiting={SlideOutDown.duration(200)}
                >
                    <DialPad onClose={() => setIsKeypadActive(false)} />
                </Animated.View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000000',
    },
    fullScreen: {
        flex: 1,
        justifyContent: 'space-between',
    },
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    spacer: {
        flex: 1,
    },
    dialPadOverlay: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 10,
    },
    text: {
        color: '#ffffff',
        fontSize: 24,
        fontWeight: 'bold',
    },
    nameText: {
        color: '#ffffff',
        fontSize: 34,
        fontWeight: '700',
        marginBottom: 8,
    },
    subText: {
        color: '#8e8e93',
        fontSize: 18,
        marginBottom: 40,
    },
    demoButton: {
        marginTop: 20,
        padding: 16,
        backgroundColor: '#1E1E1E',
        borderRadius: 8,
    },
    buttonText: {
        color: '#10B981', // green
        fontSize: 18,
        fontWeight: '600',
    }
});
