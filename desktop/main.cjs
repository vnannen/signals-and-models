const { app, BrowserWindow, Menu } = require("electron/main");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const startPage = path.join(__dirname, "index.html");
const worksheets = new Map(["worked-notebook.html", "five-fold.html"].map(name => {
  const file = path.join(__dirname, name);
  return [pathToFileURL(file).href, file];
}));
const exercises = new Set([
  pathToFileURL(startPage).href,
  pathToFileURL(path.join(__dirname, "missing-data.html")).href,
  pathToFileURL(path.join(__dirname, "source-separation.html")).href,
  pathToFileURL(path.join(__dirname, "forecast.html")).href,
  ...worksheets.keys()
]);
const isMac = process.platform === "darwin";

function openViewer(page = startPage) {
  const window = new BrowserWindow({
    title: app.getName(),
    width: 1240,
    height: 850,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (worksheets.has(url)) openViewer(worksheets.get(url));
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", event => {
    if (!exercises.has(event.url)) event.preventDefault();
  });
  window.loadFile(page);
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: isMac ? "appMenu" : "fileMenu" },
    { role: "editMenu" },
    { label: "View", submenu: [
      { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" },
      { type: "separator" }, { role: "togglefullscreen" }
    ] },
    { role: "windowMenu" }
  ]));
  openViewer();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) openViewer();
  });
});

app.on("window-all-closed", () => {
  if (!isMac) app.quit();
});
