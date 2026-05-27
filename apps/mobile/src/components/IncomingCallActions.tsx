import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Clock, MessageSquare } from 'lucide-react-native';

export function IncomingCallActions() {
    return (
        <View style={styles.container}>
            <TouchableOpacity style={styles.actionButton}>
                <Clock color="#ffffff" size={28} />
                <Text style={styles.actionText}>Remind Me</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButton}>
                <MessageSquare color="#ffffff" size={28} />
                <Text style={styles.actionText}>Message</Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        width: '100%',
        paddingHorizontal: 40,
        marginBottom: 40,
    },
    actionButton: {
        alignItems: 'center',
    },
    actionText: {
        color: '#ffffff',
        marginTop: 8,
        fontSize: 14,
    }
});
