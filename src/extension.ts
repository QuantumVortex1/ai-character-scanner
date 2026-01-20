// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';

interface NonAsciiCharacter {
    line: number;
    column: number;
    character: string;
    charCode: number;
}

let diagnosticCollection: vscode.DiagnosticCollection;
let decorationType: vscode.TextEditorDecorationType;
let outputChannel: vscode.OutputChannel;

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {

    console.log('ASCII Character Scanner is now active!');

    diagnosticCollection = vscode.languages.createDiagnosticCollection('nonAsciiCharacters');
    outputChannel = vscode.window.createOutputChannel('ASCII Scanner');
    updateDecorationType();

    context.subscriptions.push(
        vscode.workspace.onDidChangeConfiguration(e => {
            if (e.affectsConfiguration('asciiScanner.highlightColor')) {
                updateDecorationType();
                if (vscode.window.activeTextEditor) scanDocument(vscode.window.activeTextEditor.document);
            }
            if (e.affectsConfiguration('asciiScanner.ignoredCharacters')) {
                if (vscode.window.activeTextEditor) scanDocument(vscode.window.activeTextEditor.document);
            }
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('ai-character-scanner.scanCurrentFile', scanCurrentFileCommand)
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('ai-character-scanner.scanWorkspace', scanWorkspaceCommand)
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('ai-character-scanner.addIgnoreComment', async (uri: vscode.Uri, line: number) => {
            const document = await vscode.workspace.openTextDocument(uri);
            const editor = await vscode.window.showTextDocument(document);
            const lineText = document.lineAt(line).text;
            
            await editor.edit(editBuilder => {
                editBuilder.insert(new vscode.Position(line, lineText.length), ' // ascii-scanner-ignore-line');
            });
            
            vscode.window.showInformationMessage('Added ignore comment to line');
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('ai-character-scanner.addToIgnoreList', async (char: string) => {
            const config = vscode.workspace.getConfiguration('asciiScanner');
            const currentList = config.get<string[]>('ignoredCharacters') || [];
            
            if (!currentList.includes(char)) {
                const newList = [...currentList, char];
                await config.update('ignoredCharacters', newList, vscode.ConfigurationTarget.Global);
                vscode.window.showInformationMessage(`Added '${char}' to ignored characters list`);
                
                if (vscode.window.activeTextEditor) {
                    scanDocument(vscode.window.activeTextEditor.document);
                }
            } else {
                vscode.window.showInformationMessage(`'${char}' is already in the ignored list`);
            }
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('ai-character-scanner.clearDiagnostics', () => {
            diagnosticCollection.clear();
            clearAllDecorations();
            outputChannel.appendLine('All diagnostics cleared.');
        })
    );

    context.subscriptions.push(
        vscode.languages.registerCodeActionsProvider(
            { scheme: 'file' },
            new AsciiScannerCodeActionProvider(),
            {
                providedCodeActionKinds: [vscode.CodeActionKind.QuickFix]
            }
        )
    );

    context.subscriptions.push(
        vscode.workspace.onDidOpenTextDocument(document => {
            const config = vscode.workspace.getConfiguration('asciiScanner');
            if (config.get('enableAutoScan')) scanDocument(document);
        })
    );

    context.subscriptions.push(
        vscode.workspace.onDidChangeTextDocument(event => {
            const config = vscode.workspace.getConfiguration('asciiScanner');
            if (config.get('enableAutoScan')) scanDocument(event.document);
        })
    );

    if (vscode.window.activeTextEditor) {
        const config = vscode.workspace.getConfiguration('asciiScanner');
        if (config.get('enableAutoScan')) scanDocument(vscode.window.activeTextEditor.document);
    }

    context.subscriptions.push(diagnosticCollection);
    context.subscriptions.push(outputChannel);
}

function updateDecorationType() {
    if (decorationType) decorationType.dispose();
    const config = vscode.workspace.getConfiguration('asciiScanner');
    const color = config.get<string>('highlightColor') || 'rgba(255, 152, 0, 0.15)';
    
    decorationType = vscode.window.createTextEditorDecorationType({
        backgroundColor: color,
        borderRadius: '2px',
        textDecoration: 'underline wavy rgba(255, 87, 34, 0.8)',
        cursor: 'help'
    });
}

async function scanCurrentFileCommand() {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        vscode.window.showWarningMessage('No active editor found.');
        return;
    }

    outputChannel.clear();
    outputChannel.show(true);
    outputChannel.appendLine(`Scanning: ${editor.document.fileName}`);
    outputChannel.appendLine('='.repeat(80));

    const results = scanDocument(editor.document);
    
    if (results.length === 0) {
        outputChannel.appendLine('✓ No suspicious characters found.');
        vscode.window.showInformationMessage('No suspicious characters found in current file.');
    } else {
        outputChannel.appendLine(`✗ Found ${results.length} suspicious character(s):\n`);
        results.forEach(char => {
            const location = `${editor.document.uri.fsPath}:${char.line + 1}:${char.column + 1}`;
            outputChannel.appendLine(
                `  ${location}: '${char.character}' (U+${char.charCode.toString(16).toUpperCase().padStart(4, '0')})`
            );
        });
        vscode.window.showWarningMessage(`Found ${results.length} suspicious character(s) in current file.`);
    }
}

async function scanWorkspaceCommand() {
    const config = vscode.workspace.getConfiguration('asciiScanner');
    const includePatterns = config.get<string[]>('includePatterns') || ['**/*'];
    const excludePatterns = config.get<string[]>('excludePatterns') || [];
    const maxFileSize = config.get<number>('maxFileSize') || 1048576;

    outputChannel.clear();
    outputChannel.show(true);
    outputChannel.appendLine('Starting workspace scan...');
    outputChannel.appendLine('='.repeat(80));
    outputChannel.appendLine(`Include patterns: ${includePatterns.join(', ')}`);
    outputChannel.appendLine(`Exclude patterns: ${excludePatterns.join(', ')}`);
    outputChannel.appendLine(`Max file size: ${(maxFileSize / 1024).toFixed(0)} KB`);
    outputChannel.appendLine('='.repeat(80));

    await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: 'Scanning workspace for non-ASCII characters...',
        cancellable: true
    }, async (progress, token) => {
        let totalFiles = 0;
        let filesWithIssues = 0;
        let totalIssues = 0;

        for (const includePattern of includePatterns) {
            const files = await vscode.workspace.findFiles(
                includePattern,
                `{${excludePatterns.join(',')}}`
            );

            for (let i = 0; i < files.length; i++) {
                if (token.isCancellationRequested) {
                    outputChannel.appendLine('\nScan cancelled by user.');
                    return;
                }

                const uri = files[i];
                progress.report({
                    message: `${i + 1}/${files.length}: ${uri.fsPath}`,
                    increment: (100 / files.length)
                });

                try {
                    const stat = await vscode.workspace.fs.stat(uri);
                    if (stat.size > maxFileSize) {
                        outputChannel.appendLine(`⊘ Skipped (too large): ${uri.fsPath}`);
                        continue;
                    }

                    const document = await vscode.workspace.openTextDocument(uri);
                    const results = scanDocument(document);
                    totalFiles++;

                    if (results.length > 0) {
                        filesWithIssues++;
                        totalIssues += results.length;
                        outputChannel.appendLine(`\n✗ ${uri.fsPath}`);
                        results.forEach(char => {
                            const location = `${uri.fsPath}:${char.line + 1}:${char.column + 1}`;
                            outputChannel.appendLine(
                                `    ${location}: '${char.character}' (U+${char.charCode.toString(16).toUpperCase().padStart(4, '0')})`
                            );
                        });
                    }
                } catch (error) {
                    outputChannel.appendLine(`⊘ Error scanning: ${uri.fsPath} - ${error}`);
                }
            }
        }

        outputChannel.appendLine('\n' + '='.repeat(80));
        outputChannel.appendLine(`Scan complete!`);
        outputChannel.appendLine(`Files scanned: ${totalFiles}`);
        outputChannel.appendLine(`Files with issues: ${filesWithIssues}`);
        outputChannel.appendLine(`Total suspicious characters: ${totalIssues}`);

        if (totalIssues === 0) {
            vscode.window.showInformationMessage('✓ No suspicious characters found in workspace.');
        } else {
            vscode.window.showWarningMessage(
                `Found ${totalIssues} suspicious character(s) in ${filesWithIssues} file(s).`
            );
        }
    });
}

function scanDocument(document: vscode.TextDocument): NonAsciiCharacter[] {
    const results: NonAsciiCharacter[] = [];
    const diagnostics: vscode.Diagnostic[] = [];
    const decorations: vscode.DecorationOptions[] = [];

    const config = vscode.workspace.getConfiguration('asciiScanner');
    const ignoredCharacters = new Set(config.get<string[]>('ignoredCharacters') || []);
    const enableIgnoreComments = config.get<boolean>('enableIgnoreComments', true);

    for (let lineIndex = 0; lineIndex < document.lineCount; lineIndex++) {
        const line = document.lineAt(lineIndex);
        const text = line.text;

        if (enableIgnoreComments) {
            const hasIgnoreComment = /\/\/\s*ascii-scanner-ignore(-line)?|#\s*ascii-scanner-ignore(-line)?/.test(text);
            if (hasIgnoreComment) {
                continue;
            }
        }

        for (let colIndex = 0; colIndex < text.length; colIndex++) {
            const char = text[colIndex];
            const charCode = char.charCodeAt(0);

            if (charCode <= 127 || ignoredCharacters.has(char)) {
                continue;
            }

            results.push({
                line: lineIndex,
                column: colIndex,
                character: char,
                charCode: charCode
            });

            const range = new vscode.Range(lineIndex, colIndex, lineIndex, colIndex + 1);
            const unicodeHex = charCode.toString(16).toUpperCase().padStart(4, '0');
            const diagnostic = new vscode.Diagnostic(
                range,
                `Suspicious character: '${char}' (U+${unicodeHex}, decimal: ${charCode})`,
                vscode.DiagnosticSeverity.Warning
            );
            diagnostic.source = 'ASCII Scanner';
            diagnostics.push(diagnostic);

            decorations.push({
                range: range,
                hoverMessage: `Suspicious character: '${char}' (U+${charCode.toString(16).toUpperCase().padStart(4, '0')})`
            });
        }
    }

    diagnosticCollection.set(document.uri, diagnostics);

    const editors = vscode.window.visibleTextEditors.filter(
        editor => editor.document.uri.toString() === document.uri.toString()
    );
    editors.forEach(editor => {
        editor.setDecorations(decorationType, decorations);
    });

    return results;
}

function clearAllDecorations() {
    vscode.window.visibleTextEditors.forEach(editor => {
        editor.setDecorations(decorationType, []);
    });
}

class AsciiScannerCodeActionProvider implements vscode.CodeActionProvider {
    provideCodeActions(
        document: vscode.TextDocument,
        range: vscode.Range | vscode.Selection,
        context: vscode.CodeActionContext
    ): vscode.CodeAction[] {
        const actions: vscode.CodeAction[] = [];

        const ourDiagnostics = context.diagnostics.filter(
            diag => diag.source === 'ASCII Scanner'
        );

        if (ourDiagnostics.length === 0) {
            return actions;
        }

        for (const diagnostic of ourDiagnostics) {
            const char = document.getText(diagnostic.range);

            const ignoreLineAction = new vscode.CodeAction(
                `Ignore this line (add comment)`,
                vscode.CodeActionKind.QuickFix
            );
            ignoreLineAction.command = {
                title: 'Add ignore comment',
                command: 'ai-character-scanner.addIgnoreComment',
                arguments: [document.uri, diagnostic.range.start.line]
            };
            ignoreLineAction.diagnostics = [diagnostic];
            actions.push(ignoreLineAction);

            const addToIgnoreListAction = new vscode.CodeAction(
                `Add '${char}' to ignored characters list`,
                vscode.CodeActionKind.QuickFix
            );
            addToIgnoreListAction.command = {
                title: 'Add to ignore list',
                command: 'ai-character-scanner.addToIgnoreList',
                arguments: [char]
            };
            addToIgnoreListAction.diagnostics = [diagnostic];
            actions.push(addToIgnoreListAction);
        }

        return actions;
    }
}

export function deactivate() {
    if (diagnosticCollection) diagnosticCollection.dispose();
    if (decorationType) decorationType.dispose();
    if (outputChannel) outputChannel.dispose();
}

