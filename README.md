# ASCII Character Scanner

Detects and highlights problematic non-ASCII characters as AI would place them in your workspace. Focuses on hidden Unicode characters while ignoring common European characters like umlauts and accented letters.

## Features

### 🔍 Smart Character Detection
- Automatically scans files for suspicious non-ASCII characters
- Ignores common European characters (ä, ö, ü, é, è, etc.)
- Detects problematic characters like:
  - Greek semicolon (\;) that looks like a regular semicolon
  - Cyrillic letters that resemble Latin letters
  - Zero-width characters
  - Other hidden Unicode characters that cause compilation errors

### 📊 Multiple Scan Modes
- **Current File Scan**: Scan the active file with detailed output
- **Workspace Scan**: Scan entire workspace with configurable patterns
- **Auto-Scan**: Automatically scan files when opened or changed

### 🎯 Quick Actions
- Click on warnings to see Quick Fix options
- Add ignore comments to specific lines: `// ascii-scanner-ignore-line`
- Add characters to global ignore list with one click
- Clickable links in output channel to jump directly to issues

### 🎨 Customizable Highlighting
- Subtle, transparent background highlighting
- Wavy underline for easy identification
- Adjustable colors via settings
- Characters remain readable while being marked

## Usage

### Commands

Open Command Palette (Ctrl+Shift+P / Cmd+Shift+P) and type:

- `ASCII Scanner: Scan Current File` - Scan the active file
- `ASCII Scanner: Scan Entire Workspace` - Scan all files in workspace
- `ASCII Scanner: Clear All Warnings` - Remove all diagnostic warnings

### Quick Fixes

When a suspicious character is detected:
1. Click on the warning or press `Ctrl+.` (Quick Fix)
2. Choose an action:
   - **Ignore this line** - Adds `// ascii-scanner-ignore-line` comment
   - **Add to ignore list** - Adds character to global ignore list

### Ignore Comments

Suppress warnings for specific lines:

```typescript
const café = "Café";  // ascii-scanner-ignore-line
const price = "99€";  # ascii-scanner-ignore-line  (Python/Shell)
```

## Extension Settings

This extension contributes the following settings:

* `asciiScanner.enableAutoScan` - Automatically scan files when opened or changed (default: `true`)
* `asciiScanner.includePatterns` - Glob patterns for files to include (default: `**/*.{ts,js,json,txt,md,html,css,xml,yaml,yml}`)
* `asciiScanner.excludePatterns` - Glob patterns to exclude (default: `**/node_modules/**`, `**/dist/**`, etc.)
* `asciiScanner.highlightColor` - Background color for highlighting (default: `rgba(255, 152, 0, 0.15)`)
* `asciiScanner.maxFileSize` - Maximum file size to scan in bytes (default: `1048576` = 1MB)
* `asciiScanner.ignoredCharacters` - Array of characters to ignore (includes common European characters by default)
* `asciiScanner.enableIgnoreComments` - Enable `// ascii-scanner-ignore-line` comments (default: `true`)

## Examples

### Default Ignored Characters

The extension comes pre-configured to ignore common European characters:

**German/European letters:** ä, ö, ü, Ä, Ö, Ü, ß, à, á, â, ã, å, è, é, ê, ë, ì, í, î, ï, ò, ó, ô, õ, ù, ú, û, ñ, ç, ý, ÿ, æ, œ, ø

**Currencies:** €, £, ¥, ¢

**Typography:** ', ", -

## Known Issues
- Binary files may produce false positives (add them to exclude patterns)

## Release Notes

### 0.0.1

Initial release:
- Character detection and highlighting
- Workspace scanning
- Configurable ignore lists
- Quick Fix actions
- Ignore comments support
- Clickable output links

