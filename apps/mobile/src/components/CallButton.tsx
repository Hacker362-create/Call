import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import * as Haptics from 'expo-haptics';

interface CallButtonProps {
    icon: React.ReactNode;
    label?: string;
    isActive?: boolean;
    onPress: () => void;
}

export const CallButton = React.memo(({ icon, label, isActive, onPress }: CallButtonProps) => {
    const handlePress = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
    };

    return (
        <View style={styles.container}>
            <TouchableOpacity
                style={[styles.button, isActive && styles.activeButton]}
                onPress={handlePress}
                activeOpacity={0.7}
            >
                {/* Pass icon color from parent or default to white, invert if active */}
                {React.isValidElement(icon) ? React.cloneElement(icon, {
                    color: isActive ? '#000000' : '#ffffff',
                } as any) : icon}
            </TouchableOpacity>
            {label && <Text style={styles.label}>{label}</Text>}
        </View>
    );
});

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        width: 80,
    },
    button: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: '#333333',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 8,
    },
    activeButton: {
        backgroundColor: '#ffffff',
    },
    label: {
        color: '#ffffff',
        fontSize: 12,
        textAlign: 'center',
    }
});
