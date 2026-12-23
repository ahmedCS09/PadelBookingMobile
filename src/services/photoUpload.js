import { Alert } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { getApiErrorMessage, uploadAPI } from './api';

/**
 * Lets the user pick a photo and uploads it. Returns null if they cancel or it
 * fails; failures are shown here.
 */
export const pickAndUploadPhoto = async () => {
  try {
    // Resized because the server rejects images over 5 MB.
    const result = await launchImageLibrary({
      mediaType: 'photo',
      maxWidth: 1600,
      maxHeight: 1600,
      quality: 0.8,
    });
    if (result.didCancel) {
      return null;
    }
    const asset = result.assets?.[0];
    if (!asset?.uri) {
      throw new Error(result.errorMessage || 'Could not open that photo.');
    }
    const { data } = await uploadAPI.uploadImage({
      uri: asset.uri,
      type: asset.type || 'image/jpeg',
      name: asset.fileName || 'photo.jpg',
    });
    return { imageUrl: data.imageUrl, imagePublicId: data.publicId };
  } catch (error) {
    Alert.alert(
      'Could not upload photo',
      getApiErrorMessage(error, 'Please try again.'),
    );
    return null;
  }
};
