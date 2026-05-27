import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import * as Haptics from 'expo-haptics';

interface DialPadProps {
    onClose: () => void;
}

const DIAL_KEYS = [
    { val: '1', sub: '' },
    { val: '2', sub: 'A B C' },
    { val: '3', sub: 'D E F' },
    { val: '4', sub: 'G H I' },
    { val: '5', sub: 'J K L' },
    { val: '6', sub: 'M N O' },
    { val: '7', sub: 'P Q R S' },
    { val: '8', sub: 'T U V' },
    { val: '9', sub: 'W X Y Z' },
    { val: '*', sub: '' },
    { val: '0', sub: '+' },
    { val: '#', sub: '' },
];

export const DialPad = React.memo(({ onClose }: DialPadProps) => {
    const [input, setInput] = useState('');

    const handlePressKey = (val: string) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setInput(prev => prev + val);
    };

    return (
        <View style={styles.container}>
            <Text style={styles.inputDisplay} numberOfLines={1}>{input}</Text>

            <View style={styles.grid}>
                {DIAL_KEYS.map((key) => (
                    <TouchableOpacity
                        key={key.val}
                        style={styles.keyButton}
                        onPress={() => handlePressKey(key.val)}
                        activeOpacity={0.7}
                    >
                        <Text style={styles.keyVal}>{key.val}</Text>
                        {!!key.sub && <Text style={styles.keySub}>{key.sub}</Text>}
                    </TouchableOpacity>
                ))}
            </View>

            <TouchableOpacity style={styles.hideButton} onPress={onClose}>
                <Text style={styles.hideButtonText}>Hide</Text>
            </TouchableOpacity>
        </View>
    );
});

const styles = StyleSheet.create({
    container: {
        width: '100%',
        paddingHorizontal: 30,
        paddingTop: 20,
        backgroundColor: '#000000',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        paddingBottom: 40,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.5,
        shadowRadius: 10,
        elevation: 8,
    },
    inputDisplay: {
        color: '#ffffff',
        fontSize: 32,
        fontWeight: '400',
        textAlign: 'center',
        marginBottom: 30,
        minHeight: 40,
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
    },
    keyButton: {
        width: '28%',
        aspectRatio: 1,
        backgroundColor: '#333333',
        borderRadius: 100, // Make it circular based on width constraints
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
    },
    keyVal: {
        color: '#ffffff',
        fontSize: 28,
        lineHeight: 30,
    },
    keySub: {
        color: '#8e8e93',
        fontSize: 10,
        marginTop: 2,
    },
    hideButton: {
        alignItems: 'center',
        marginTop: 10,
        padding: 10,
    },
    hideButtonText: {
        color: '#ffffff',
        fontSize: 18,
        fontWeight: '600',
    }
});
