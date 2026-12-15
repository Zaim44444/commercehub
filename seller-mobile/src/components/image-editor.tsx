import { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as Picker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useSave } from '@/lib/seller';
import { Action, Photo, s } from './centre';

export function ImageEditor({ slot, id, productId, refresh }: {
  slot: 'product' | 'banner' | 'avatar' | 'logo'; id: string | null; productId?: number; refresh: () => void;
}) {
  const [preview, setPreview] = useState('');
  const [processing, setProcessing] = useState(false);
  const { save, busy, message, setMessage } = useSave();
  async function select(camera: boolean) {
    setProcessing(true);
    setMessage('');
    try {
      if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) {
        setMessage('Allow camera access in device settings to take a photo.');
        return;
      }
      const result = camera ? await Picker.launchCameraAsync({ mediaTypes: ['images'] })
        : await Picker.launchImageLibraryAsync({ mediaTypes: ['images'] });
      if (result.canceled) return;
      const asset = result.assets[0];
      const context = ImageManipulator.manipulate(asset.uri);
      if (Math.max(asset.width, asset.height) > 1280)
        context.resize(asset.width >= asset.height ? { width: 1280 } : { height: 1280 });
      const bitmap = await context.renderAsync();
      const compressed = await bitmap.saveAsync({ format: SaveFormat.JPEG, compress: 0.72 });
      setPreview(compressed.uri);
    } catch {
      setMessage('Unable to prepare this photo. Try another image.');
    } finally { setProcessing(false); }
  }

  async function upload(remove: boolean) {
    const form = new FormData();
    if (productId) form.append('productId', String(productId));
    if (remove) form.append('remove', 'true');
    else if (Platform.OS === 'web') {
      try { form.append('file', await (await fetch(preview)).blob(), 'image.jpg'); }
      catch { setMessage('Unable to read this image.'); return; }
    } else form.append('file', { uri: preview, name: 'image.jpg', type: 'image/jpeg' } as unknown as Blob);
    save('images/' + slot, form, remove ? 'Remove this image?' : 'Save this photo?', () => {
      setPreview('');
      refresh();
    }, 'POST');
  }

  return <View style={s.card}>
    <Text style={s.heading}>{slot === 'avatar' ? 'Profile photo' : slot === 'logo' ? 'Store logo' : slot === 'banner' ? 'Store banner' : 'Product image'}</Text>
    {preview ? <Image source={preview} contentFit="contain" style={{ height: 170 }} /> : <Photo id={id} wide={slot === 'product' || slot === 'banner'} />}
    {processing || busy ? <Text style={s.muted}>{busy ? 'Saving image…' : 'Preparing image…'}</Text> :
      <View style={s.wrap}>
        <Action light label="Gallery" icon="images-outline" onPress={() => select(false)} />
        <Action light label="Camera" icon="camera-outline" onPress={() => select(true)} />
        {preview ? <>
          <Action label={id ? 'Replace' : 'Upload'} onPress={() => upload(false)} />
          <Action light label="Cancel" onPress={() => setPreview('')} />
        </> : id && <Action light label="Remove" onPress={() => upload(true)} />}
      </View>}
    {!!message && <Text style={s.muted}>{message}</Text>}
  </View>;
}
