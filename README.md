# Media Finder

A Chrome extension that finds all images, videos, and audio on any webpage and lets you export them as URLs or download as a ZIP file.

## Features

- **Right-click to scan** – Context menu "Scan page with Media Finder" on any page (opens popup)
- **Scan any page** – Finds all media (shows first 300 items on large pages): `<img>`, `<video>`, `<audio>`, `<source>`, background images, and links to media files
- **Filter by type** – All, Images, Videos, Audio, Links
- **Select items** – Check/uncheck individual items or use "Select all"
- **Export options**:
  - **Copy URLs** – Copy selected URLs to clipboard
  - **TXT** – Download URLs as plain text (one per line)
  - **JSON** – Download full metadata (url, type, tagName, dimensions, alt)
  - **CSV** – Download as spreadsheet-friendly CSV
  - **ZIP** – Download selected media files as a ZIP archive

## Installation (Manual / Unpacked)

1. Clone or download this repo:
   ```bash
   git clone https://github.com/barramee27/media-finder.git
   ```

2. Open Chrome and go to `chrome://extensions/`

3. Enable **Developer mode** (toggle in the top-right)

4. Click **Load unpacked**

5. Select the `media-finder` folder (the one containing `manifest.json`)

6. The Media Finder icon will appear in your toolbar. Click it to use.

## Troubleshooting

If you see a CSP "inline event handler" error on the Extensions page: remove the extension completely, then Load unpacked again. Chrome caches extension state; a fresh load clears it.

## Usage

1. Navigate to any webpage
2. Click the Media Finder icon in the toolbar
3. Click **Scan Page**
4. Browse results, filter by type, and select items
5. Use **Copy URLs** or any export button (TXT, JSON, CSV, ZIP)

## Permissions

- **activeTab** – Access the current tab when you click the extension
- **downloads** – Save exported files (TXT, JSON, CSV, ZIP)
- **host_permissions: &lt;all_urls&gt;** – Fetch media from any page for ZIP export

## Tech

- Manifest V3
- Content script scans the DOM for media
- Background service worker handles ZIP creation (JSZip)
- Catppuccin-inspired dark theme

## License

MIT
