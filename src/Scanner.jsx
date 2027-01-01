import { useEffect, useRef, useState } from 'react';

const PAUSE = 180; // milliseconds between two looks at the picture
const WIDTH = 480;

// Reads QR codes with the camera of this device. The pictures are looked at here and go nowhere.
export default function Scanner({ onCode, onClose }) {
  const video = useRef(null);
  const tell = useRef(onCode);
  const [message, setMessage] = useState('Starting the camera');
  useEffect(() => {
    tell.current = onCode;
  });

  useEffect(() => {
    let isOver = false;
    let timer = 0;
    let stream;
    let last = '';
    const start = async () => {
      try {
        const [{ default: jsQR }, camera] = await Promise.all([
          import('jsqr'),
          navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }),
        ]);
        stream = camera;
        if (isOver) return stop();
        video.current.srcObject = stream;
        await video.current.play();
        setMessage('Hold the code of a ticket in front of the camera.');
        const canvas = document.createElement('canvas');
        const pen = canvas.getContext('2d', { willReadFrequently: true });
        const look = () => {
          if (isOver) return;
          const { videoWidth, videoHeight } = video.current;
          if (videoWidth) {
            canvas.width = WIDTH;
            canvas.height = Math.round((WIDTH * videoHeight) / videoWidth);
            pen.drawImage(video.current, 0, 0, canvas.width, canvas.height);
            const found = jsQR(pen.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data ?? '';
            // The same code counts once, until another one or none was seen.
            if (found && found !== last) tell.current(found);
            last = found;
          }
          timer = setTimeout(look, PAUSE);
        };
        look();
      } catch {
        if (!isOver) setMessage('The browser doesn’t let this page use the camera. Type the code instead.');
      }
    };
    const stop = () => stream?.getTracks().forEach((track) => track.stop());
    start();
    return () => {
      isOver = true;
      clearTimeout(timer);
      stop();
    };
  }, []);

  return (
    <div className="scanner">
      <div className="scanner-window">
        <video ref={video} muted playsInline aria-label="Camera picture" />
        <div className="beam" aria-hidden="true" />
      </div>
      <p role="status">{message}</p>
      <button type="button" className="button quiet" onClick={onClose}>
        Stop the camera
      </button>
    </div>
  );
}
