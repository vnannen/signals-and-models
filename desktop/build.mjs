import { packager } from "@electron/packager";
import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const desktop = import.meta.dirname;
const viewer = path.dirname(desktop);
const manifest = JSON.parse(await readFile(path.join(desktop, "package.json"), "utf8"));
const { name, productName, description, version, main } = manifest;
const staging = await mkdtemp(path.join(tmpdir(), name + "-"));
const isMac = process.platform === "darwin";

async function includeMacNotices({ buildPath }) {
  const resources = path.join(buildPath, "Electron.app", "Contents", "Resources");
  for (const notice of ["LICENSE", "LICENSES.chromium.html"]) {
    await cp(path.join(buildPath, notice), path.join(resources, notice));
  }
}

try {
  for (const asset of ["index.html", "missing-data.html", "source-separation.html", "forecast.html", "worked-notebook.html", "five-fold.html", "web"]) {
    await cp(path.join(viewer, asset), path.join(staging, asset), { recursive: true });
  }
  await cp(path.join(desktop, main), path.join(staging, main));
  await writeFile(path.join(staging, "package.json"), JSON.stringify({ name, productName, description, version, main }));

  const [output] = await packager({
    dir: staging,
    out: path.join(viewer, "dist"),
    name: productName,
    // Keep the Mac application identity across the change of display name.
    appBundleId: "com.volkernannen.statisticaldataviewer",
    appCategoryType: "public.app-category.education",
    electronVersion: manifest.config.electronVersion,
    afterExtract: isMac ? [includeMacNotices] : [],
    osxSign: isMac ? {
      identity: "-",
      identityValidation: false,
      preAutoEntitlements: false,
      preEmbedProvisioningProfile: false,
      // Ad-hoc signatures have no Apple team ID for the hardened runtime's library validation.
      optionsForFile: () => ({ hardenedRuntime: false, timestamp: "none" }),
      continueOnError: false
    } : undefined,
    asar: true,
    prune: false,
    overwrite: true
  });
  console.log(output);
  if (isMac) {
    const app = path.join(output, productName + ".app");
    const archive = path.join(viewer, "dist", name + "-macOS-" + process.arch + ".zip");
    execFileSync("ditto", ["-c", "-k", "--norsrc", "--noextattr", "--keepParent", app, archive]);
    console.log(archive);
  }
} finally {
  await rm(staging, { recursive: true, force: true });
}
