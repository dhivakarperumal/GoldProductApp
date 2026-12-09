import {
  errorCodes,
  isErrorWithCode,
  saveDocuments,
} from '@react-native-documents/picker';

export async function saveFileToDevice(
  filePath: string,
  fileName: string,
  mimeType: string,
): Promise<string> {
  const sourceUri = filePath.startsWith('file://')
    ? filePath
    : `file://${filePath}`;
  const [savedFile] = await saveDocuments({
    sourceUris: [encodeURI(sourceUri)],
    mimeType,
    fileName,
    copy: true,
  });
  if (!savedFile?.uri || savedFile.error) {
    throw new Error(
      savedFile?.error || 'The file could not be saved to the selected location.',
    );
  }
  return savedFile.name || fileName;
}

export function isDocumentSaveCancelled(error: unknown): boolean {
  return isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED;
}
