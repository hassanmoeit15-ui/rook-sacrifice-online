# Get your APK and Windows app
1. On github.com create a new repository (Private is fine).
2. Unzip, then "Add file > Upload files" and drag in everything inside the folder.
3. Check that `.github/workflows/build.yml` is there. The `.github` folder is hidden on many
   devices. If it is missing: "Add file > Create new file", type `.github/workflows/build.yml`
   as the name and paste the file's contents.
4. Open the **Actions** tab. The build starts by itself (or press "Run workflow").
5. When it shows a green check, open the run and download from **Artifacts**.

- APK: a debug build for testing. Allow "install unknown apps" on your phone.
  Google Play needs a signed release build and a developer account. Each CI debug build is
  signed with a new key, so uninstall the old one before installing a new one (saves are lost).
- Windows: `RookSacrifice.exe` runs without installing. SmartScreen may warn because it is unsigned.
- After editing `src/`, run `python3 src/build.py` and upload the new `index.html`.
- A red X means a build failed: copy the error from the log and share it to get it fixed.
