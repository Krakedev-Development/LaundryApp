export type ImageResource = { uri: string; dispose(): void };

/** Native URL.createObjectURL may exist without a usable BlobProvider. */
export async function imageResource(blob: Blob, browser: boolean): Promise<ImageResource> {
  if (browser && typeof URL.createObjectURL === "function") {
    try {
      const uri = URL.createObjectURL(blob);
      return { uri, dispose: () => URL.revokeObjectURL(uri) };
    } catch {
      // Some embedded browsers expose the API without supporting blob URLs.
    }
  }
  try {
    const uri = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("No se pudo leer la imagen."));
      reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
      reader.onabort = () => reject(new Error("Se interrumpió la lectura de la imagen."));
      reader.readAsDataURL(blob);
    });
    return { uri, dispose() {} };
  } finally {
    // React Native blobs own native memory; the data URI no longer needs it.
    (blob as Blob & { close?(): void }).close?.();
  }
}
