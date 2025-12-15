import React, { useState, useRef, useEffect, useCallback } from 'react';
import { measureObjectFromImage } from './services/geminiService';
import type { MeasurementResult } from './types';
import Spinner from './components/Spinner';

const App: React.FC = () => {
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [measurementResult, setMeasurementResult] = useState<MeasurementResult | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const setupCamera = useCallback(async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      setError("Could not access the camera. Please check permissions and try again.");
    }
  }, []);

  useEffect(() => {
    setupCamera();
    return () => {
      stream?.getTracks().forEach(track => track.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setupCamera]);
  
  const handleReset = () => {
    setMeasurementResult(null);
    setCapturedImage(null);
    setError(null);
  };

  const handleCaptureAndMeasure = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    handleReset();
    setIsLoading(true);

    const video = videoRef.current;
    const canvas = canvasRef.current;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext('2d');
    if (!context) {
        setError('Could not get canvas context.');
        setIsLoading(false);
        return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedImage(dataUrl);
    const base64Image = dataUrl.split(',')[1];

    try {
      const result = await measureObjectFromImage(base64Image);
      setMeasurementResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  const MainButton: React.FC = () => (
     <button
        onClick={measurementResult ? handleReset : handleCaptureAndMeasure}
        disabled={isLoading}
        className="w-full md:w-auto mt-4 px-8 py-4 bg-teal-500 text-white font-bold rounded-lg shadow-lg hover:bg-teal-600 transition-all duration-300 disabled:bg-gray-500 disabled:cursor-not-allowed flex items-center justify-center space-x-3 text-lg"
      >
        {isLoading ? <Spinner /> : 
          measurementResult ? 
          <><CameraIcon /><span>Measure Another Object</span></> :
          <><RulerIcon /><span>Capture & Measure</span></>
        }
    </button>
  );

  return (
    <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center p-4 md:p-8">
      <header className="w-full max-w-4xl text-center mb-6">
        <h1 className="text-4xl md:text-5xl font-extrabold text-teal-400">AI Object Measurer</h1>
        <p className="text-gray-400 mt-2 text-lg">
          Get AI-powered length estimates for objects using your camera.
        </p>
      </header>
      
      <main className="w-full max-w-4xl flex flex-col items-center">
        <div className="w-full aspect-video bg-black rounded-xl shadow-2xl overflow-hidden border-2 border-gray-700 relative flex items-center justify-center">
          <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
           <div className="absolute top-4 left-4 bg-black bg-opacity-50 px-3 py-1 rounded-lg text-sm">
            Place the object on a clear background and center it in the frame.
          </div>
          {isLoading && (
            <div className="absolute inset-0 bg-black bg-opacity-70 flex flex-col items-center justify-center space-y-4 z-10">
              <Spinner />
              <span className="text-lg font-semibold">Analyzing Image...</span>
            </div>
          )}
        </div>

        {error && (
            <div className="mt-4 p-4 w-full bg-red-500 bg-opacity-20 border border-red-500 text-red-300 rounded-lg text-center">
                <strong>Error:</strong> {error}
            </div>
        )}

        <MainButton />

        {measurementResult && capturedImage && (
            <ResultCard result={measurementResult} image={capturedImage} />
        )}
        
        <canvas ref={canvasRef} className="hidden"></canvas>
      </main>
    </div>
  );
};

const ResultCard: React.FC<{result: MeasurementResult, image: string}> = ({result, image}) => (
    <div className="mt-8 w-full bg-gray-800 rounded-xl shadow-xl overflow-hidden border border-gray-700 animate-fade-in">
        <div className="p-6">
            <h2 className="text-2xl font-bold text-teal-400 mb-4">Measurement Result</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-1">
                    <img src={image} alt="Captured object" className="rounded-lg object-cover w-full h-auto" />
                </div>
                <div className="md:col-span-2 space-y-4">
                    <div>
                        <p className="text-sm text-gray-400 font-semibold">OBJECT</p>
                        <p className="text-xl capitalize">{result.objectName}</p>
                    </div>
                     <div>
                        <p className="text-sm text-gray-400 font-semibold">ESTIMATED LENGTH</p>
                        <p className="text-4xl font-bold text-teal-400">{result.estimatedLengthCm.toFixed(1)} cm</p>
                    </div>
                    <div>
                        <p className="text-sm text-gray-400 font-semibold">AI REASONING</p>
                        <p className="text-gray-300 italic">"{result.reasoning}"</p>
                    </div>
                     <div className="pt-2 text-xs text-yellow-400 bg-yellow-900 bg-opacity-30 p-3 rounded-lg border border-yellow-700">
                        <p><strong>Disclaimer:</strong> This is an AI-based estimation and may not be perfectly accurate. It should not be used for precise measurements.</p>
                    </div>
                </div>
            </div>
        </div>
    </div>
);

const RulerIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
  </svg>
);
const CameraIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
);


// Add a simple fade-in animation for the result card
const style = document.createElement('style');
style.innerHTML = `
  @keyframes fade-in {
    from { opacity: 0; transform: translateY(20px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .animate-fade-in {
    animation: fade-in 0.5s ease-out forwards;
  }
`;
document.head.appendChild(style);

export default App;
