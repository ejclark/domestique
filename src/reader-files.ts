/** The small reader and the program that runs it (ADR 0119), as they were tested: size and sha256. Put into the built site by tools/hear/fetch.mts. */
export const AT = new URL('../voice/', import.meta.url);
export const FILES: Record<string, [size: number, sha256: string]> = {
  'reader.onnx': [46419854, '66cfde4ce0b6da9e1a4352e58f0c968f87da23070cf229c81ae0d520cddad2a2'],
  'tokens.txt': [11611, '1adce7866285e6a4aac6208b120d5b8e4302b7cae5f2ae541c343097773fd988'],
  'ort.wasm.min.mjs': [53725, 'c21d9c326d453a4a61398270c804d5979e118540597cb0c07f7b3d64e6098234'],
  'ort-wasm-simd-threaded.mjs': [24738, '30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3'],
  'ort-wasm-simd-threaded.wasm': [14848852, '4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d'],
};
/** The same, with the finder of speech (Silero's, MIT): what hear.html needs (ADR 0159). */
export const EAR: typeof FILES = { ...FILES, 'silero_vad.onnx': [643854, '9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6'] };
