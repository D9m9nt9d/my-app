import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

export const getCameraPhoto = async () => {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    Alert.alert(
      'Camera access needed',
      'Allow camera access in your phone settings to take a photo.'
    );
    return;
  }
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.8,
  });
  if (result.canceled) return;
  return result.assets[0].uri;
}
