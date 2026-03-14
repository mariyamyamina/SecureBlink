import * as faceapi from 'face-api.js';

let modelsLoaded = false;

// Optimized TinyFaceDetector options - smaller input = faster detection
const FAST_OPTIONS = new faceapi.TinyFaceDetectorOptions({
  inputSize: 224,     // Smaller than default 416 = much faster
  scoreThreshold: 0.4 // Slightly lower threshold for faster detection
});

// Load face-api.js models from CDN
export const loadFaceApiModels = async (): Promise<void> => {
  if (modelsLoaded) return;
  
  const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model';
  
  try {
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]);
    modelsLoaded = true;
    console.log('Face API models loaded successfully');
  } catch (error) {
    console.error('Error loading face-api models:', error);
    throw new Error('Failed to load face recognition models');
  }
};

// Calculate Eye Aspect Ratio (EAR) for blink detection
const calculateEAR = (eye: faceapi.Point[]): number => {
  const vertical1 = Math.sqrt(
    Math.pow(eye[1].x - eye[5].x, 2) + Math.pow(eye[1].y - eye[5].y, 2)
  );
  const vertical2 = Math.sqrt(
    Math.pow(eye[2].x - eye[4].x, 2) + Math.pow(eye[2].y - eye[4].y, 2)
  );
  const horizontal = Math.sqrt(
    Math.pow(eye[0].x - eye[3].x, 2) + Math.pow(eye[0].y - eye[3].y, 2)
  );
  
  return (vertical1 + vertical2) / (2.0 * horizontal);
};

// Calculate Mouth Aspect Ratio (MAR) for lip movement detection
const calculateMAR = (mouth: faceapi.Point[]): number => {
  // Outer mouth landmarks: indices 0-11, inner: we use vertical opening
  // Using inner lip points for better accuracy
  // Top inner lip: index 13, Bottom inner lip: index 19 (in 68-landmark model, mouth is 48-67)
  // In getMouth(), indices are 0-19 relative
  // Inner lip vertical: |point[14] - point[18]| (top-bottom inner)
  const vertical1 = Math.sqrt(
    Math.pow(mouth[13].x - mouth[19].x, 2) + Math.pow(mouth[13].y - mouth[19].y, 2)
  );
  const vertical2 = Math.sqrt(
    Math.pow(mouth[14].x - mouth[18].x, 2) + Math.pow(mouth[14].y - mouth[18].y, 2)
  );
  const vertical3 = Math.sqrt(
    Math.pow(mouth[15].x - mouth[17].x, 2) + Math.pow(mouth[15].y - mouth[17].y, 2)
  );
  // Horizontal: outer lip width
  const horizontal = Math.sqrt(
    Math.pow(mouth[0].x - mouth[6].x, 2) + Math.pow(mouth[0].y - mouth[6].y, 2)
  );
  
  return (vertical1 + vertical2 + vertical3) / (3.0 * horizontal);
};

// Fast face detection with descriptor (non-blocking, sequential)
export const detectFace = async (
  video: HTMLVideoElement
): Promise<faceapi.WithFaceDescriptor<faceapi.WithFaceLandmarks<{ detection: faceapi.FaceDetection }, faceapi.FaceLandmarks68>> | undefined> => {
  const detection = await faceapi
    .detectSingleFace(video, FAST_OPTIONS)
    .withFaceLandmarks()
    .withFaceDescriptor();
  
  return detection;
};

// Fast face detection WITHOUT descriptor (for liveness - much faster)
export const detectFaceFast = async (
  video: HTMLVideoElement
): Promise<faceapi.WithFaceLandmarks<{ detection: faceapi.FaceDetection }, faceapi.FaceLandmarks68> | undefined> => {
  const detection = await faceapi
    .detectSingleFace(video, FAST_OPTIONS)
    .withFaceLandmarks();
  
  return detection;
};

// Check for eye blink (liveness detection)
export const detectBlink = (
  landmarks: faceapi.FaceLandmarks68,
  blinkThreshold: number = 0.25
): { isBlinking: boolean; leftEAR: number; rightEAR: number } => {
  const leftEye = landmarks.getLeftEye();
  const rightEye = landmarks.getRightEye();
  
  const leftEAR = calculateEAR(leftEye);
  const rightEAR = calculateEAR(rightEye);
  const avgEAR = (leftEAR + rightEAR) / 2;
  
  return {
    isBlinking: avgEAR < blinkThreshold,
    leftEAR,
    rightEAR
  };
};

// Detect lip/mouth movement
export const detectMouthOpen = (
  landmarks: faceapi.FaceLandmarks68,
  openThreshold: number = 0.35
): { isOpen: boolean; mar: number } => {
  const mouth = landmarks.getMouth();
  const mar = calculateMAR(mouth);
  
  return {
    isOpen: mar > openThreshold,
    mar
  };
};

// Calculate head pose from landmarks (simplified)
export const calculateHeadPose = (
  landmarks: faceapi.FaceLandmarks68
): { yaw: number; pitch: number } => {
  const nose = landmarks.getNose();
  const jawOutline = landmarks.getJawOutline();
  
  const faceLeft = jawOutline[0];
  const faceRight = jawOutline[16];
  const faceWidth = faceRight.x - faceLeft.x;
  const noseTip = nose[6];
  const faceCenter = faceLeft.x + faceWidth / 2;
  const yaw = ((noseTip.x - faceCenter) / (faceWidth / 2)) * 45;
  
  const eyebrows = landmarks.getLeftEyeBrow();
  const jaw = jawOutline[8];
  const faceHeight = jaw.y - eyebrows[2].y;
  const noseBridge = nose[0];
  const pitch = ((noseTip.y - noseBridge.y) / faceHeight - 0.3) * 45;
  
  return { yaw, pitch };
};

// Compare face descriptors
export const compareFaces = (
  descriptor1: Float32Array,
  descriptor2: number[]
): number => {
  const d2 = new Float32Array(descriptor2);
  return faceapi.euclideanDistance(descriptor1, d2);
};

// Check if face matches with threshold
export const isFaceMatch = (
  descriptor1: Float32Array,
  descriptor2: number[],
  threshold: number = 0.6
): boolean => {
  const distance = compareFaces(descriptor1, descriptor2);
  return distance < threshold;
};

// Analyze texture for anti-spoofing (simple approach)
export const analyzeTexture = (
  video: HTMLVideoElement,
  detection: faceapi.FaceDetection
): { variance: number; isLikelyReal: boolean } => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  
  if (!ctx) return { variance: 0, isLikelyReal: false };
  
  const box = detection.box;
  canvas.width = box.width;
  canvas.height = box.height;
  
  ctx.drawImage(
    video,
    box.x, box.y, box.width, box.height,
    0, 0, box.width, box.height
  );
  
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  
  let sum = 0;
  let sumSq = 0;
  const pixelCount = data.length / 4;
  
  for (let i = 0; i < data.length; i += 4) {
    const gray = (data[i] + data[i + 1] + data[i + 2]) / 3;
    sum += gray;
    sumSq += gray * gray;
  }
  
  const mean = sum / pixelCount;
  const variance = (sumSq / pixelCount) - (mean * mean);
  
  const isLikelyReal = variance > 500;
  
  return { variance, isLikelyReal };
};
