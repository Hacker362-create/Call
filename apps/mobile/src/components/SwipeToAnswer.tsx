import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    runOnJS
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Phone } from 'lucide-react-native';

interface SwipeToAnswerProps {
    onAnswer: () => void;
}

const TRACK_WIDTH = 280;
const THUMB_SIZE = 64;
const MAX_TRANSLATE = TRACK_WIDTH - THUMB_SIZE;

export function SwipeToAnswer({ onAnswer }: SwipeToAnswerProps) {
    const translateX = useSharedValue(0);

    const handleComplete = () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onAnswer();
    };

    const panGesture = Gesture.Pan()
        .onUpdate((event) => {
            // Clamp the translation between 0 and MAX_TRANSLATE
            translateX.value = Math.max(0, Math.min(event.translationX, MAX_TRANSLATE));
        })
        .onEnd(() => {
            if (translateX.value > MAX_TRANSLATE * 0.75) {
                // Snap to end and trigger answer
                translateX.value = withSpring(MAX_TRANSLATE);
                runOnJS(handleComplete)();
            } else {
                // Snap back
                translateX.value = withSpring(0);
            }
        });

    const animatedThumbStyle = useAnimatedStyle(() => {
        return {
            transform: [{ translateX: translateX.value }],
        };
    });

    return (
        <View style={styles.container}>
            <View style={styles.track}>
                <Text style={styles.trackText}>slide to answer</Text>
                <GestureDetector gesture={panGesture}>
                    <Animated.View style={[styles.thumb, animatedThumbStyle]}>
                        <Phone color="#ffffff" size={32} fill="#ffffff" />
                    </Animated.View>
                </GestureDetector>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        marginBottom: 60,
    },
    track: {
        width: TRACK_WIDTH,
        height: THUMB_SIZE + 4,
        borderRadius: (THUMB_SIZE + 4) / 2,
        backgroundColor: 'rgba(255, 255, 255, 0.15)',
        justifyContent: 'center',
    },
    trackText: {
        color: 'rgba(255, 255, 255, 0.6)',
        position: 'absolute',
        alignSelf: 'center',
        fontSize: 18,
        paddingLeft: 30, // to offset the thumb
    },
    thumb: {
        position: 'absolute',
        left: 2,
        width: THUMB_SIZE,
        height: THUMB_SIZE,
        borderRadius: THUMB_SIZE / 2,
        backgroundColor: '#34C759', // iOS green
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 5,
    }
});
