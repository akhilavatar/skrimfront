// Vite `?url` imports (used for the palm reading engine files) give the
// served address of the file as a string.
declare module '*?url' {
  const url: string;
  export default url;
}
