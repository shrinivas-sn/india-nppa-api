import { createApp } from './app.js';

const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const { app } = createApp();

app.listen(PORT, () => {
  console.log(`India Drug Ceiling Prices (NPPA) API listening on http://127.0.0.1:${PORT}`);
});
