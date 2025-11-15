// ✅ FULL WORKING VERSION WITH BOTTOM SHEET FORM

import React, { useRef, useState, useEffect } from "react";
import { Stage, Layer, Image as KImage, Rect, Line } from "react-konva";
import Webcam from "react-webcam";
import useImage from "use-image";

import {
  Box, Button, Paper, Typography, ToggleButtonGroup, ToggleButton,
  TextField, Select, MenuItem, FormControl, InputLabel, Dialog, Slide, Snackbar,IconButton, Switch, FormControlLabel, CircularProgress
} from "@mui/material";

// MUI Icons
import FlipCameraIosIcon from "@mui/icons-material/FlipCameraIos";
import CameraAltIcon from "@mui/icons-material/CameraAlt";

import MuiAlert from "@mui/material/Alert";

// ✅ Bottom sheet animation
const Transition = React.forwardRef(function Transition(props, ref) {
  return <Slide direction="up" ref={ref} {...props} />;
});

export default function PrescriptionCropper({ apiBase }) {
  const webcamRef = useRef(null);
  const stageRef = useRef();

  // Camera modal
  const [showCamera, setShowCamera] = useState(false);

  // Image handling
  const [file, setFile] = useState(null);
  const [imageSrc, setImageSrc] = useState(null);
  const [image] = useImage(imageSrc);

  // Drawing
  const [mode, setMode] = useState("rect"); // rect | free
  const [rect, setRect] = useState(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [lines, setLines] = useState([]);

  // Label form
  const [openForm, setOpenForm] = useState(false);
  const [label, setLabel] = useState("");
  const [gender, setGender] = useState("");
  const [age, setAge] = useState("");

  const [saving, setSaving] = useState(false);

  const [cameraMode, setCameraMode] = useState("environment"); // environment | user

  const [showMessage, setShowMessage] = useState({
    open: false,
    type: "none",  // "loading" | "success" | "error"
    text: "",
  });

  /* -------------------------------------- IMAGE UPLOAD -------------------------------------- */
  useEffect(() => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => setImageSrc(e.target.result);
    reader.readAsDataURL(file);
  }, [file]);

  async function uploadOriginalImage() {
    if (!file) return null;
    const fd = new FormData();
    fd.append("image", file);
    const res = await fetch(`${apiBase}/api/upload/`, { method: "POST", body: fd });
    return res.json();
  }

  /* -------------------------------------- CAMERA -------------------------------------------- */
  const capturePhoto = () => {
    const imgSrc = webcamRef.current.getScreenshot();
    setImageSrc(imgSrc);

    fetch(imgSrc)
      .then((res) => res.blob())
      .then((blob) => {
        const f = new File([blob], "captured.jpg", { type: "image/jpeg" });
        setFile(f);
      });

    setShowCamera(false);
  };

  /* -------------------------------------- DRAWING ------------------------------------------- */
  function handleMouseDown() {
    if (!image) return;
    const pos = stageRef.current.getPointerPosition();

    if (mode === "rect") {
      setRect({ x: pos.x, y: pos.y, width: 0, height: 0 });
      setIsDrawing(true);
    } else {
      setLines([...lines, { points: [pos.x, pos.y] }]);
      setIsDrawing(true);
    }
  }

  function handleMouseMove() {
    if (!isDrawing) return;
    const pos = stageRef.current.getPointerPosition();

    if (mode === "rect" && rect) {
      setRect({ ...rect, width: pos.x - rect.x, height: pos.y - rect.y });
    } else if (mode === "free") {
      const last = lines[lines.length - 1];
      last.points = [...last.points, pos.x, pos.y];
      setLines([...lines.slice(0, -1), last]);
    }
  }

  function handleMouseUp() {
    setIsDrawing(false);

    // ✅ When drawing completed → open bottom sheet form
    if ((mode === "rect" && rect) || (mode === "free" && lines.length)) {
      setOpenForm(true);
    }
  }

  /* -------------------------------------- SAVE CROP ----------------------------------------- */
  async function saveCrop() {
    // Step 1: Show loading
    setShowMessage({
      open: true,
      type: "loading",
      text: "Processing...",
    });
    setSaving(true);
    try {
      const orig = await uploadOriginalImage();
      if (!orig?.id) throw new Error("Upload failed");
    
      // const orig = await uploadOriginalImage();
      // if (!orig?.id) {
      //   setSaving(false);
      //   return alert("Upload failed");
      // }

      const stage = stageRef.current;
      const scaleX = image.width / stage.width();
      const scaleY = image.height / stage.height();

      const payload = { original_id: orig.id, label, gender, age };

      if (mode === "rect" && rect) {
        payload.bbox = {
          x: Math.round(rect.x * scaleX),
          y: Math.round(rect.y * scaleY),
          width: Math.round(rect.width * scaleX),
          height: Math.round(rect.height * scaleY),
        };
      } else if (mode === "free" && lines.length) {
        const pts = lines[lines.length - 1].points;
        payload.polygon = pts.reduce((arr, val, i) => (
          i % 2 === 0
            ? [...arr, [Math.round(val * scaleX), Math.round(pts[i + 1] * scaleY)]]
            : arr
        ), []);
      }

      await fetch(`${apiBase}/api/save_crop/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    setShowMessage({
        open: true,
        type: "success",
        text: "Crop saved successfully!",
      });
    } 
    catch (err) {
      // Step 3: Convert to failure
      setShowMessage({
        open: true,
        type: "error",
        text: "Failed to save crop!",
      });
    }

    setSaving(false);

    setRect(null);
    setLines([]);
    setLabel("");
    setGender("");
    setAge("");
  }


  /* -------------------------------------- UI ------------------------------------------------ */
  return (
    <Box p={2}>
      
      <Typography variant="h5">PresCrop Labeling</Typography>

      {/* Upload / Camera Buttons */}
      <Box sx={{ display: "flex", gap: 2, mt: 2 }}>
        <Button variant="contained" component="label">
          Upload Image
          <input hidden type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0])} />
        </Button>

        <FormControlLabel
          control={
            <Switch
              checked={showCamera}
              onChange={(e) => setShowCamera(e.target.checked)}
              color="secondary"
            />
          }
          label={showCamera ? "Camera ON" : "Camera OFF"}
        />
      </Box>

      {/* Camera Preview */}
      {showCamera && (
        <Box sx={{ mt: 2 }}>
          <Webcam
            ref={webcamRef}
            screenshotFormat="image/jpeg"
            audio={false}
            videoConstraints={{ facingMode: cameraMode }}
            style={{ width: "100%", borderRadius: 10 }}
          />
          
          <Box sx={{ display: "flex", justifyContent: "center", gap: 4, mt: 1 }}>
            <IconButton
              color="primary"
              onClick={() => setCameraMode(cameraMode === "environment" ? "user" : "environment")}
              sx={{ background: "#fff", border: "1px solid #999" }}
            >
              <FlipCameraIosIcon />
            </IconButton>

            <IconButton
              color="success"
              onClick={capturePhoto}
              sx={{ background: "#fff", border: "1px solid #999" }}
            >
              <CameraAltIcon />
            </IconButton>
          </Box>
        </Box>
      )}

      {/* Konva Canvas */}
      <Paper sx={{ mt: 3, width: 600, height: 800, overflow: "hidden" }}>
        <Stage
          width={600}
          height={800}
          ref={stageRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}

          // ✅ Mobile touch support
          onTouchStart={handleMouseDown}
          onTouchMove={handleMouseMove}
          onTouchEnd={handleMouseUp}
        >

          <Layer>
            {image && <KImage image={image} width={600} height={800} />}
            {rect && <Rect {...rect} stroke="red" strokeWidth={2} />}
            {lines.map((l, i) => (
              <Line key={i} points={l.points} stroke="blue" strokeWidth={2} />
            ))}
          </Layer>
        </Stage>
      </Paper>

      {/* Mode Switch */}
      {/* <ToggleButtonGroup sx={{ mt: 2 }} value={mode} exclusive onChange={(e, v) => v && setMode(v)}>
        <ToggleButton value="rect">Rectangle</ToggleButton>
        <ToggleButton value="free">Freehand</ToggleButton>
      </ToggleButtonGroup> */}

      {/* ✅ BOTTOM SHEET FORM */}
      <Dialog
        open={openForm}
        TransitionComponent={Transition}
        fullWidth
        PaperProps={{
          sx: { position: "fixed", bottom: 0, borderRadius: "16px 16px 0 0" },
        }}
      >
        <Box p={3}>
          <Typography variant="h6" gutterBottom>
            Save Crop Details
          </Typography>

          <Box sx={{ display: "flex", gap: 2 }}>
            <TextField fullWidth label="Label" value={label} onChange={(e) => setLabel(e.target.value)} />

            <FormControl sx={{ minWidth: 120 }}>
              <InputLabel>Gender</InputLabel>
              <Select value={gender} label="Gender" onChange={(e) => setGender(e.target.value)}>
                <MenuItem value="M">Male</MenuItem>
                <MenuItem value="F">Female</MenuItem>
              </Select>
            </FormControl>

            <TextField label="Age" value={age} onChange={(e) => setAge(e.target.value)} />
          </Box>

          <Box sx={{ display: "flex", gap: 1, mt: 3 }}>
            <Button fullWidth variant="outlined" onClick={() => setOpenForm(false)}>
              Cancel
            </Button>
            <Button
              fullWidth
              variant="contained"
              color="success"
              disabled={saving}
              onClick={() => {
                saveCrop();
                setOpenForm(false);
              }}
              startIcon={saving && <CircularProgress size={18} />}
            >
              {saving ? "Saving..." : "Save"}
            </Button>

          </Box>
        </Box>
      </Dialog>

      {/* ✅ Snackbar */}
      <Snackbar
        open={showMessage.open}
        autoHideDuration={showMessage.type === "loading" ? null : 2500}
        onClose={() => setShowMessage({ ...showMessage, open: false })}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        {showMessage.type === "loading" ? (
          <Paper
            elevation={4}
            sx={{
              p: 2,
              display: "flex",
              alignItems: "center",
              gap: 2,
              bgcolor: "#fff",
            }}
          >
            <CircularProgress size={22} />
            <Typography>{showMessage.text}</Typography>
          </Paper>
        ) : (
          <MuiAlert severity={showMessage.type} variant="filled">
            {showMessage.text}
          </MuiAlert>
        )}
      </Snackbar>

    </Box>
    
  );
}
