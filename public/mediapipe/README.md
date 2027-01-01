# Palm reading: hand landmark model

`hand_landmarker.task` is Google's MediaPipe Hand Landmarker model (float16,
version 1), Apache-2.0, downloaded from
https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task

It is served by the app itself so palm reading works the same on localhost and
in the cloud, with nothing fetched from outside at run time. The matching Wasm
engine comes from the `@mediapipe/tasks-vision` package (pinned to 1.5.0) and
is bundled by Vite. Both load only when the palm screen opens.
