import * as ImagePicker from "expo-image-picker";

import { useCallback } from "react";

import { Alert, InteractionManager, Linking, Platform } from "react-native";

import { MAX_LISTING_PHOTOS } from "@loopi/shared";

import { ensureMediaLibraryPermission } from "../lib/mediaLibraryPermission";



const PICKER_DELAY_MS = 300;



function runAfterModalDismiss(action: () => void) {

  InteractionManager.runAfterInteractions(() => {

    setTimeout(action, PICKER_DELAY_MS);

  });

}



function isPermissionBlocked(status: ImagePicker.PermissionStatus): boolean {

  return status === ImagePicker.PermissionStatus.DENIED;

}



function promptOpenSettings(message: string) {

  Alert.alert("Autorisation requise", message, [

    { text: "Annuler", style: "cancel" },

    { text: "Ouvrir les réglages", onPress: () => void Linking.openSettings() },

  ]);

}



interface UseListingPhotoPickerOptions {

  photoUris: string[];

  onPhotosChange: (uris: string[] | ((prev: string[]) => string[])) => void;

  onError: (message: string | null) => void;

}



export function useListingPhotoPicker({

  photoUris,

  onPhotosChange,

  onError,

}: UseListingPhotoPickerOptions) {

  const remainingSlots = MAX_LISTING_PHOTOS - photoUris.length;

  const canAddMore = remainingSlots > 0;



  const appendPhotos = useCallback(

    (newUris: string[]) => {

      if (newUris.length === 0) return;

      onPhotosChange((prev) => [...prev, ...newUris].slice(0, MAX_LISTING_PHOTOS));

      onError(null);

    },

    [onError, onPhotosChange]

  );



  const pickFromLibrary = useCallback(async () => {

    if (!canAddMore) return;



    const slots = MAX_LISTING_PHOTOS - photoUris.length;

    if (slots <= 0) return;



    try {

      const { granted, canAskAgain } = await ensureMediaLibraryPermission();

      if (!granted) {

        const message = "Autorisez l'accès aux photos pour ajouter des images.";

        onError(message);

        if (Platform.OS === "ios" && !canAskAgain) {

          promptOpenSettings(message);

        }

        return;

      }



      const result = await ImagePicker.launchImageLibraryAsync({

        mediaTypes: ["images"],

        allowsMultipleSelection: true,

        selectionLimit: slots,

        allowsEditing: false,

        quality: 0.8,

      });



      if (!result.canceled) {

        appendPhotos(result.assets.map((asset) => asset.uri));

      }

    } catch (e) {

      onError(e instanceof Error ? e.message : "Impossible d'ouvrir la galerie.");

    }

  }, [appendPhotos, canAddMore, onError, photoUris.length]);



  const pickFromCamera = useCallback(async () => {

    if (!canAddMore) return;



    try {

      const { status, canAskAgain } = await ImagePicker.requestCameraPermissionsAsync();

      if (status !== "granted") {

        const message = "Autorisez l'appareil photo pour prendre une photo.";

        onError(message);

        if (!canAskAgain || isPermissionBlocked(status)) {

          promptOpenSettings(message);

        }

        return;

      }



      const result = await ImagePicker.launchCameraAsync({

        mediaTypes: ["images"],

        allowsEditing: false,

        quality: 0.8,

      });



      if (!result.canceled) {

        appendPhotos([result.assets[0].uri]);

      }

    } catch (e) {

      onError(e instanceof Error ? e.message : "Impossible d'ouvrir l'appareil photo.");

    }

  }, [appendPhotos, canAddMore, onError]);



  const pickPhotos = useCallback(() => {

    if (!canAddMore) return;



    Alert.alert("Ajouter une photo", "Choisissez une source", [

      { text: "Galerie", onPress: () => void pickFromLibrary() },

      { text: "Appareil photo", onPress: () => void pickFromCamera() },

      { text: "Annuler", style: "cancel" },

    ]);

  }, [canAddMore, pickFromCamera, pickFromLibrary]);



  const pickFromLibraryAfterDismiss = useCallback(() => {

    runAfterModalDismiss(() => {

      void pickFromLibrary();

    });

  }, [pickFromLibrary]);



  const pickFromCameraAfterDismiss = useCallback(() => {

    runAfterModalDismiss(() => {

      void pickFromCamera();

    });

  }, [pickFromCamera]);



  return {

    canAddMore,

    pickPhotos,

    pickFromLibrary,

    pickFromCamera,

    pickFromLibraryAfterDismiss,

    pickFromCameraAfterDismiss,

  };

}

