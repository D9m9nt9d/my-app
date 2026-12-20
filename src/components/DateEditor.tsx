import { MONTH_NAMES, WEEKDAY_NAMES } from '@/constants/date';
import { hapticSuccess } from '@/haptics';
import { useTheme } from '@/hooks/use-theme';
import { saveToGallery } from '@/saveToGallery';
import { CONFIRM_DISCARD, isEnabled } from '@/settingsStorage';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import {
  Alert,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

const MAX_STORY = 500;

const STORY_PLACEHOLDERS = [
  'Write a short story about this day...',
  'Who were you with, and what did you do?',
  'What would make you remember this day in details after a year?',
  'Capture this day now and relive it later...',
];

export type DateEntry = {
  imageUri: string | null;
  story: string;
};

type Props = {
  date: Date;
  initial?: Partial<DateEntry>; // whats saved
  draftImageUri?: string | null; // new photo that isn't saved yet
  onSave: (entry: DateEntry) => void;
  onCancel: () => void;
};

export default function DateEditor({ date, initial, draftImageUri, onSave, onCancel }: Props) {
  const insets = useSafeAreaInsets();
  const [imageUri, setImageUri] = useState<string | null>(
    draftImageUri ?? initial?.imageUri ?? null
  );
  const [story, setStory] = useState(initial?.story ?? '');
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [galleryStatus, setGalleryStatus] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const hasSaved = !!(initial?.imageUri || initial?.story);
  const [editing, setEditing] = useState(!hasSaved || !!draftImageUri);
  const [placeholder] = useState(() => STORY_PLACEHOLDERS[Math.floor(Math.random() * STORY_PLACEHOLDERS.length)]);

  const dirty =
    imageUri !== (initial?.imageUri ?? null) || story !== (initial?.story ?? '');

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });
    if (!result.canceled) setImageUri(result.assets[0].uri);
  };

  const leaveEditing = () => {
    if (hasSaved && !draftImageUri) {
      setImageUri(initial?.imageUri ?? null);
      setStory(initial?.story ?? '');
      setEditing(false);
    } else {
      onCancel();
    }
  };

  const openViewer = () => {
    setGalleryStatus('idle');
    setViewing(true);
  };

  const handleSaveToGallery = async () => {
    if (!imageUri || galleryStatus === 'saving' || galleryStatus === 'saved') return;
    setGalleryStatus('saving');
    setGalleryStatus((await saveToGallery(imageUri)) ? 'saved' : 'failed');
  };

  const handleCancel = () => {
    if (!dirty || !isEnabled(CONFIRM_DISCARD)) return leaveEditing();
    Alert.alert('Discard changes?', 'Your changes to this date will be lost.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: leaveEditing },
    ]);
  };

  // android back button works like Cancel while editing
  useEffect(() => {
    if (!editing || viewing) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleCancel();
      return true;
    });
    return () => sub.remove();
  });

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSave({ imageUri, story });
      hapticSuccess();
    } finally {
      setSaving(false);
    }
  };

  const theme = useTheme()

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingHorizontal: 16,
          paddingBottom: 24,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <ThemedText style={styles.weekday}>{WEEKDAY_NAMES[date.getDay()]}</ThemedText>
        <ThemedText style={styles.title}>
          {date.getDate()} {MONTH_NAMES[date.getMonth()]} {date.getFullYear()}
        </ThemedText>

        {/* main image */}
        {(imageUri || editing) && <View style={styles.imageBox} >
          {imageUri ? (
            <Pressable
              onPress={openViewer}
              accessibilityRole="imagebutton"
              accessibilityLabel="View full image"
              style={styles.imageBox}
            >
              <Image source={{ uri: imageUri }} style={styles.image} />
            </Pressable>
          ) : (
            <Pressable
              onPress={pickImage}
              accessibilityRole="button"
              accessibilityLabel="Add main image"
              style={styles.imageBox}
            >
              <ThemedView themeColor='backgroundElement' style={styles.placeholder}>
                <ThemedText style={styles.placeholderPlus}>+</ThemedText>
                <ThemedText style={styles.placeholderText}>Add main image</ThemedText>
              </ThemedView>
            </Pressable>
          )}
        </View>}
        {editing && imageUri && (
          <View style={styles.imageActions}>
            <Pressable onPress={pickImage} hitSlop={8}>
              <Text style={styles.link}>Change</Text>
            </Pressable>
            <Pressable onPress={() => setImageUri(null)} hitSlop={8}>
              <Text style={[styles.link, styles.linkDanger]}>Remove</Text>
            </Pressable>
          </View>
        )}

        {/* story */}
        {editing ? (<>
        <ThemedText style={styles.label}>Story</ThemedText>
        <TextInput
          value={story}
          onChangeText={setStory}
          placeholder={placeholder}
          placeholderTextColor={theme.textSecondary}
          multiline
          maxLength={MAX_STORY}
          textAlignVertical="top"
          style={[styles.input, {
            backgroundColor: theme.backgroundElement,
            color: theme.text,
          }]}
        />
        <Text style={[styles.counter, { color: theme.textSecondary }]}>
          {story.length}/{MAX_STORY}
        </Text>
        </>) : !!story && (<>
          <ThemedText style={styles.label}>Story</ThemedText>
          <ThemedText style={styles.storyText}>{story}</ThemedText>
        </>)}
      </ScrollView>

      {/* save / cancel */}
      <ThemedView style={[styles.footer, { borderTopColor: theme.backgroundSelected, paddingBottom: insets.bottom + 12 }]}>
        {!editing ? (<>
          <Pressable
            onPress={onCancel}
            accessibilityRole="button"
            style={({ pressed }) => [styles.btn, pressed && styles.pressed, { backgroundColor: theme.backgroundElement }]}
          >
            <ThemedText style={styles.btnCancelText}>Back</ThemedText>
          </Pressable>
          <Pressable
            onPress={() => setEditing(true)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.btn, pressed && styles.pressed, { backgroundColor: theme.accentPrimary }]}
          >
            <ThemedText themeColor='accentSecondary' style={styles.btnSaveText}>Edit</ThemedText>
          </Pressable>
        </>) : (<>
        <Pressable
          onPress={handleCancel}
          accessibilityRole="button"
          style={({ pressed }) => [styles.btn, pressed && styles.pressed, { backgroundColor: theme.backgroundElement }]}
        >
          <ThemedText style={styles.btnCancelText}>Cancel</ThemedText>
        </Pressable>
        <Pressable
          onPress={handleSave}
          disabled={!dirty || saving}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.btn,
            !dirty && styles.disabled,
            pressed && styles.pressed,
            { backgroundColor: theme.accentPrimary },
          ]}
        >
          <ThemedText themeColor='accentSecondary' style={styles.btnSaveText}>Save</ThemedText>
        </Pressable>
        </>)}
      </ThemedView>

      <Modal
        visible={viewing && !!imageUri}
        transparent
        animationType="fade"
        onRequestClose={() => setViewing(false)}
        statusBarTranslucent
      >
        <Pressable
          style={[styles.viewer, { backgroundColor: theme.background }]}
          onPress={() => setViewing(false)}
          accessibilityRole="button"
          accessibilityLabel="Close full image"
        >
          {imageUri && (
            <Image source={{ uri: imageUri }} style={styles.viewerImage} resizeMode="contain" />
          )}
          <Pressable
            onPress={handleSaveToGallery}
            disabled={galleryStatus === 'saving' || galleryStatus === 'saved'}
            accessibilityRole="button"
            accessibilityLabel="Save to gallery"
            style={({ pressed }) => [
              styles.viewerSave,
              { backgroundColor: theme.accentPrimary, bottom: insets.bottom + 24 },
              galleryStatus === 'saved' || galleryStatus === 'saving' ? styles.viewerSaved : pressed && styles.pressed,
            ]}
          >
            <ThemedText themeColor='accentSecondary' style={styles.btnSaveText}>
              {galleryStatus === 'saving' ? 'Save to gallery'
                : galleryStatus === 'saved' ? 'Saved to gallery'
                : galleryStatus === 'failed' ? 'Couldn\'t save, tap to retry'
                : 'Save to gallery'}
            </ThemedText>
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  weekday: { fontSize: 16, },
  title: { fontSize: 30, lineHeight: 34, fontWeight: '700', marginBottom: 16 },

  imageBox: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 14,
    overflow: 'hidden',
  },
  image: StyleSheet.absoluteFill,
  viewer: { flex: 1, justifyContent: 'center' },
  viewerSaved: { opacity: 0.5 },
  viewerSave: {
    position: 'absolute',
    alignSelf: 'center',
    paddingHorizontal: 24,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerImage: { width: '100%', height: '100%' },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  placeholderPlus: { fontSize: 40, color: '#2563eb', lineHeight: 44 },
  placeholderText: { fontSize: 16, marginTop: 4 },
  imageActions: { flexDirection: 'row', gap: 20, marginTop: 10 },
  link: { fontSize: 16, color: '#2563eb', fontWeight: '600' },
  linkDanger: { color: '#dc2626' },

  label: { fontSize: 18, fontWeight: '600', marginTop: 24, marginBottom: 8 },
  input: {
    minHeight: 160,
    borderRadius: 14,
    padding: 14,
    fontSize: 17,
    lineHeight: 24,
  },
  storyText: { fontSize: 17, lineHeight: 24 },
  counter: { alignSelf: 'flex-end', marginTop: 6, fontSize: 13, opacity: 0.8 },

  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  btn: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnCancelText: { fontSize: 17, fontWeight: '600' },
  btnSaveText: { fontSize: 17, fontWeight: '600' },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.8 },
});