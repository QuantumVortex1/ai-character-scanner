# Change Log

All notable changes to the "ai-character-scanner" extension will be documented in this file.

## [0.0.1] - 2026-01-20

### Added
- Initial release
- Character detection for non-ASCII characters
- Smart ignore list for common European characters (ä, ö, ü, é, etc.)
- Current file scanning with detailed output
- Workspace-wide scanning with progress indicator
- Configurable include/exclude patterns for workspace scan
- Auto-scan on file open and change
- Customizable highlighting with transparent colors
- Wavy underline for better visibility
- Quick Fix actions via Code Actions
  - Add ignore comment to line
  - Add character to global ignore list
- Ignore comments support (`// ascii-scanner-ignore-line`)
- Clickable links in output channel (file:line:column format)
- Diagnostic warnings in Problems panel
- Hover tooltips showing Unicode codes
- Configuration options:
  - Enable/disable auto-scan
  - Include/exclude patterns
  - Highlight color customization
  - Maximum file size limit
  - Custom ignored characters list
  - Enable/disable ignore comments

### Features
- Detects problematic characters like Greek semicolon, Cyrillic lookalikes
- Skips large files for performance
- Supports multiple programming languages
- Visual Studio Code integration with native UI elements
