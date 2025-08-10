// src/App.jsx
import { useRef, useEffect, useState } from "react";
import "./App.css";

import * as cam from "@mediapipe/camera_utils";
import {
  FaceMesh,
  FACEMESH_TESSELATION,
  FACEMESH_RIGHT_EYE, FACEMESH_RIGHT_EYEBROW,
  FACEMESH_LEFT_EYE,  FACEMESH_LEFT_EYEBROW,
  FACEMESH_LIPS,      FACEMESH_FACE_OVAL
} from "@mediapipe/face_mesh";
import * as drawing from "@mediapipe/drawing_utils";

export default function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState("sketch"); // "sketch" | "mesh"
  const [transparent, setTransparent] = useState(false); // for PNG background

  useEffect(() => {
    const faceMesh = new FaceMesh({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
    });

    faceMesh.setOptions({
      maxNumFaces: 1,
      refineLandmarks: true,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

    faceMesh.onResults(onResults);

    const camera = new cam.Camera(videoRef.current, {
      onFrame: async () => { await faceMesh.send({ image: videoRef.current }); },
      width: 640,
      height: 480,
    });

    camera.start().then(() => setReady(true));

    function onResults(results) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");

      canvas.width  = videoRef.current.videoWidth  || 640;
      canvas.height = videoRef.current.videoHeight || 480;

      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // mirror like a selfie
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);

      const landmarks = results.multiFaceLandmarks?.[0];
      if (!landmarks) { ctx.restore(); return; }

      if (mode === "mesh") {
        // draw video frame then colored mesh
        ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
        drawMesh(ctx, landmarks);
      } else {
        // SKETCH ONLY
        if (!transparent) {
          ctx.fillStyle = "#0e1422"; // paper/dark bg
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        // faint triangulation as "shading"
        ctx.globalAlpha = 0.20;
        ctx.strokeStyle = "#9fb7ff";
        drawing.drawConnectors(ctx, landmarks, FACEMESH_TESSELATION, { lineWidth: 0.6 });

        // bold feature strokes
        ctx.globalAlpha = 1.0;
        ctx.strokeStyle = "#e6edf3";
        drawing.drawConnectors(ctx, landmarks, FACEMESH_FACE_OVAL,     { lineWidth: 2.2 });
        drawing.drawConnectors(ctx, landmarks, FACEMESH_LIPS,          { lineWidth: 2.0 });
        drawing.drawConnectors(ctx, landmarks, FACEMESH_LEFT_EYE,      { lineWidth: 1.8 });
        drawing.drawConnectors(ctx, landmarks, FACEMESH_RIGHT_EYE,     { lineWidth: 1.8 });
        drawing.drawConnectors(ctx, landmarks, FACEMESH_LEFT_EYEBROW,  { lineWidth: 2.0 });
        drawing.drawConnectors(ctx, landmarks, FACEMESH_RIGHT_EYEBROW, { lineWidth: 2.0 });

        // light second pass for "pencil" feel
        ctx.globalAlpha = 0.15;
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = "#c9d1d9";
        drawing.drawConnectors(ctx, landmarks, FACEMESH_LIPS);
        drawing.drawConnectors(ctx, landmarks, FACEMESH_LEFT_EYE);
        drawing.drawConnectors(ctx, landmarks, FACEMESH_RIGHT_EYE);
      }

      ctx.restore();
    }

    function drawMesh(ctx, landmarks) {
      drawing.drawConnectors(ctx, landmarks, FACEMESH_TESSELATION,   { color:"#00E5FF66", lineWidth:1 });
      drawing.drawConnectors(ctx, landmarks, FACEMESH_RIGHT_EYE,     { color:"#FF5577",   lineWidth:2 });
      drawing.drawConnectors(ctx, landmarks, FACEMESH_RIGHT_EYEBROW, { color:"#FF5577",   lineWidth:2 });
      drawing.drawConnectors(ctx, landmarks, FACEMESH_LEFT_EYE,      { color:"#00FF88",   lineWidth:2 });
      drawing.drawConnectors(ctx, landmarks, FACEMESH_LEFT_EYEBROW,  { color:"#00FF88",   lineWidth:2 });
      drawing.drawConnectors(ctx, landmarks, FACEMESH_LIPS,          { color:"#FFCC00",   lineWidth:2 });
      drawing.drawConnectors(ctx, landmarks, FACEMESH_FACE_OVAL,     { color:"#E0E0E0",   lineWidth:2 });
    }
  }, [mode, transparent]);

  // Save current canvas as PNG
  const savePNG = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ts = new Date().toISOString().replace(/[:.]/g, "-");
    canvas.toBlob((blob) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `yiche-sketch-${mode}-${ts}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
    }, "image/png");
  };

  return (
    <div className="container">
      <h2 className="h2">Yiche Trainer — Mesh to Sketch</h2>
      <p className="subtle">{ready ? "Camera running" : "Starting camera…"}</p>

      <div className="controls">
        <button className="btn" onClick={() => setMode("sketch")} disabled={mode === "sketch"}>
          Sketch only
        </button>
        <button className="btn" onClick={() => setMode("mesh")} disabled={mode === "mesh"}>
          Mesh overlay
        </button>
        <button className="btn" onClick={savePNG}>Save PNG</button>
        <label className="btn" style={{ display:"inline-flex", alignItems:"center", gap:8 }}>
          <input
            type="checkbox"
            checked={transparent}
            onChange={(e)=>setTransparent(e.target.checked)}
          />
          Transparent BG
        </label>
      </div>

      {/* Hidden video (frame source) */}
      <video ref={videoRef} className="videoHidden" playsInline autoPlay muted />

      {/* Canvas output */}
      <div className="card">
        <div className="stage">
          <canvas ref={canvasRef} className="canvas" />
        </div>
      </div>
    </div>
  );
}
