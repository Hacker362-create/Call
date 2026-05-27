import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Mic, MicOff, Grid, Volume2, Plus, Video, Users } from 'lucide-react-native';
import { CallButton } from './CallButton';

interface CallControlsGridProps {
    isMuted: boolean;
    isSpeaker: boolean;
    isVideo: boolean;
    isKeypadActive: boolean;
    onToggleMute: () => void;
    onToggleSpeaker: () => void;
    onToggleVideo: () => void;
    onToggleKeypad: () => void;
}

export const CallControlsGrid = React.memo(({
    isMuted,
    isSpeaker,
    isVideo,
    isKeypadActive,
    onToggleMute,
    onToggleSpeaker,
    onToggleVideo,
    onToggleKeypad,
}: CallControlsGridProps) => {

    return (
        <View style={styles.grid}>
            <View style={styles.row}>
                <CallButton
                    icon={isMuted ? <MicOff /> : <Mic />}
                    label="mute"
                    isActive={isMuted}
                    onPress={onToggleMute}
                />
                <CallButton
                    icon={<Grid />}
                    label="keypad"
                    isActive={isKeypadActive}
                    onPress={onToggleKeypad}
                />
                <CallButton
                    icon={<Volume2 />}
                    label="speaker"
                    isActive={isSpeaker}
                    onPress={onToggleSpeaker}
                />
            </View>
            <View style={styles.row}>
                <CallButton
                    icon={<Plus />}
                    label="add call"
                    onPress={() => { }}
                />
                <CallButton
                    icon={<Video />}
                    label="FaceTime"
                    isActive={isVideo}
                    onPress={onToggleVideo}
                />
                <CallButton
                    icon={<Users />}
                    label="contacts"
                    onPress={() => { }}
                />
            </View>
        </View>
    );
});

const styles = StyleSheet.create({
    grid: {
        width: '100%',
        paddingHorizontal: 20,
        marginTop: 20,
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
    }
});
