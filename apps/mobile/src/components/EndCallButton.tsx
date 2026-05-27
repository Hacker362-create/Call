import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { PhoneOff } from 'lucide-react-native';

interface EndCallButtonProps {
    onPress: () => void;
}

export function EndCallButton({ onPress }: EndCallButtonProps) {
    return (
        <View style={styles.container}>
            <TouchableOpacity
                style={styles.button}
                onPress={onPress}
                activeOpacity={0.7}
            >
                <PhoneOff color="#ffffff" size={32} fill="#ffffff" />
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        marginBottom: 60,
    },
    button: {
        width: 72,
        height: 72,
        borderRadius: 36,
        backgroundColor: '#FF3B30', // iOS Red
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 5,
    }
});
