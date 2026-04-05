function waitForVideoReady(video) {
  return new Promise((resolve) => {
    if (video.videoWidth && video.videoHeight) {
      resolve();
      return;
    }
    video.onloadedmetadata = () => resolve();
  });
}

async function captureFromStreamId(streamId, source) {
  if (!streamId) {
    throw new Error('Missing stream ID');
  }
  const constraints = {
    audio: false,
    video: {
      mandatory: {
        chromeMediaSource: source,
        chromeMediaSourceId: streamId,
        maxWidth: 1920,
        maxHeight: 1080,
        maxFrameRate: 1
      }
    }
  };

  const stream = await navigator.mediaDevices.getUserMedia(constraints);
  const video = document.createElement('video');
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  document.body.appendChild(video);

  const readyPromise = waitForVideoReady(video);
  try {
    await video.play();
  } catch (error) {
    // Ignore play errors in offscreen context.
  }
  await readyPromise;

  await new Promise((resolve) => setTimeout(resolve, 200));

  const width = video.videoWidth || 1920;
  const height = video.videoHeight || 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, width, height);

  const dataUrl = canvas.toDataURL('image/png', 0.9);

  stream.getTracks().forEach((track) => track.stop());
  video.srcObject = null;
  video.remove();

  if (!dataUrl || !dataUrl.startsWith('data:image/')) {
    throw new Error('Failed to generate image data');
  }
  return dataUrl;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.target !== 'offscreen' || message.action !== 'offscreenCapture') {
    return false;
  }

  captureFromStreamId(message.streamId, message.source || 'desktop')
    .then((dataUrl) => {
      sendResponse({ success: true, dataUrl });
    })
    .catch((error) => {
      sendResponse({ success: false, error: error?.message || 'Offscreen capture failed' });
    });

  return true;
});
