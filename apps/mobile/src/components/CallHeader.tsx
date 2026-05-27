import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { CallContact } from '../hooks/useCallState';

interface CallHeaderProps {
    contact: CallContact;
    subtitle: string;
}

export function CallHeader({ contact, subtitle }: CallHeaderProps) {
    return (
        <View style={styles.container}>
            <Text style={styles.nameText}>{contact.name}</Text>
            <Text style={styles.subText}>{subtitle}</Text>
            {/* Optional Avatar */}
            <View style={styles.avatarContainer}>
                {contact.avatarUrl ? (
                    // Placeholder for real image since we don't have Image setup yet
                    <View style={styles.avatarPlaceholder} />
                ) : (
                    <View style={styles.avatarPlaceholder}>
                        <Text style={styles.avatarInitial}>{contact.name.charAt(0).toUpperCase()}</Text>
                    </View>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        marginTop: 40,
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
    avatarContainer: {
        marginBottom: 24,
    },
    avatarPlaceholder: {
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: '#333333',
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarInitial: {
        color: '#ffffff',
        fontSize: 48,
        fontWeight: '600',
    }
});
